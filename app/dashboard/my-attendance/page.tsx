'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

type Status = 'present' | 'late' | 'absent' | 'holiday';
interface Child {
  id: string;
  full_name: string | null;
  class_name: string | null;
}
interface Rec {
  student_id: string;
  date: string;
  status: Status;
  name?: string;
}

const CHIP: Record<Status, string> = {
  present: 'bg-green-100 text-green-900',
  late: 'bg-amber-100 text-amber-900',
  absent: 'bg-red-100 text-red-800',
  holiday: 'bg-blue-100 text-blue-900',
};
const WORD: Record<Status, string> = { present: 'Present', late: 'Present, late', absent: 'Absent', holiday: 'Holiday' };

const formatDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function MyAttendancePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState<Child[]>([]);
  const [active, setActive] = useState('');
  const [recs, setRecs] = useState<Rec[]>([]);
  const [isParent, setIsParent] = useState(false);
  const [title, setTitle] = useState('This term');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase
        .from('profiles')
        .select('id, full_name, class_name, role')
        .eq('id', uid)
        .maybeSingle();
      if (!me || !['student', 'parent'].includes(me.role)) return router.replace('/dashboard');

      let kids: Child[] = [];
      if (me.role === 'student') {
        kids = [{ id: me.id, full_name: me.full_name, class_name: me.class_name }];
      } else {
        setIsParent(true);
        const { data: links } = await supabase.from('parent_students').select('student_id');
        const ids = (links || []).map((l: any) => l.student_id as string);
        if (ids.length) {
          const { data: ch } = await supabase
            .from('profiles')
            .select('id, full_name, class_name')
            .in('id', ids)
            .order('full_name');
          kids = (ch as Child[]) || [];
        }
      }
      setChildren(kids);
      setActive(kids[0]?.id || '');

      if (kids.length) {
        const { data: t } = await supabase.from('term_info').select('*').maybeSingle();
        const since: string = t?.week1 || new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
        setTitle([t?.term, t?.session].filter(Boolean).join(', ') || 'This term');
        const [at, hol] = await Promise.all([
          supabase
            .from('attendance')
            .select('student_id, date, status')
            .in('student_id', kids.map((k) => k.id))
            .gte('date', since)
            .order('date', { ascending: false })
            .limit(3000),
          supabase.rpc('my_holidays'),
        ]);
        const off: Rec[] = ((hol.data || []) as { student_id: string; date: string; name: string }[])
          .filter((h) => h.date >= since)
          .map((h) => ({ ...h, status: 'holiday' }));
        const closed = new Set(off.map((h) => `${h.student_id}-${h.date}`));
        const marked = ((at.data || []) as Rec[]).filter((r) => !closed.has(`${r.student_id}-${r.date}`));
        setRecs([...marked, ...off].sort((a, b) => b.date.localeCompare(a.date)));
      }
      setLoading(false);
    })();
  }, [router]);

  const mine = useMemo(() => recs.filter((r) => r.student_id === active), [recs, active]);
  // A late arrival still counts as present; holidays are not counted
  const present = mine.filter((r) => r.status === 'present' || r.status === 'late').length;
  const late = mine.filter((r) => r.status === 'late').length;
  const absent = mine.filter((r) => r.status === 'absent').length;
  const rate = present + absent ? Math.round((present / (present + absent)) * 100) : null;
  const child = children.find((c) => c.id === active);

  if (loading) {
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

      <main className="mx-auto max-w-3xl space-y-8 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Attendance</h1>
          <p className="mt-2 text-slate-600">
            {title}. Only days the school recorded appear here. Late arrivals count as present.
          </p>
        </div>

        {children.length === 0 && (
          <p className="rounded border border-amber-300 bg-amber-50 px-4 py-4 text-amber-900">
            {isParent
              ? 'No children are linked to your account yet. Contact the school office.'
              : 'Your record could not be found. Contact the school office.'}
          </p>
        )}

        {children.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a child">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={active === c.id}
                onClick={() => setActive(c.id)}
                className={`rounded border px-4 py-2 text-sm font-medium ${
                  active === c.id ? 'border-green-800 bg-green-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'
                } ${FOCUS}`}
              >
                {c.full_name}
              </button>
            ))}
          </div>
        )}

        {child && (
          <>
            <div>
              <p className="font-serif text-xl font-semibold text-slate-900">{child.full_name}</p>
              {child.class_name && <p className="text-sm text-slate-500">{child.class_name}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Present', present],
                ['Late arrivals', late],
                ['Absent', absent],
                ['Attendance', rate === null ? 'None yet' : `${rate}%`],
              ].map(([label, value]) => (
                <div key={label as string} className="rounded border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">{value}</p>
                </div>
              ))}
            </div>

            <section>
              <h2 className="font-serif text-xl font-semibold text-slate-900">Days this term</h2>
              {mine.length === 0 ? (
                <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-6 text-center text-slate-500">
                  No attendance has been recorded this term yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded border border-slate-200 bg-white">
                  {mine.map((r) => (
                    <li key={`${r.student_id}-${r.date}`} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-slate-800">{formatDay(r.date)}</span>
                      <span className={`rounded px-2.5 py-1 text-xs font-semibold ${CHIP[r.status]}`}>{r.name || WORD[r.status]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
