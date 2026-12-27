'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CLASSES } from '@/lib/classes';
import { runExtract } from '@/lib/extractQuestions';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';
const BTN = `inline-flex items-center gap-2 rounded border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 ${FOCUS}`;

type Kind = 'assignment' | 'test' | 'exam';
type How = 'paper' | 'ai' | 'manual';
const KIND_LABEL: Record<Kind, string> = { assignment: 'Assignment', test: 'Test', exam: 'Examination' };

interface Subject {
  id: string;
  name: string;
}
interface Pair {
  class_name: string;
  subject_id: string;
}
interface Assessment {
  id: string;
  class_name: string;
  subject_id: string;
  teacher_id: string;
  kind: Kind;
  title: string;
  instructions: string | null;
  pdf_path: string | null;
  max_marks: number;
  duration_minutes: number;
  opens_at: string;
  closes_at: string;
  mode: 'paper' | 'cbt';
  results_released: boolean;
}
interface Form {
  class_name: string;
  subject_id: string;
  kind: Kind;
  title: string;
  instructions: string;
  max_marks: string;
  duration_minutes: string;
  opens_at: string;
  closes_at: string;
  how: How;
}
interface Counts {
  started: number;
  submitted: number;
  marked: number;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomCode(len = 6) {
  const a = new Uint32Array(len);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

const extOf = (name: string) => {
  const n = name.toLowerCase();
  return n.endsWith('.pdf') ? 'pdf' : n.endsWith('.docx') ? 'docx' : '';
};
const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const HOW_HELP: Record<How, string> = {
  paper: 'Students open your file on screen, then type or upload their answers. You mark them by hand.',
  ai: 'Include the answers in your file. The AI reads it and makes the questions, then you check them before students see them. Marked automatically.',
  manual: 'You type the questions and answers yourself on the next screen. Marked automatically. A file is optional.',
};

function AssessmentForm({
  initial,
  subjects,
  pairs,
  isAdmin,
  saving,
  onSave,
  onCancel,
}: {
  initial: Assessment | null;
  subjects: Subject[];
  pairs: Pair[];
  isAdmin: boolean;
  saving: boolean;
  onSave: (f: Form, file: File | null) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState<Form>(() => {
    if (initial) {
      return {
        class_name: initial.class_name,
        subject_id: initial.subject_id,
        kind: initial.kind,
        title: initial.title,
        instructions: initial.instructions || '',
        max_marks: String(initial.max_marks),
        duration_minutes: String(initial.duration_minutes),
        opens_at: toLocalInput(new Date(initial.opens_at)),
        closes_at: toLocalInput(new Date(initial.closes_at)),
        how: initial.mode === 'cbt' ? (initial.pdf_path ? 'ai' : 'manual') : 'paper',
      };
    }
    const now = new Date();
    return {
      class_name: '',
      subject_id: '',
      kind: 'test',
      title: '',
      instructions: '',
      max_marks: '10',
      duration_minutes: '40',
      opens_at: toLocalInput(now),
      closes_at: toLocalInput(new Date(now.getTime() + 24 * 3600 * 1000)),
      how: 'ai',
    };
  });
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');

  const classOptions = useMemo(
    () => (isAdmin ? CLASSES : CLASSES.filter((c) => pairs.some((p) => p.class_name === c))),
    [isAdmin, pairs]
  );
  const subjectOptions = useMemo(
    () =>
      isAdmin
        ? subjects
        : subjects.filter((s) => pairs.some((p) => p.class_name === f.class_name && p.subject_id === s.id)),
    [isAdmin, subjects, pairs, f.class_name]
  );

  const set = (k: keyof Form, v: string) => setF((prev) => ({ ...prev, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.class_name || !f.subject_id) return setErr('Choose a class and a subject.');
    if (!f.title.trim()) return setErr('Give it a title.');
    if (!(Number(f.max_marks) > 0)) return setErr('Marks must be more than 0.');
    if (!(Number(f.duration_minutes) > 0)) return setErr('Time allowed must be more than 0 minutes.');
    if (!f.opens_at || !f.closes_at) return setErr('Set when it opens and closes.');
    if (new Date(f.closes_at) <= new Date(f.opens_at)) return setErr('It must close after it opens.');
    if (!initial && f.how !== 'manual' && !file) return setErr('Choose the question paper (a PDF or Word file).');
    if (file) {
      const n = file.name.toLowerCase();
      if (n.endsWith('.doc')) return setErr('Old Word files (.doc) cannot be read. Open it in Word and save it as .docx.');
      if (!extOf(file.name)) return setErr('The question paper must be a PDF or a .docx Word file.');
      if (file.size > 10 * 1024 * 1024) return setErr('The file is larger than 10 MB. Compress it and try again.');
    }
    setErr('');
    onSave(f, file);
  }

  const showFile = f.how !== 'manual' || !!initial?.pdf_path || !!file;

  return (
    <form onSubmit={submit} className="space-y-4 rounded border-2 bg-white p-5" style={{ borderColor: GOLD }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="kind">Type</label>
          <select id="kind" value={f.kind} onChange={(e) => set('kind', e.target.value)} className={INPUT}>
            {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="title">Title</label>
          <input id="title" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="First term test" className={INPUT} />
        </div>
        <div>
          <label className={LABEL} htmlFor="cls">Class</label>
          <select
            id="cls"
            value={f.class_name}
            onChange={(e) => setF((prev) => ({ ...prev, class_name: e.target.value, subject_id: '' }))}
            className={INPUT}
          >
            <option value="">Choose a class</option>
            {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="sub">Subject</label>
          <select id="sub" value={f.subject_id} onChange={(e) => set('subject_id', e.target.value)} className={INPUT}>
            <option value="">{f.class_name ? 'Choose a subject' : 'Choose a class first'}</option>
            {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className={LABEL} htmlFor="how">How will students take it?</label>
        <select id="how" value={f.how} onChange={(e) => set('how', e.target.value)} className={INPUT}>
          <option value="ai">CBT on screen, AI makes the questions from my file</option>
          <option value="manual">CBT on screen, I type the questions myself</option>
          <option value="paper">Students read my file and write their answers</option>
        </select>
        <p className="mt-1 text-xs text-slate-500">{HOW_HELP[f.how]}</p>
      </div>

      {showFile && (
        <div>
          <p className={LABEL}>
            Question paper{f.how === 'manual' ? ' (optional)' : ''}
            {initial?.pdf_path ? ' (leave empty to keep the current file)' : ''}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-amber-500">
              <Upload className="h-4 w-4" />
              {file ? 'Change file' : 'Choose PDF or Word file'}
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <span className="text-sm text-slate-600">{file ? file.name : initial?.pdf_path ? 'Current file kept' : 'No file chosen'}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">PDF or Word (.docx), up to 10 MB.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="marks">Marks it carries</label>
          <input id="marks" type="number" min={1} value={f.max_marks} onChange={(e) => set('max_marks', e.target.value)} className={INPUT} />
          <p className="mt-1 text-xs text-slate-500">
            {f.kind === 'exam'
              ? 'An examination counts toward the 70 exam marks.'
              : 'Tests and assignments count toward the 30 CA marks.'}
          </p>
        </div>
        <div>
          <label className={LABEL} htmlFor="dur">Time allowed (minutes)</label>
          <input id="dur" type="number" min={1} value={f.duration_minutes} onChange={(e) => set('duration_minutes', e.target.value)} className={INPUT} />
          <p className="mt-1 text-xs text-slate-500">The clock starts when the student enters the code.</p>
        </div>
        <div>
          <label className={LABEL} htmlFor="opens">Opens</label>
          <input id="opens" type="datetime-local" value={f.opens_at} onChange={(e) => set('opens_at', e.target.value)} className={INPUT} />
        </div>
        <div>
          <label className={LABEL} htmlFor="closes">Closes</label>
          <input id="closes" type="datetime-local" value={f.closes_at} onChange={(e) => set('closes_at', e.target.value)} className={INPUT} />
        </div>
      </div>

      <div>
        <label className={LABEL} htmlFor="ins">Instructions for students (optional)</label>
        <textarea id="ins" rows={3} value={f.instructions} onChange={(e) => set('instructions', e.target.value)} className={INPUT} />
      </div>

      {err && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} {initial ? 'Save changes' : 'Create and get code'}
        </button>
        <button type="button" onClick={onCancel} className={`${BTN} !px-4 !py-2.5 text-sm`}>Cancel</button>
      </div>
    </form>
  );
}

export default function AssessmentsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [meId, setMeId] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [list, setList] = useState<Assessment[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [qCounts, setQCounts] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<Assessment | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState('');
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async (uid: string, admin: boolean) => {
    const [s, a, c, t, q] = await Promise.all([
      supabase.from('school_subjects').select('id, name').order('name'),
      supabase.from('assessments').select('*').order('opens_at', { ascending: false }).limit(200),
      supabase.from('assessment_codes').select('assessment_id, code'),
      supabase.from('assessment_attempts').select('assessment_id, submitted_at, marked_at').limit(8000),
      supabase.from('assessment_questions').select('assessment_id').limit(20000),
    ]);
    setSubjects((s.data as Subject[]) || []);
    setList((a.data as Assessment[]) || []);
    const cm: Record<string, string> = {};
    (c.data || []).forEach((r: any) => {
      cm[r.assessment_id] = r.code;
    });
    setCodes(cm);
    const counts2: Record<string, Counts> = {};
    (t.data || []).forEach((r: any) => {
      const x = (counts2[r.assessment_id] ||= { started: 0, submitted: 0, marked: 0 });
      x.started++;
      if (r.submitted_at) x.submitted++;
      if (r.marked_at) x.marked++;
    });
    setCounts(counts2);
    const qm: Record<string, number> = {};
    (q.data || []).forEach((r: any) => {
      qm[r.assessment_id] = (qm[r.assessment_id] || 0) + 1;
    });
    setQCounts(qm);
    if (!admin) {
      const { data: p } = await supabase.from('teaching_assignments').select('class_name, subject_id').eq('teacher_id', uid);
      setPairs((p as Pair[]) || []);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['teacher', 'admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      const admin = me.role !== 'teacher';
      setMeId(uid);
      setIsAdmin(admin);
      await refresh(uid, admin);
      setReady(true);
    })();
  }, [router, refresh]);

  const subjectName = useMemo(() => {
    const m: Record<string, string> = {};
    subjects.forEach((s) => (m[s.id] = s.name));
    return m;
  }, [subjects]);

  async function makeCode(id: string): Promise<string | null> {
    for (let i = 0; i < 6; i++) {
      const code = randomCode();
      const { error } = await supabase.from('assessment_codes').upsert({ assessment_id: id, code }, { onConflict: 'assessment_id' });
      if (!error) return code;
      if (error.code !== '23505') break;
    }
    return null;
  }

  async function save(f: Form, file: File | null) {
    setSaving(true);
    setMsg('');
    setNotice('');
    const isNew = editing === 'new';
    const row = {
      class_name: f.class_name,
      subject_id: f.subject_id,
      kind: f.kind,
      title: f.title.trim(),
      instructions: f.instructions.trim() || null,
      max_marks: Number(f.max_marks),
      duration_minutes: Number(f.duration_minutes),
      opens_at: new Date(f.opens_at).toISOString(),
      closes_at: new Date(f.closes_at).toISOString(),
      mode: f.how === 'paper' ? 'paper' : 'cbt',
    };
    try {
      let id: string;
      if (isNew) {
        const { data, error } = await supabase.from('assessments').insert({ ...row, teacher_id: meId }).select('id').single();
        if (error || !data) throw new Error(error?.message || 'Could not save.');
        id = data.id as string;
      } else {
        id = (editing as Assessment).id;
        const { error } = await supabase.from('assessments').update(row).eq('id', id);
        if (error) throw new Error(error.message);
      }

      if (file) {
        const ext = extOf(file.name);
        const path = `${id}/questions.${ext}`;
        const old = !isNew ? (editing as Assessment).pdf_path : null;
        const up = await supabase.storage
          .from('assessments')
          .upload(path, file, { contentType: ext === 'pdf' ? 'application/pdf' : DOCX, upsert: true });
        if (up.error) {
          if (isNew) await supabase.from('assessments').delete().eq('id', id);
          throw new Error(`The file could not be uploaded: ${up.error.message}`);
        }
        if (old && old !== path) await supabase.storage.from('assessments').remove([old]);
        await supabase.from('assessments').update({ pdf_path: path }).eq('id', id);
      }

      let line = isNew ? '' : 'Saved.';
      if (isNew) {
        const code = await makeCode(id);
        line = code ? `Created. Give this code to the class: ${code}.` : 'Created, but the code could not be made. Use New code on it.';
      }

      if (f.how === 'ai' && file) {
        setWorking('Reading the paper with AI. This can take a minute, so please keep this page open.');
        const r = await runExtract(id);
        line += r.ok
          ? ` The AI found ${r.count} questions. Please check them.`
          : ` The AI could not read the paper (${r.message}). You can add the questions by hand below.`;
      }

      if (f.how !== 'paper' && (isNew || (f.how === 'ai' && file))) {
        sessionStorage.setItem('hmc_notice', line);
        router.push(`/dashboard/assessments/questions?id=${id}`);
        return;
      }

      setNotice(line);
      setEditing(null);
      await refresh(meId, isAdmin);
    } catch (e: any) {
      setMsg(e?.message || 'Could not save.');
    }
    setWorking('');
    setSaving(false);
  }

  async function newCode(a: Assessment) {
    setMsg('');
    const code = await makeCode(a.id);
    if (code) {
      setNotice(`New code for ${a.title}: ${code}. The old code no longer works.`);
      await refresh(meId, isAdmin);
    } else setMsg('Could not make a new code. Try again.');
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Copied ${code}.`);
    } catch {
      setNotice(`Code: ${code}`);
    }
  }

  async function openPaper(a: Assessment) {
    if (!a.pdf_path) return;
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('assessments').createSignedUrl(a.pdf_path, 300);
    if (error || !data) {
      w?.close();
      setMsg(error?.message || 'Could not open the file.');
      return;
    }
    if (w) w.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  async function toggleRelease(a: Assessment) {
    setMsg('');
    const { error } = await supabase.from('assessments').update({ results_released: !a.results_released }).eq('id', a.id);
    if (error) return setMsg(error.message);
    setNotice(a.results_released ? 'Results hidden from students.' : 'Results released. Students can now see their scores.');
    await refresh(meId, isAdmin);
  }

  async function remove(a: Assessment) {
    if (!window.confirm(`Delete “${a.title}”? Students’ answers and marks for it are deleted too.`)) return;
    setMsg('');
    setNotice('');
    const { error } = await supabase.from('assessments').delete().eq('id', a.id);
    if (error) return setMsg(error.message);
    if (a.pdf_path) await supabase.storage.from('assessments').remove([a.pdf_path]);
    setNotice('Deleted.');
    await refresh(meId, isAdmin);
  }

  const status = (a: Assessment) => {
    const now = Date.now();
    if (now < new Date(a.opens_at).getTime()) return { label: 'Not open yet', cls: 'bg-slate-100 text-slate-700' };
    if (now >= new Date(a.closes_at).getTime()) return { label: 'Closed', cls: 'bg-red-100 text-red-800' };
    return { label: 'Open now', cls: 'bg-green-100 text-green-900' };
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  const canCreate = isAdmin || pairs.length > 0;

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
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Tests and exams</h1>
          <p className="mt-2 text-slate-600">
            Set a test, assignment or exam, then give the class the code. Students enter it on their dashboard.
          </p>
        </div>

        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
        {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}
        {working && (
          <p role="status" className="flex items-center gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Loader2 className="h-4 w-4 animate-spin" /> {working}
          </p>
        )}

        {!canCreate && (
          <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            You have no classes or subjects assigned yet, so you cannot set work. Ask the school office to assign them.
          </p>
        )}

        {canCreate && editing === 'new' && (
          <AssessmentForm initial={null} subjects={subjects} pairs={pairs} isAdmin={isAdmin} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
        )}
        {canCreate && editing !== 'new' && (
          <button type="button" onClick={() => { setNotice(''); setMsg(''); setEditing('new'); }} className={`rounded px-5 py-2.5 text-sm font-semibold text-white ${FOCUS}`} style={{ backgroundColor: GREEN }}>
            Set a new test, assignment or exam
          </button>
        )}

        {list.length === 0 && editing !== 'new' && (
          <p className="rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">Nothing set yet.</p>
        )}

        <ul className="space-y-4">
          {list.map((a) =>
            editing && editing !== 'new' && editing.id === a.id ? (
              <li key={a.id}>
                <AssessmentForm initial={a} subjects={subjects} pairs={pairs} isAdmin={isAdmin} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={a.id} className="rounded border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-serif text-lg font-semibold text-slate-900">{a.title}</p>
                    <p className="text-sm text-slate-600">
                      {a.class_name}, {subjectName[a.subject_id] || 'Subject'}, {KIND_LABEL[a.kind]}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded bg-stone-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {a.mode === 'cbt' ? 'CBT' : 'Paper'}
                    </span>
                    <span className={`rounded px-2.5 py-1 text-xs font-semibold ${status(a).cls}`}>{status(a).label}</span>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-700">
                  Carries {a.max_marks} marks toward {a.kind === 'exam' ? 'Exam (70)' : 'CA (30)'}, {a.duration_minutes} minutes.
                  Opens {fmt(a.opens_at)}, closes {fmt(a.closes_at)}.
                </p>

                {a.mode === 'cbt' && (qCounts[a.id] || 0) === 0 && (
                  <p className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    No questions yet. Students cannot take it until you add some.
                  </p>
                )}
                {a.mode === 'cbt' && (qCounts[a.id] || 0) > 0 && (
                  <p className="mt-3 text-sm text-slate-700">{qCounts[a.id]} questions</p>
                )}

                {codes[a.id] && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded bg-stone-50 px-4 py-3">
                    <span className="text-xs text-slate-500">Student code</span>
                    <span className="font-mono text-2xl font-bold tracking-widest text-slate-900">{codes[a.id]}</span>
                    <button type="button" onClick={() => copy(codes[a.id])} className={BTN}>Copy</button>
                    <button type="button" onClick={() => newCode(a)} className={BTN}>New code</button>
                  </div>
                )}

                <p className="mt-3 text-sm text-slate-600">
                  Started {counts[a.id]?.started || 0}, submitted {counts[a.id]?.submitted || 0}, marked {counts[a.id]?.marked || 0}.
                  Results {a.results_released ? 'released' : 'not released'}.
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {a.mode === 'cbt' && (
                    <Link href={`/dashboard/assessments/questions?id=${a.id}`} className={`inline-flex items-center rounded border-2 px-4 py-1.5 text-xs font-semibold ${FOCUS}`} style={{ borderColor: GOLD, color: GREEN }}>
                      Questions
                    </Link>
                  )}
                  <Link href={`/dashboard/assessments/mark?id=${a.id}`} className={`inline-flex items-center rounded px-4 py-2 text-xs font-semibold text-white ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                    Mark
                  </Link>
                  <button type="button" onClick={() => toggleRelease(a)} className={BTN}>
                    {a.results_released ? 'Hide results' : 'Release results'}
                  </button>
                  {a.pdf_path && <button type="button" onClick={() => openPaper(a)} className={BTN}>Question paper</button>}
                  <button type="button" onClick={() => { setNotice(''); setMsg(''); setEditing(a); }} className={BTN}>Edit</button>
                  <button type="button" onClick={() => remove(a)} className={`inline-flex items-center rounded border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 ${FOCUS}`}>Delete</button>
                </div>
              </li>
            )
          )}
        </ul>
      </main>
    </div>
  );
}
