'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import MathText from '@/lib/MathText';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

interface RQuestion {
  id: string;
  position: number;
  kind: 'mcq' | 'short' | 'theory';
  text: string;
  options: { label: string; text: string }[] | null;
  marks: number;
  given: string | null;
  correct: string | null;
  accepted: string[] | null;
  model_answer: string | null;
}
interface Review {
  title: string;
  max_marks: number;
  score: number | null;
  comment: string | null;
  questions: RQuestion[];
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export default function ReviewPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [paper, setPaper] = useState<{ title: string; score: number | null; max: number; comment: string | null } | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || me.role !== 'student') return router.replace('/dashboard');
      const id = new URLSearchParams(window.location.search).get('id');
      if (!id) return router.replace('/dashboard/my-tests');

      const { data: a } = await supabase.from('assessments').select('title, mode, max_marks, results_released').eq('id', id).maybeSingle();
      if (!a) {
        setMsg('This test could not be found.');
        return setLoading(false);
      }
      if (!a.results_released) {
        setMsg('Your teacher has not released the results yet. Please check again later.');
        return setLoading(false);
      }

      if (a.mode === 'cbt') {
        const { data: r, error } = await supabase.rpc('get_cbt_review', { p_assessment: id });
        if (error) setMsg(error.message);
        else setReview(r as Review);
      } else {
        const { data: at } = await supabase
          .from('assessment_attempts')
          .select('score, teacher_comment, marked_at')
          .eq('assessment_id', id)
          .eq('student_id', uid)
          .maybeSingle();
        setPaper({ title: a.title, score: at?.marked_at ? (at.score as number | null) : null, max: a.max_marks, comment: at?.teacher_comment || null });
      }
      setLoading(false);
    })();
  }, [router]);

  const shell = (children: React.ReactNode) => (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard/my-tests" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to tests and exams
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>
      <main className="mx-auto max-w-2xl space-y-6 px-5 py-10 sm:px-8">{children}</main>
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  if (msg) return shell(<p role="alert" className="rounded border border-amber-300 bg-amber-50 px-4 py-4 text-amber-900">{msg}</p>);

  if (paper) {
    return shell(
      <>
        <h1 className="font-serif text-3xl font-semibold text-slate-900">{paper.title}</h1>
        {paper.score != null ? (
          <p className="text-2xl font-semibold text-green-800">{paper.score} out of {paper.max}</p>
        ) : (
          <p className="text-slate-600">Your teacher has not finished marking yet.</p>
        )}
        {paper.comment && (
          <p className="rounded border border-slate-200 bg-white px-4 py-3 text-slate-800">
            <span className="font-medium">Teacher’s comment: </span>{paper.comment}
          </p>
        )}
      </>
    );
  }

  if (!review) return null;

  return shell(
    <>
      <div>
        <h1 className="font-serif text-3xl font-semibold text-slate-900">{review.title}</h1>
        {review.score != null ? (
          <p className="mt-2 text-2xl font-semibold text-green-800">{review.score} out of {review.max_marks}</p>
        ) : (
          <p className="mt-2 text-slate-600">Your teacher is still marking the theory questions, so your total is not ready.</p>
        )}
        {review.comment && (
          <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-3 text-slate-800">
            <span className="font-medium">Teacher’s comment: </span>{review.comment}
          </p>
        )}
      </div>

      <ol className="space-y-4">
        {review.questions.map((q, i) => {
          const given = (q.given || '').trim();
          let right: boolean | null = null;
          if (q.kind === 'mcq') right = !!given && !!q.correct && given.toUpperCase() === q.correct.toUpperCase();
          if (q.kind === 'short') right = !!given && (q.accepted || []).some((x) => norm(x) === norm(given));
          return (
            <li key={q.id} className="rounded border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs text-slate-500">Question {i + 1}, {q.marks} mark{q.marks === 1 ? '' : 's'}</p>
                {right !== null && (
                  <span className={`rounded px-2.5 py-1 text-xs font-semibold ${right ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-800'}`}>
                    {right ? 'Correct' : given ? 'Wrong' : 'Not answered'}
                  </span>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap leading-loose text-slate-900"><MathText text={q.text} /></p>

              {q.kind === 'mcq' && (
                <ul className="mt-3 space-y-1.5">
                  {(q.options || []).map((o) => {
                    const mine = given.toUpperCase() === o.label.toUpperCase();
                    const isRight = (q.correct || '').toUpperCase() === o.label.toUpperCase();
                    return (
                      <li
                        key={o.label}
                        className={`rounded border px-3 py-2 text-sm ${
                          isRight ? 'border-green-400 bg-green-50 text-green-900' : mine ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="font-semibold">{o.label}.</span> <MathText text={o.text} />
                        {mine && <span className="ml-2 text-xs font-semibold">Your answer</span>}
                        {isRight && <span className="ml-2 text-xs font-semibold">Correct answer</span>}
                      </li>
                    );
                  })}
                </ul>
              )}

              {q.kind === 'short' && (
                <div className="mt-3 space-y-1 text-sm">
                  <p>Your answer: <span className="font-medium"><MathText text={given || 'No answer'} /></span></p>
                  <p>Accepted: <span className="font-medium"><MathText text={(q.accepted || []).join(', ') || 'None listed'} /></span></p>
                </div>
              )}

              {q.kind === 'theory' && (
                <div className="mt-3 space-y-2 text-sm">
                  <p className="whitespace-pre-wrap">Your answer: <span className="font-medium"><MathText text={given || 'No answer'} /></span></p>
                  {q.model_answer && (
                    <p className="whitespace-pre-wrap rounded bg-stone-50 px-3 py-2">Marking guide: <MathText text={q.model_answer} /></p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
