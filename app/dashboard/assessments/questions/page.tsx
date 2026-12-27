'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { runExtract } from '@/lib/extractQuestions';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';
const BTN = `inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 ${FOCUS}`;

type QKind = 'mcq' | 'short' | 'theory';
const KIND_LABEL: Record<QKind, string> = { mcq: 'Multiple choice', short: 'Fill-in', theory: 'Theory' };

interface Opt {
  label: string;
  text: string;
}
interface QDraft {
  id: string;
  isNew: boolean;
  position: number;
  kind: QKind;
  text: string;
  options: Opt[];
  correctIndex: number;
  accepted: string;
  model_answer: string;
  marks: string;
  note: string;
}
interface Info {
  id: string;
  title: string;
  mode: string;
  max_marks: number;
  pdf_path: string | null;
}

const blankOptions = (): Opt[] => ['A', 'B', 'C', 'D'].map((label) => ({ label, text: '' }));
const blank = (kind: QKind, position: number): QDraft => ({
  id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  isNew: true,
  position,
  kind,
  text: '',
  options: kind === 'mcq' ? blankOptions() : [],
  correctIndex: -1,
  accepted: '',
  model_answer: '',
  marks: kind === 'theory' ? '5' : '1',
  note: '',
});

function QuestionCard({
  q,
  title,
  busy,
  note,
  onSave,
  onDelete,
  onCancel,
}: {
  q: QDraft;
  title: string;
  busy: boolean;
  note?: string;
  onSave: (d: QDraft) => Promise<string | null>;
  onDelete?: () => void;
  onCancel?: () => void;
}) {
  const [d, setD] = useState<QDraft>(q);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  const set = (patch: Partial<QDraft>) => {
    setSaved(false);
    setD((prev) => ({ ...prev, ...patch }));
  };

  function changeKind(k: QKind) {
    set({
      kind: k,
      options: k === 'mcq' && d.options.length < 2 ? blankOptions() : d.options,
      marks: d.isNew && !d.text ? (k === 'theory' ? '5' : '1') : d.marks,
    });
  }

  async function save() {
    setErr('');
    const e = await onSave(d);
    if (e) setErr(e);
    else setSaved(true);
  }

  return (
    <div className="space-y-4 rounded border border-slate-200 bg-white p-5" style={d.isNew ? { borderColor: GOLD, borderWidth: 2 } : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-serif text-lg font-semibold text-slate-900">{title}</p>
        <select aria-label="Question type" value={d.kind} onChange={(e) => changeKind(e.target.value as QKind)} className={`${INPUT} !w-auto`}>
          {(Object.keys(KIND_LABEL) as QKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
      </div>

      {note && <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">Please check: {note}</p>}

      <div>
        <label className={LABEL} htmlFor={`t-${d.id}`}>Question</label>
        <textarea id={`t-${d.id}`} rows={3} value={d.text} onChange={(e) => set({ text: e.target.value })} className={INPUT} />
      </div>

      {d.kind === 'mcq' && (
        <fieldset className="space-y-2">
          <legend className={LABEL}>Options (tap the circle beside the correct one)</legend>
          {d.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name={`c-${d.id}`}
                checked={d.correctIndex === i}
                onChange={() => set({ correctIndex: i })}
                aria-label={`Option ${String.fromCharCode(65 + i)} is correct`}
                className="h-5 w-5 shrink-0"
              />
              <span className="w-5 shrink-0 text-sm font-semibold text-slate-700">{String.fromCharCode(65 + i)}</span>
              <input
                value={o.text}
                onChange={(e) => set({ options: d.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                className={INPUT}
                aria-label={`Option ${String.fromCharCode(65 + i)}`}
              />
              {d.options.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    set({
                      options: d.options.filter((_, j) => j !== i),
                      correctIndex: d.correctIndex === i ? -1 : d.correctIndex > i ? d.correctIndex - 1 : d.correctIndex,
                    })
                  }
                  aria-label={`Remove option ${String.fromCharCode(65 + i)}`}
                  className={`rounded border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-100 ${FOCUS}`}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {d.options.length < 8 && (
            <button type="button" onClick={() => set({ options: [...d.options, { label: '', text: '' }] })} className={`${BTN} !py-1.5 text-xs`}>
              Add an option
            </button>
          )}
        </fieldset>
      )}

      {d.kind === 'short' && (
        <div>
          <label className={LABEL} htmlFor={`a-${d.id}`}>Accepted answers (one per line)</label>
          <textarea id={`a-${d.id}`} rows={3} value={d.accepted} onChange={(e) => set({ accepted: e.target.value })} className={INPUT} />
          <p className="mt-1 text-xs text-slate-500">A student’s answer is marked right if it matches any line. Capital letters and extra spaces are ignored.</p>
        </div>
      )}

      {d.kind === 'theory' && (
        <div>
          <label className={LABEL} htmlFor={`m-${d.id}`}>Marking guide (only you see this)</label>
          <textarea id={`m-${d.id}`} rows={3} value={d.model_answer} onChange={(e) => set({ model_answer: e.target.value })} className={INPUT} />
          <p className="mt-1 text-xs text-slate-500">You mark theory questions yourself on the Mark screen.</p>
        </div>
      )}

      <div className="max-w-[10rem]">
        <label className={LABEL} htmlFor={`k-${d.id}`}>Marks</label>
        <input id={`k-${d.id}`} type="number" min={0.5} step="0.5" value={d.marks} onChange={(e) => set({ marks: e.target.value })} className={INPUT} />
      </div>

      {err && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} {d.isNew ? 'Save question' : 'Save changes'}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className={BTN}>Cancel</button>}
        {onDelete && (
          <button type="button" onClick={onDelete} className={`inline-flex items-center rounded border border-red-300 px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-50 ${FOCUS}`}>
            Delete
          </button>
        )}
        {saved && !d.isNew && <span className="text-sm text-green-800">Saved</span>}
      </div>
    </div>
  );
}

export default function QuestionsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [id, setId] = useState('');
  const [info, setInfo] = useState<Info | null>(null);
  const [qs, setQs] = useState<QDraft[]>([]);
  const [adding, setAdding] = useState<QDraft | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState('');
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (aid: string) => {
    const { data: a } = await supabase.from('assessments').select('id, title, mode, max_marks, pdf_path').eq('id', aid).maybeSingle();
    if (!a) {
      setMsg('This test could not be found, or it is not yours.');
      return;
    }
    setInfo(a as Info);

    const { data: rows } = await supabase.from('assessment_questions').select('*').eq('assessment_id', aid).order('position');
    const ids = (rows || []).map((r: any) => r.id as string);
    const keyMap: Record<string, any> = {};
    if (ids.length) {
      const { data: keys } = await supabase.from('assessment_answer_keys').select('*').in('question_id', ids);
      (keys || []).forEach((k: any) => {
        keyMap[k.question_id] = k;
      });
    }
    const drafts: QDraft[] = (rows || []).map((r: any) => {
      const k = keyMap[r.id] || {};
      let opts: Opt[] = Array.isArray(r.options) ? (r.options as Opt[]) : [];
      if (r.kind === 'mcq' && opts.length < 2) opts = blankOptions();
      return {
        id: r.id,
        isNew: false,
        position: r.position,
        kind: r.kind,
        text: r.text,
        options: opts,
        correctIndex: r.kind === 'mcq' ? opts.findIndex((o) => o.label === k.correct) : -1,
        accepted: (k.accepted || []).join('\n'),
        model_answer: k.model_answer || '',
        marks: String(r.marks),
        note: k.note || '',
      };
    });
    setQs(drafts);

    const { count } = await supabase.from('assessment_attempts').select('id', { count: 'exact', head: true }).eq('assessment_id', aid);
    setAttempts(count || 0);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['teacher', 'admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      const aid = new URLSearchParams(window.location.search).get('id');
      if (!aid) return router.replace('/dashboard/assessments');
      setId(aid);
      try {
        const n = sessionStorage.getItem('hmc_notice');
        if (n) {
          setNotice(n);
          sessionStorage.removeItem('hmc_notice');
        }
      } catch {
        // storage unavailable
      }
      await load(aid);
      setReady(true);
    })();
  }, [router, load]);

  const nextPosition = () => (qs.length ? Math.max(...qs.map((q) => q.position)) + 1 : 1);

  async function saveQuestion(d: QDraft): Promise<string | null> {
    const text = d.text.trim();
    if (!text) return 'Type the question first.';
    const marks = Number(d.marks);
    if (!(marks > 0)) return 'Marks must be more than 0.';

    let options: Opt[] | null = null;
    let correct: string | null = null;
    if (d.kind === 'mcq') {
      const filled = d.options.map((o, i) => ({ text: o.text.trim(), i })).filter((o) => o.text);
      if (filled.length < 2) return 'Give at least two options.';
      const pos = filled.findIndex((o) => o.i === d.correctIndex);
      if (pos < 0) return 'Tap the circle beside the correct option.';
      options = filled.map((o, n) => ({ label: String.fromCharCode(65 + n), text: o.text }));
      correct = String.fromCharCode(65 + pos);
    }
    const accepted =
      d.kind === 'short' ? d.accepted.split('\n').map((x) => x.trim()).filter(Boolean) : [];
    if (d.kind === 'short' && !accepted.length) return 'Add at least one accepted answer.';

    setBusy(true);
    setMsg('');
    const row = { assessment_id: id, position: d.position, kind: d.kind, text, options, marks };
    let qid = d.id;
    if (d.isNew) {
      const { data, error } = await supabase.from('assessment_questions').insert(row).select('id').single();
      if (error || !data) {
        setBusy(false);
        return error?.message || 'Could not save.';
      }
      qid = data.id as string;
    } else {
      const { error } = await supabase.from('assessment_questions').update(row).eq('id', d.id);
      if (error) {
        setBusy(false);
        return error.message;
      }
    }
    const { error: kErr } = await supabase.from('assessment_answer_keys').upsert(
      {
        question_id: qid,
        correct,
        accepted,
        model_answer: d.kind === 'theory' ? d.model_answer.trim() || null : null,
        note: null,
      },
      { onConflict: 'question_id' }
    );
    if (kErr) {
      setBusy(false);
      return kErr.message;
    }
    await load(id);
    if (d.isNew) setAdding(blank(d.kind, d.position + 1));
    setBusy(false);
    return null;
  }

  async function removeQuestion(d: QDraft) {
    if (!window.confirm('Delete this question?')) return;
    setMsg('');
    const { error } = await supabase.from('assessment_questions').delete().eq('id', d.id);
    if (error) return setMsg(error.message);
    await load(id);
  }

  async function readWithAi() {
    if (qs.length && !window.confirm('This replaces every question below with new ones made from the file. Continue?')) return;
    setMsg('');
    setNotice('');
    setWorking('Reading the paper with AI. This can take a minute, so please keep this page open.');
    const r = await runExtract(id);
    setWorking('');
    if (r.ok) {
      setNotice(`The AI found ${r.count} questions. Please check them.`);
      await load(id);
    } else {
      setMsg(`The AI could not read the paper: ${r.message}`);
    }
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  const total = qs.reduce((s, q) => s + (Number(q.marks) || 0), 0);
  const flagged = qs.filter(
    (q) =>
      q.note ||
      (q.kind === 'mcq' && q.correctIndex < 0) ||
      (q.kind === 'short' && !q.accepted.trim())
  ).length;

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
        {working && (
          <p role="status" className="flex items-center gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Loader2 className="h-4 w-4 animate-spin" /> {working}
          </p>
        )}

        {info && (
          <>
            <div>
              <h1 className="font-serif text-3xl font-semibold text-slate-900">{info.title}</h1>
              <p className="mt-2 text-slate-600">
                {qs.length} question{qs.length === 1 ? '' : 's'}, {total} marks in total. Scores are scaled to the {info.max_marks} marks this
                {' '}carries.
              </p>
              {flagged > 0 && (
                <p className="mt-2 text-sm font-medium text-amber-800">
                  {flagged} question{flagged === 1 ? ' needs' : 's need'} a check, shown in amber below.
                </p>
              )}
              {attempts > 0 && (
                <p className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {attempts} student{attempts === 1 ? ' has' : 's have'} already started this test. Changing a question or its answer now can
                  change their marks.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                {info.pdf_path && (
                  <button type="button" onClick={readWithAi} disabled={!!working} className={`${BTN} disabled:opacity-60`}>
                    Read the uploaded file with AI
                  </button>
                )}
              </div>
              <p className="mt-3 text-sm text-slate-600">
                You can type questions by hand, let the AI make them from your file, or mix both. Students only see the questions once they enter the code.
              </p>
            </div>

            {qs.length === 0 && !adding && (
              <p className="rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
                No questions yet. Add the first one below.
              </p>
            )}

            <div className="space-y-4">
              {qs.map((q, i) => (
                <QuestionCard
                  key={q.id}
                  q={q}
                  title={`Question ${i + 1}`}
                  busy={busy}
                  note={q.note || undefined}
                  onSave={saveQuestion}
                  onDelete={() => removeQuestion(q)}
                />
              ))}
              {adding && (
                <QuestionCard
                  key={adding.id}
                  q={adding}
                  title={`Question ${qs.length + 1}`}
                  busy={busy}
                  onSave={saveQuestion}
                  onCancel={() => setAdding(null)}
                />
              )}
            </div>

            {!adding && (
              <div className="flex flex-wrap gap-3">
                {(Object.keys(KIND_LABEL) as QKind[]).map((k) => (
                  <button key={k} type="button" onClick={() => setAdding(blank(k, nextPosition()))} className={`${BTN} !border-2`} style={{ borderColor: GOLD }}>
                    Add {KIND_LABEL[k].toLowerCase()} question
                  </button>
                ))}
              </div>
            )}
            {adding && (
              <p className="text-sm text-slate-600">After you save a question, a blank one opens for the next question.</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
