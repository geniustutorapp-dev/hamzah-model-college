'use client';

import React, { useEffect, useState } from 'react';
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

const KIND_LABEL: Record<string, string> = { assignment: 'Assignment', test: 'Test', exam: 'Examination' };

interface Row {
  id: string;
  title: string;
  kind: string;
  mode: 'paper' | 'cbt';
  subject_id: string;
  max_marks: number;
  duration_minutes: number;
  opens_at: string;
  closes_at: string;
  results_released: boolean;
}
interface Att {
  assessment_id: string;
  ends_at: string;
  submitted_at: string | null;
  score: number | null;
  marked_at: string | null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function MyTestsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [subjects, setSubjects] = useState<Record<string, string>>({});
  const [attempts, setAttempts] = useState<Record<string, Att>>({});
  const [waiting, setWaiting] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || me.role !== 'student') return router.replace('/dashboard');

      const [a, s, t, p] = await Promise.all([
        supabase.from('assessments').select('id, title, kind, mode, subject_id, max_marks, duration_minutes, opens_at, closes_at, results_released').order('opens_at', { ascending: false }).limit(100),
        supabase.from('school_subjects').select('id, name'),
        supabase.from('assessment_attempts').select('assessment_id, ends_at, submitted_at, score, marked_at').eq('student_id', uid),
        supabase.rpc('my_pending_assessments'),
      ]);
      setRows((a.data as Row[]) || []);
      const sm: Record<string, string> = {};
      (s.data || []).forEach((r: any) => {
        sm[r.id] = r.name;
      });
      setSubjects(sm);
      const am: Record<string, Att> = {};
      (t.data || []).forEach((r: any) => {
        am[r.assessment_id] = r as Att;
      });
      setAttempts(am);
      setWaiting(((p.data || []) as any[]).filter((r) => !r.ready).map((r) => r.id));
      setReady(true);
    })();
  }, [router]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const c = code.trim().toUpperCase();
    if (c.length < 4) return setErr('Type the code your teacher gave you.');
    setBusy(true);
    const { data, error } = await supabase.rpc('start_assessment', { p_code: c });
    if (error) {
      setErr(error.message);
      setBusy(false);
      return;
    }
    router.push(`/dashboard/my-tests/take?id=${(data as any).assessment_id}`);
  }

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
        <div className="mx-auto flex max-w-2xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-2xl space-y-8 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Tests and exams</h1>
          <p className="mt-2 text-slate-600">Enter the code your teacher gives you to open a test.</p>
        </div>

        <form onSubmit={start} className="rounded border-2 bg-white p-5" style={{ borderColor: GOLD }}>
          <label htmlFor="code" className="mb-1.5 block text-sm font-medium text-slate-800">Test code</label>
          <div className="flex flex-wrap gap-3">
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={10}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="K7M4Q2"
              className={`min-w-[10rem] flex-1 rounded border border-slate-300 bg-white px-4 py-3 font-mono text-xl tracking-widest text-slate-900 ${FOCUS}`}
            />
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className={`inline-flex items-center gap-2 rounded px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
              style={{ backgroundColor: GREEN }}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Start
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Your time starts as soon as you tap Start, so make sure you are ready.</p>
          {err && <p role="alert" className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
        </form>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900">Your class</h2>
          {rows.length === 0 ? (
            <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
              Nothing has been set for your class yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {rows.map((a) => {
                const at = attempts[a.id];
                const now = Date.now();
                const opens = new Date(a.opens_at).getTime();
                const closes = new Date(a.closes_at).getTime();
                const locked = waiting.includes(a.id);
                let chip = { t: 'Open now', c: 'bg-green-100 text-green-900' };
                if (at?.submitted_at) chip = { t: 'Submitted', c: 'bg-green-100 text-green-900' };
                else if (locked) chip = { t: 'Waiting for approval', c: 'bg-amber-100 text-amber-900' };
                else if (at && new Date(at.ends_at).getTime() > now) chip = { t: 'In progress', c: 'bg-blue-100 text-blue-900' };
                else if (at) chip = { t: 'Time up', c: 'bg-amber-100 text-amber-900' };
                else if (now < opens) chip = { t: 'Not open yet', c: 'bg-slate-100 text-slate-700' };
                else if (now >= closes) chip = { t: 'Closed', c: 'bg-red-100 text-red-800' };
                const resume = at && !at.submitted_at && new Date(at.ends_at).getTime() > now;
                const showResult = a.results_released && at?.submitted_at;
                return (
                  <li key={a.id} className="rounded border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg font-semibold text-slate-900">{a.title}</p>
                        <p className="text-sm text-slate-600">
                          {subjects[a.subject_id] || 'Subject'}, {KIND_LABEL[a.kind] || a.kind}
                        </p>
                      </div>
                      <span className={`rounded px-2.5 py-1 text-xs font-semibold ${chip.c}`}>{chip.t}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      {a.duration_minutes} minutes, {a.max_marks} marks. Opens {fmt(a.opens_at)}, closes {fmt(a.closes_at)}.
                    </p>
                    {showResult && at?.marked_at && at.score != null && (
                      <p className="mt-2 text-sm font-semibold text-green-800">Your score: {at.score} out of {a.max_marks}</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {resume && !locked && (
                        <Link href={`/dashboard/my-tests/take?id=${a.id}`} className={`rounded px-4 py-2 text-sm font-semibold text-white ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                          Continue
                        </Link>
                      )}
                      {showResult && (
                        <Link href={`/dashboard/my-tests/review?id=${a.id}`} className={`rounded border-2 px-4 py-2 text-sm font-semibold ${FOCUS}`} style={{ borderColor: GOLD, color: GREEN }}>
                          See my result
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
