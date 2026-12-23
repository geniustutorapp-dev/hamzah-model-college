'use client';

import React, { useEffect, useState } from 'react';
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

interface Card {
  cls: string;
  classTeacher: boolean;
  subjects: string[];
  students: number;
}

export default function MyClassesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<Card[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || me.role !== 'teacher') return router.replace('/dashboard');

      const [ct, ta, subs] = await Promise.all([
        supabase.from('class_teachers').select('class_name').eq('teacher_id', uid),
        supabase.from('teaching_assignments').select('class_name, subject_id').eq('teacher_id', uid),
        supabase.from('school_subjects').select('id, name'),
      ]);
      const names: Record<string, string> = {};
      (subs.data || []).forEach((s: any) => {
        names[s.id] = s.name;
      });

      const map: Record<string, Card> = {};
      const ensure = (c: string) => (map[c] ||= { cls: c, classTeacher: false, subjects: [], students: 0 });
      (ct.data || []).forEach((r: any) => {
        ensure(r.class_name).classTeacher = true;
      });
      (ta.data || []).forEach((r: any) => {
        const n = names[r.subject_id];
        if (n) ensure(r.class_name).subjects.push(n);
        else ensure(r.class_name);
      });

      const list = Object.values(map).sort((a, b) => CLASSES.indexOf(a.cls) - CLASSES.indexOf(b.cls));
      await Promise.all(
        list.map(async (c) => {
          const { count } = await supabase
            .from('profiles')
            .select('id', { count: 'exact', head: true })
            .eq('role', 'student')
            .eq('is_active', true)
            .eq('class_name', c.cls);
          c.students = count || 0;
          c.subjects.sort();
        })
      );
      setCards(list);
      setLoading(false);
    })();
  }, [router]);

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

      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">My classes</h1>
          <p className="mt-2 text-slate-600">The classes and subjects the school has given you.</p>
        </div>

        {cards.length === 0 ? (
          <p className="rounded border border-amber-300 bg-amber-50 px-4 py-4 text-amber-900">
            No classes have been assigned to you yet. Please ask the school office.
          </p>
        ) : (
          <ul className="space-y-4">
            {cards.map((c) => (
              <li key={c.cls} className="rounded border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-serif text-xl font-semibold text-slate-900">{c.cls}</p>
                    <p className="text-sm text-slate-500">{c.students} student{c.students === 1 ? '' : 's'}</p>
                  </div>
                  {c.classTeacher && (
                    <span className="rounded bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-900">Class teacher</span>
                  )}
                </div>
                {c.subjects.length > 0 && (
                  <p className="mt-3 text-sm text-slate-700">
                    <span className="font-medium text-slate-900">You teach: </span>
                    {c.subjects.join(', ')}
                  </p>
                )}
                <Link
                  href="/dashboard/attendance"
                  className={`mt-4 inline-block rounded border-2 px-4 py-2 text-sm font-semibold hover:bg-stone-50 ${FOCUS}`}
                  style={{ borderColor: GOLD, color: GREEN }}
                >
                  Take attendance
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
