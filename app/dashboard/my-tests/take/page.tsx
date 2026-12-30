'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { Loader2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import MathText from '@/lib/MathText';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;

interface Assessment {
  id: string;
  title: string;
  kind: string;
  mode: 'paper' | 'cbt';
  instructions: string | null;
  pdf_path: string | null;
  max_marks: number;
  duration_minutes: number;
  results_released: boolean;
  subject_id: string;
}
interface Attempt {
  id: string;
  ends_at: string;
  submitted_at: string | null;
  answer_text: string | null;
  answer_files: string[];
  answer_data: Record<string, string> | null;
  score: number | null;
  marked_at: string | null;
}
interface Question {
  id: string;
  position: number;
  kind: 'mcq' | 'short' | 'theory';
  text: string;
  options: { label: string; text: string }[] | null;
  marks: number;
}

function toJpegBlob(file: File, maxW: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not process the picture.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the picture.'))), 'image/jpeg', 0.85);
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file is not a picture.'));
    };
    img.src = url;
  });
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
};

export default function TakePage() {
  const router = useRouter();
  const [phase, setPhase] = useState<'loading' | 'active' | 'submitted' | 'timeup' | 'error'>('loading');
  const [uid, setUid] = useState('');
  const [a, setA] = useState<Assessment | null>(null);
  const [subject, setSubject] = useState('');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [saveNote, setSaveNote] = useState('');

  const answersRef = useRef<Record<string, string>>({});
  const typedRef = useRef('');
  const submittingRef = useRef(false);
  answersRef.current = answers;
  typedRef.current = typed;

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle();
      if (!me || me.role !== 'student') return router.replace('/dashboard');
      setUid(id);

      const aid = new URLSearchParams(window.location.search).get('id');
      if (!aid) return router.replace('/dashboard/my-tests');

      // Use the school's clock, not the phone's
      let off = 0;
      try {
        const t0 = Date.now();
        const { data: st } = await supabase.rpc('server_now');
        if (st) off = new Date(st as string).getTime() - (t0 + Date.now()) / 2;
      } catch {
        off = 0;
      }
      setOffset(off);

      const { data: asm } = await supabase.from('assessments').select('*').eq('id', aid).maybeSingle();
      const { data: att } = await supabase.from('assessment_attempts').select('*').eq('assessment_id', aid).eq('student_id', id).maybeSingle();
      if (!asm || !att) return router.replace('/dashboard/my-tests');
      setA(asm as Assessment);
      setAttempt(att as Attempt);
      const { data: sub } = await supabase.from('school_subjects').select('name').eq('id', asm.subject_id).maybeSingle();
      setSubject(sub?.name || '');

      const nowMs = Date.now() + off;
      setNow(nowMs);
      if (att.submitted_at) return setPhase('submitted');
      if (nowMs > new Date(att.ends_at).getTime()) return setPhase('timeup');

      setAnswers((att.answer_data as Record<string, string>) || {});
      setTyped(att.answer_text || '');
      setFiles((att.answer_files as string[]) || []);

      if (asm.mode === 'cbt') {
        const { data: qs, error } = await supabase.from('assessment_questions').select('*').eq('assessment_id', aid).order('position');
        if (error) {
          setMsg(error.message);
          return setPhase('error');
        }
        setQuestions((qs as Question[]) || []);
      }
      setPhase('active');
    })();
  }, [router]);

  // the clock
  useEffect(() => {
    if (phase !== 'active') return;
    const tick = () => setNow(Date.now() + offset);
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, offset]);

  const remaining = attempt ? new Date(attempt.ends_at).getTime() - now : 0;

  const saveDraft = useCallback(async () => {
    if (!attempt || !a) return;
    const patch = a.mode === 'cbt' ? { answer_data: answersRef.current } : { answer_text: typedRef.current || null };
    const { error } = await supabase.from('assessment_attempts').update(patch).eq('id', attempt.id);
    if (!error) {
      setDirty(false);
      setSaveNote('Saved');
    } else setSaveNote('Not saved yet. Check your connection.');
  }, [attempt, a]);

  // save a moment after the student stops typing
  useEffect(() => {
    if (phase !== 'active' || !dirty) return;
    const t = setTimeout(() => {
      saveDraft();
    }, 1500);
    return () => clearTimeout(t);
  }, [answers, typed, dirty, phase, saveDraft]);

  const submit = useCallback(
    async (auto: boolean) => {
      if (!attempt || !a || submittingRef.current) return;
      if (!auto) {
        const unanswered = a.mode === 'cbt' ? questions.filter((q) => !(answersRef.current[q.id] || '').trim()).length : 0;
        const text = unanswered
          ? `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. Submit anyway? You cannot change your answers afterwards.`
          : 'Submit now? You cannot change your answers afterwards.';
        if (!window.confirm(text)) return;
      }
      submittingRef.current = true;
      setSubmitting(true);
      setMsg('');
      let error: { message: string } | null = null;
      if (a.mode === 'cbt') {
        const r = await supabase.rpc('submit_cbt', { p_attempt: attempt.id, p_answers: answersRef.current });
        error = r.error;
      } else {
        const r = await supabase
          .from('assessment_attempts')
          .update({ answer_text: typedRef.current || null, submitted_at: new Date().toISOString() })
          .eq('id', attempt.id);
        error = r.error;
      }
      if (error) {
        submittingRef.current = false;
        setSubmitting(false);
        if (/time is up/i.test(error.message)) return setPhase('timeup');
        setMsg(error.message);
        return;
      }
      const { data: fresh } = await supabase.from('assessment_attempts').select('*').eq('id', attempt.id).maybeSingle();
      if (fresh) setAttempt(fresh as Attempt);
      setSubmitting(false);
      setPhase('submitted');
    },
    [attempt, a, questions]
  );

  // time is up: send what the student has
  useEffect(() => {
    if (phase === 'active' && attempt && now > 0 && remaining <= 0) submit(true);
  }, [phase, attempt, now, remaining, submit]);

  function setAnswer(qid: string, v: string) {
    setAnswers((prev) => ({ ...prev, [qid]: v }));
    setDirty(true);
    setSaveNote('');
  }

  async function addFiles(list: FileList | null) {
    if (!list || !list.length || !attempt || !a) return;
    setMsg('');
    setUploading(true);
    let next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= 10) {
        setMsg('You can attach up to 10 files.');
        break;
      }
      try {
        const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
        if (isPdf && f.size > 10 * 1024 * 1024) throw new Error('A PDF must be under 10 MB.');
        const blob: Blob = isPdf ? f : await toJpegBlob(f, 1600);
        const path = `${a.id}/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${isPdf ? 'pdf' : 'jpg'}`;
        const up = await supabase.storage.from('submissions').upload(path, blob, { contentType: isPdf ? 'application/pdf' : 'image/jpeg' });
        if (up.error) throw new Error(up.error.message);
        next = [...next, path];
      } catch (e: any) {
        setMsg(e?.message || 'An upload failed.');
      }
    }
    const { error } = await supabase.from('assessment_attempts').update({ answer_files: next }).eq('id', attempt.id);
    if (error) setMsg(error.message);
    else setFiles(next);
    setUploading(false);
  }

  async function removeFile(path: string) {
    if (!attempt) return;
    const next = files.filter((p) => p !== path);
    await supabase.storage.from('submissions').remove([path]);
    const r = await supabase.from('assessment_attempts').update({ answer_files: next }).eq('id', attempt.id);
    if (r.error) setMsg(r.error.message);
    else setFiles(next);
  }

  async function openPaper() {
    if (!a?.pdf_path) return;
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('assessments').createSignedUrl(a.pdf_path, 600);
    if (error || !data) {
      w?.close();
      setMsg(error?.message || 'Could not open the question paper.');
      return;
    }
    if (w) w.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  const shell = (children: React.ReactNode) => (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      {children}
    </div>
  );

  if (phase === 'loading') {
    return shell(
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Opening your test
      </div>
    );
  }

  if (phase === 'error') {
    return shell(
      <main className="mx-auto max-w-2xl px-5 py-12">
        <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-800">{msg || 'Something went wrong.'}</p>
        <Link href="/dashboard/my-tests" className={`mt-4 inline-block underline ${FOCUS}`}>Back to tests and exams</Link>
      </main>
    );
  }

  if (phase === 'submitted' || phase === 'timeup') {
    const done = phase === 'submitted';
    return shell(
      <main className="mx-auto max-w-2xl space-y-5 px-5 py-12">
        <div className="mb-3 h-[3px] w-14" style={{ backgroundColor: GOLD }} />
        <h1 className="font-serif text-3xl font-semibold text-slate-900">{done ? 'Submitted' : 'Time is up'}</h1>
        <p className="text-slate-700">
          {done
            ? `Your answers for ${a?.title} have been sent.`
            : `The time for ${a?.title} has ended. The answers you saved were kept.`}
        </p>
        {a?.results_released && attempt?.marked_at && attempt.score != null ? (
          <p className="text-lg font-semibold text-green-800">Your score: {attempt.score} out of {a.max_marks}</p>
        ) : (
          <p className="text-slate-600">Your result will appear in Tests and exams once your teacher releases the results.</p>
        )}
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard/my-tests" className={`rounded px-5 py-2.5 text-sm font-semibold text-white ${FOCUS}`} style={{ backgroundColor: GREEN }}>
            Back to tests and exams
          </Link>
          {a?.results_released && done && (
            <Link href={`/dashboard/my-tests/review?id=${a.id}`} className={`rounded border-2 px-5 py-2.5 text-sm font-semibold ${FOCUS}`} style={{ borderColor: GOLD, color: GREEN }}>
              See my result
            </Link>
          )}
        </div>
      </main>
    );
  }

  if (!a || !attempt) return null;

  const low = remaining <= 5 * 60 * 1000;
  const veryLow = remaining <= 60 * 1000;
  const q = questions[current];
  const answered = questions.filter((x) => (answers[x.id] || '').trim()).length;

  return shell(
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate font-serif font-semibold text-slate-900">{a.title}</p>
            <p className="truncate text-xs text-slate-500">
              {subject}
              {a.mode === 'cbt' ? `, ${answered} of ${questions.length} answered` : ''}
            </p>
          </div>
          <div
            className={`shrink-0 rounded px-3 py-1.5 font-mono text-lg font-bold ${
              veryLow ? 'bg-red-100 text-red-800' : low ? 'bg-amber-100 text-amber-900' : 'bg-green-100 text-green-900'
            }`}
            role="timer"
            aria-label="Time left"
          >
            {mmss(remaining)}
          </div>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-5 py-8">
        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}

        {a.instructions && (
          <p className="whitespace-pre-wrap rounded border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{a.instructions}</p>
        )}

        {a.mode === 'paper' && (
          <>
            {a.pdf_path ? (
              <button type="button" onClick={openPaper} className={`w-full rounded border-2 px-5 py-3 text-sm font-semibold ${FOCUS}`} style={{ borderColor: GOLD, color: GREEN }}>
                Open the question paper
              </button>
            ) : (
              <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">There is no question paper file. Ask your teacher.</p>
            )}

            <div>
              <label htmlFor="ans" className="mb-1.5 block text-sm font-medium text-slate-800">Type your answers (optional)</label>
              <textarea
                id="ans"
                rows={10}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setDirty(true);
                  setSaveNote('');
                }}
                className={INPUT}
              />
              <p className="mt-1 text-xs text-slate-500">{saveNote || 'Your answers save automatically as you type.'}</p>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-800">Or upload photos or a PDF of your written answers</p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-amber-500">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading ? 'Uploading' : 'Add photos or PDF'}
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              {files.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {files.map((p, i) => (
                    <li key={p} className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-sm">
                      <span>Attachment {i + 1}</span>
                      <button type="button" onClick={() => removeFile(p)} className={`text-red-700 underline ${FOCUS}`}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {a.mode === 'cbt' && (
          <>
            {questions.length === 0 ? (
              <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
                There are no questions yet. Tell your teacher.
              </p>
            ) : (
              <>
                <nav aria-label="Questions" className="flex flex-wrap gap-2">
                  {questions.map((x, i) => (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => setCurrent(i)}
                      aria-current={i === current}
                      className={`h-10 w-10 rounded border text-sm font-semibold ${
                        i === current
                          ? 'border-green-800 bg-green-800 text-white'
                          : (answers[x.id] || '').trim()
                          ? 'border-green-300 bg-green-50 text-green-900'
                          : 'border-slate-300 bg-white text-slate-700'
                      } ${FOCUS}`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </nav>

                {q && (
                  <section className="rounded border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">
                      Question {current + 1} of {questions.length}, {q.marks} mark{q.marks === 1 ? '' : 's'}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-lg leading-loose text-slate-900"><MathText text={q.text} /></p>

                    {q.kind === 'mcq' && (
                      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Choose one answer">
                        {(q.options || []).map((o) => {
                          const on = (answers[q.id] || '').toUpperCase() === o.label.toUpperCase();
                          return (
                            <button
                              key={o.label}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => setAnswer(q.id, on ? '' : o.label)}
                              className={`flex w-full items-start gap-3 rounded border-2 px-4 py-3 text-left ${
                                on ? 'border-green-700 bg-green-50' : 'border-slate-200 bg-white hover:bg-stone-50'
                              } ${FOCUS}`}
                            >
                              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-green-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                                {o.label}
                              </span>
                              <span className="pt-0.5 text-slate-900"><MathText text={o.text} /></span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {q.kind === 'short' && (
                      <div className="mt-4">
                        <label htmlFor={`s-${q.id}`} className="mb-1.5 block text-sm font-medium text-slate-800">Your answer</label>
                        <input
                          id={`s-${q.id}`}
                          value={answers[q.id] || ''}
                          onChange={(e) => setAnswer(q.id, e.target.value)}
                          autoComplete="off"
                          className={INPUT}
                        />
                      </div>
                    )}

                    {q.kind === 'theory' && (
                      <div className="mt-4">
                        <label htmlFor={`t-${q.id}`} className="mb-1.5 block text-sm font-medium text-slate-800">Write your answer</label>
                        <textarea
                          id={`t-${q.id}`}
                          rows={8}
                          value={answers[q.id] || ''}
                          onChange={(e) => setAnswer(q.id, e.target.value)}
                          className={INPUT}
                        />
                      </div>
                    )}
                  </section>
                )}

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                    disabled={current === 0}
                    className={`rounded border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 ${FOCUS}`}
                  >
                    Previous
                  </button>
                  <span className="text-xs text-slate-500">{saveNote || 'Answers save automatically'}</span>
                  <button
                    type="button"
                    onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
                    disabled={current >= questions.length - 1}
                    className={`rounded border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 ${FOCUS}`}
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => submit(false)}
          disabled={submitting}
          className={`flex w-full items-center justify-center gap-2 rounded px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
          style={{ backgroundColor: GREEN }}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Submit my answers
        </button>
      </main>
    </>
  );
}
