'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CLASSES } from '@/lib/classes';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';
const BTN = `inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 ${FOCUS}`;

interface Subject {
  id: string;
  name: string;
}
interface Teacher {
  id: string;
  full_name: string | null;
  login_id: string | null;
}
interface Assignment {
  id: string;
  teacher_id: string;
  class_name: string;
  subject_id: string;
}

const TABS = [
  { id: 'subjects', label: 'Subjects' },
  { id: 'class', label: 'Class teachers' },
  { id: 'subject', label: 'Subject teachers' },
];

export default function ClassesPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('subjects');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classTeachers, setClassTeachers] = useState<Record<string, string>>({});
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const [bulk, setBulk] = useState('');
  const [pickTeacher, setPickTeacher] = useState('');
  const [pickClass, setPickClass] = useState('');
  const [pickSubjects, setPickSubjects] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    const [s, t, c, a] = await Promise.all([
      supabase.from('school_subjects').select('id, name').order('name'),
      supabase.from('profiles').select('id, full_name, login_id').eq('role', 'teacher').eq('is_active', true).order('full_name'),
      supabase.from('class_teachers').select('class_name, teacher_id'),
      supabase.from('teaching_assignments').select('id, teacher_id, class_name, subject_id'),
    ]);
    const err = s.error || t.error || c.error || a.error;
    if (err) setMsg(err.message);
    setSubjects((s.data as Subject[]) || []);
    setTeachers((t.data as Teacher[]) || []);
    const m: Record<string, string> = {};
    (c.data || []).forEach((r: any) => {
      m[r.class_name] = r.teacher_id;
    });
    setClassTeachers(m);
    setAssignments((a.data as Assignment[]) || []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      await load();
      setReady(true);
    })();
  }, [router, load]);

  const teacherName = (t: Teacher) => t.full_name || t.login_id || 'Teacher';
  const subjectName = useMemo(() => {
    const m: Record<string, string> = {};
    subjects.forEach((s) => (m[s.id] = s.name));
    return m;
  }, [subjects]);

  function reset() {
    setMsg('');
    setNotice('');
  }

  // ---------------- subjects
  async function addSubjects() {
    reset();
    const have = new Set(subjects.map((s) => s.name.toLowerCase()));
    const seen = new Set<string>();
    const names = bulk
      .split('\n')
      .map((n) => n.trim())
      .filter((n) => {
        const k = n.toLowerCase();
        if (!n || have.has(k) || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    if (!names.length) {
      setMsg('Type at least one new subject, one per line.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('school_subjects').insert(names.map((name) => ({ name })));
    if (error) setMsg(error.message);
    else {
      setNotice(`Added ${names.length} subject${names.length === 1 ? '' : 's'}.`);
      setBulk('');
      await load();
    }
    setBusy(false);
  }

  async function removeSubject(s: Subject) {
    if (!window.confirm(`Delete ${s.name}? Teachers assigned to it lose that assignment.`)) return;
    reset();
    const { error } = await supabase.from('school_subjects').delete().eq('id', s.id);
    if (error) setMsg(error.message);
    else {
      setNotice('Deleted.');
      await load();
    }
  }

  // ---------------- class teachers
  async function setClassTeacher(cls: string, teacherId: string) {
    reset();
    setBusy(true);
    const res = teacherId
      ? await supabase
          .from('class_teachers')
          .upsert({ class_name: cls, teacher_id: teacherId, updated_at: new Date().toISOString() }, { onConflict: 'class_name' })
      : await supabase.from('class_teachers').delete().eq('class_name', cls);
    if (res.error) setMsg(res.error.message);
    else {
      setClassTeachers((prev) => {
        const next = { ...prev };
        if (teacherId) next[cls] = teacherId;
        else delete next[cls];
        return next;
      });
      setNotice(teacherId ? `Saved the class teacher for ${cls}.` : `Cleared the class teacher for ${cls}.`);
    }
    setBusy(false);
  }

  // ---------------- subject teachers
  async function assign() {
    reset();
    const chosen = subjects.filter((s) => pickSubjects[s.id]);
    if (!pickTeacher || !pickClass || !chosen.length) {
      setMsg('Choose a teacher, a class and at least one subject.');
      return;
    }
    setBusy(true);
    const rows = chosen.map((s) => ({ teacher_id: pickTeacher, class_name: pickClass, subject_id: s.id }));
    const { error } = await supabase
      .from('teaching_assignments')
      .upsert(rows, { onConflict: 'teacher_id,class_name,subject_id', ignoreDuplicates: true });
    if (error) setMsg(error.message);
    else {
      setNotice(`Assigned ${chosen.length} subject${chosen.length === 1 ? '' : 's'} for ${pickClass}.`);
      setPickSubjects({});
      await load();
    }
    setBusy(false);
  }

  async function removeAssignment(a: Assignment) {
    reset();
    const { error } = await supabase.from('teaching_assignments').delete().eq('id', a.id);
    if (error) setMsg(error.message);
    else await load();
  }

  const mine = assignments.filter((a) => a.teacher_id === pickTeacher);
  const mineByClass = CLASSES.map((c) => ({ cls: c, items: mine.filter((a) => a.class_name === c) })).filter((g) => g.items.length);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Teachers and classes</h1>
          <p className="mt-2 text-slate-600">
            Decide who looks after each class. A teacher sees and marks attendance only for the classes given to them here.
          </p>
        </div>

        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
        {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}

        <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
          <div role="tablist" aria-label="Sections" className="flex gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => { reset(); setTab(t.id); }}
                className={`whitespace-nowrap rounded border px-4 py-2 text-sm font-medium ${
                  tab === t.id ? 'border-green-800 bg-green-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'
                } ${FOCUS}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'subjects' && (
          <section className="space-y-5">
            <div className="rounded border border-slate-200 bg-white p-5">
              <label className={LABEL} htmlFor="bulk">Add subjects (one per line)</label>
              <textarea
                id="bulk"
                rows={6}
                value={bulk}
                onChange={(e) => setBulk(e.target.value)}
                placeholder={'English Language\nMathematics\nBasic Science'}
                className={INPUT}
              />
              <button type="button" onClick={addSubjects} disabled={busy} className={`mt-3 inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Add subjects
              </button>
            </div>

            <div>
              <h2 className="font-serif text-xl font-semibold text-slate-900">All subjects ({subjects.length})</h2>
              {subjects.length === 0 ? (
                <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-6 text-center text-slate-500">No subjects yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded border border-slate-200 bg-white">
                  {subjects.map((s) => (
                    <li key={s.id} className="flex items-center justify-between px-4 py-3">
                      <span className="text-slate-900">{s.name}</span>
                      <button type="button" onClick={() => removeSubject(s)} className={`rounded border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 ${FOCUS}`}>
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {tab === 'class' && (
          <section>
            <p className="mb-3 text-sm text-slate-600">The class teacher is the main teacher of a class. Pick one for each class.</p>
            {teachers.length === 0 && (
              <p className="mb-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                There are no teachers yet. Add them on Users and roles first.
              </p>
            )}
            <ul className="divide-y divide-slate-100 overflow-hidden rounded border border-slate-200 bg-white">
              {CLASSES.map((c) => (
                <li key={c} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="font-medium text-slate-900">{c}</span>
                  <select
                    aria-label={`Class teacher for ${c}`}
                    value={classTeachers[c] || ''}
                    disabled={busy}
                    onChange={(e) => setClassTeacher(c, e.target.value)}
                    className={`${INPUT} sm:w-64`}
                  >
                    <option value="">No class teacher</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{teacherName(t)}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === 'subject' && (
          <section className="space-y-5">
            {teachers.length === 0 && (
              <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                There are no teachers yet. Add them on Users and roles first.
              </p>
            )}
            {subjects.length === 0 && (
              <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                There are no subjects yet. Add some on the Subjects tab first.
              </p>
            )}

            <div className="space-y-4 rounded border border-slate-200 bg-white p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL} htmlFor="pt">Teacher</label>
                  <select id="pt" value={pickTeacher} onChange={(e) => setPickTeacher(e.target.value)} className={INPUT}>
                    <option value="">Choose a teacher</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{teacherName(t)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL} htmlFor="pc">Class</label>
                  <select id="pc" value={pickClass} onChange={(e) => setPickClass(e.target.value)} className={INPUT}>
                    <option value="">Choose a class</option>
                    {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <fieldset>
                <legend className={LABEL}>Subjects this teacher teaches in that class</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {subjects.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={!!pickSubjects[s.id]}
                        onChange={(e) => setPickSubjects((prev) => ({ ...prev, [s.id]: e.target.checked }))}
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </fieldset>

              <button type="button" onClick={assign} disabled={busy} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Assign
              </button>
            </div>

            {pickTeacher && (
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-900">Current assignments</h2>
                {mineByClass.length === 0 ? (
                  <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-6 text-center text-slate-500">
                    This teacher has no subjects assigned yet.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {mineByClass.map((g) => (
                      <li key={g.cls} className="rounded border border-slate-200 bg-white p-4">
                        <p className="font-medium text-slate-900">{g.cls}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {g.items.map((a) => (
                            <span key={a.id} className="inline-flex items-center gap-2 rounded bg-green-50 px-3 py-1.5 text-sm text-green-900">
                              {subjectName[a.subject_id] || 'Subject'}
                              <button type="button" onClick={() => removeAssignment(a)} aria-label={`Remove ${subjectName[a.subject_id] || 'subject'} from ${g.cls}`} className={`text-green-900 hover:text-red-700 ${FOCUS}`}>
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
