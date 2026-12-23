'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 ${FOCUS}`;

interface Assessment {
  id: string;
  class_name: string;
  subject_id: string;
  title: string;
  kind: string;
  pdf_path: string | null;
  max_marks: number;
}
interface Student {
  id: string;
  full_name: string | null;
  admission_number: string | null;
}
interface Attempt {
  id: string;
  student_id: string;
  started_at: string;
  ends_at: string;
  submitted_at: string | null;
  answer_text: string | null;
  answer_files: string[];
  score: number | null;
  teacher_comment: string | null;
  marked_at: string | null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function MarkPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [meId, setMeId] = useState('');
  const [a, setA] = useState<Assessment | null>(null);
  const [subject, setSubject] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<Record<string, { score: string; comment: string }>>({});
  const [savingId, setSavingId] = useState('');
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (id: string) => {
    const { data: asm } = await supabase.from('assessments').select('*').eq('id', id).maybeSingle();
    if (!asm) {
      setMsg('This test could not be found, or it is not yours.');
      return false;
    }
    setA(asm as Assessment);
    const { data: sub } = await supabase.from('school_subjects').select('name').eq('id', asm.subject_id).maybeSingle();
    setSubject(sub?.name || '');

    const { data: st } = await supabase
      .from('profiles')
      .select('id, full_name, admission_number')
      .eq('role', 'student')
      .eq('is_active', true)
      .eq('class_name', asm.class_name)
      .order('full_name');
    setStudents((st as Student[]) || []);

    const { data: at } = await supabase.from('assessment_attempts').select('*').eq('assessment_id', id);
    const map: Record<string, Attempt> = {};
    const d: Record<string, { score: string; comment: string }> = {};
    (at || []).forEach((r: any) => {
      map[r.student_id] = r as Attempt;
      d[r.student_id] = { score: r.score == null ? '' : String(r.score), comment: r.teacher_comment || '' };
    });
    setAttempts(map);
    setDraft((prev) => ({ ...d, ...Object.fromEntries(Object.entries(prev).filter(([k]) => !map[k])) }));

    const paths = (at || []).flatMap((r: any) => (r.answer_files as string[]) || []);
    if (paths.length) {
      const { data: signed } = await supabase.storage.from('submissions').createSignedUrls(paths, 3600);
      const um: Record<string, string> = {};
      (signed || []).forEach((s) => {
        if (s.path && s.signedUrl) um[s.path] = s.signedUrl;
      });
      setUrls(um);
    }
    return true;
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['teacher', 'admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      setMeId(uid);
      const id = new URLSearchParams(window.location.search).get('id');
      if (!id) return router.replace('/dashboard/assessments');
      await load(id);
      setReady(true);
    })();
  }, [router, load]);

  async function openPaper() {
    if (!a?.pdf_path) return;
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('assessments').createSignedUrl(a.pdf_path, 300);
    if (error || !data) {
      w?.close();
      setMsg(error?.message || 'Could not open the PDF.');
      return;
    }
    if (w) w.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  async function saveMark(s: Student) {
    if (!a) return;
    setMsg('');
    setNotice('');
    const d = draft[s.id] || { score: '', comment: '' };
    const n = Number(d.score);
    if (d.score.trim() === '' || Number.isNaN(n) || n < 0 || n > a.max_marks) {
      setMsg(`Enter a score from 0 to ${a.max_marks} for ${s.full_name || 'this student'}.`);
      return;
    }
    setSavingId(s.id);
    const nowIso = new Date().toISOString();
    const existing = attempts[s.id];
    const fields = {
      score: n,
      teacher_comment: d.comment.trim() || null,
      marked_at: nowIso,
      marked_by: meId,
    };
    const res = existing
      ? await supabase.from('assessment_attempts').update(fields).eq('id', existing.id)
      : await supabase
          .from('assessment_attempts')
          .insert({ assessment_id: a.id, student_id: s.id, started_at: nowIso, ends_at: nowIso, ...fields });
    if (res.error) setMsg(res.error.message);
    else {
      setNotice(`Saved the mark for ${s.full_name || 'the student'}.`);
      await load(a.id);
    }
    setSavingId('');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  const submitted = students.filter((s) => attempts[s.id]?.submitted_at).length;
  const marked = students.filter((s) => attempts[s.id]?.marked_at).length;

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard/assessments" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to tests and exams
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 sm:px-8">
        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
        {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}

        {a && (
          <>
            <div>
              <h1 className="font-serif text-3xl font-semibold text-slate-900">{a.title}</h1>
              <p className="mt-2 text-slate-600">
                {a.class_name}, {subject}. Marked out of {a.max_marks}. {submitted} of {students.length} submitted, {marked} marked.
              </p>
              {a.pdf_path && (
                <button type="button" onClick={openPaper} className={`mt-3 rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
                  Open the question paper
                </button>
              )}
            </div>

            {students.length === 0 && (
              <p className="rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">There are no students in this class yet.</p>
            )}

            <ul className="space-y-4">
              {students.map((s) => {
                const at = attempts[s.id];
                const timeUp = at && !at.submitted_at && new Date(at.ends_at).getTime() < Date.now();
                const state = !at
                  ? { t: 'Did not take it', c: 'bg-slate-100 text-slate-700' }
                  : at.submitted_at
                  ? { t: `Submitted ${fmt(at.submitted_at)}`, c: 'bg-green-100 text-green-900' }
                  : timeUp
                  ? { t: 'Time up, not submitted', c: 'bg-amber-100 text-amber-900' }
                  : { t: 'Still working', c: 'bg-blue-100 text-blue-900' };
                const d = draft[s.id] || { score: '', comment: '' };
                return (
                  <li key={s.id} className="rounded border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{s.full_name || 'No name'}</p>
                        <p className="text-xs text-slate-500">{s.admission_number}</p>
                      </div>
                      <span className={`rounded px-2.5 py-1 text-xs font-semibold ${state.c}`}>{state.t}</span>
                    </div>

                    {at?.answer_text && (
                      <details className="mt-3">
                        <summary className={`cursor-pointer text-sm font-medium text-slate-800 ${FOCUS}`}>Typed answers</summary>
                        <p className="mt-2 whitespace-pre-wrap rounded bg-stone-50 p-3 text-sm text-slate-800">{at.answer_text}</p>
                      </details>
                    )}

                    {at && at.answer_files.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {at.answer_files.map((p, i) => (
                          <a
                            key={p}
                            href={urls[p] || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className={`rounded border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 ${FOCUS}`}
                          >
                            Answer file {i + 1}
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor={`sc-${s.id}`}>
                          Score (out of {a.max_marks})
                        </label>
                        <input
                          id={`sc-${s.id}`}
                          type="number"
                          min={0}
                          max={a.max_marks}
                          step="0.5"
                          value={d.score}
                          onChange={(e) => setDraft((prev) => ({ ...prev, [s.id]: { ...d, score: e.target.value } }))}
                          className={INPUT}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor={`cm-${s.id}`}>Comment (optional)</label>
                        <input
                          id={`cm-${s.id}`}
                          value={d.comment}
                          onChange={(e) => setDraft((prev) => ({ ...prev, [s.id]: { ...d, comment: e.target.value } }))}
                          className={INPUT}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => saveMark(s)}
                        disabled={savingId === s.id}
                        className={`inline-flex items-center justify-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
                        style={{ backgroundColor: GREEN }}
                      >
                        {savingId === s.id && <Loader2 className="h-4 w-4 animate-spin" />}
                        {at?.marked_at ? 'Update' : 'Save mark'}
                      </button>
                    </div>
                    {at?.marked_at && at.score != null && (
                      <p className="mt-2 text-xs text-green-800">Marked: {at.score} out of {a.max_marks}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
