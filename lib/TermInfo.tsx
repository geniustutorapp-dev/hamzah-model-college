'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import TeacherInfo from '@/lib/TeacherInfo';
import TestAlert from '@/lib/TestAlert';
import ResultAlert from '@/lib/ResultAlert';

type Child = { full_name: string; class_name: string; amount: number | null };

export default function TermInfo({ role }: { role: string }) {
  const [info, setInfo] = useState({ session: '', term: '' });
  const [children, setChildren] = useState<Child[]>([]);

  useEffect(() => {
    supabase.from('term_info').select('*').maybeSingle().then(({ data }) => {
      if (data) setInfo({ session: data.session || '', term: data.term || '' });
    });
    if (role !== 'parent') return;
    supabase.rpc('my_children').then(({ data }) => setChildren((data || []) as Child[]));
  }, [role]);

  return (
    <>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="grid grid-cols-2 divide-x divide-slate-200">
          <div className="pr-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Session</p>
            <p className="mt-1 font-semibold text-slate-900">{info.session || 'Not set'}</p>
          </div>
          <div className="pl-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Term</p>
            <p className="mt-1 font-semibold text-slate-900">{info.term || 'Not set'}</p>
          </div>
        </div>
        {role === 'student' && (
          <p className="mt-3 border-t border-slate-100 pt-3">
            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-900">Active</span>
          </p>
        )}
        {role === 'parent' &&
          children.map((c, i) => (
            <p key={i} className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3">
              <span>{c.full_name} ({c.class_name})</span>
              <span className="font-semibold text-slate-900">
                {c.amount == null ? 'Fee not set' : `₦${Number(c.amount).toLocaleString('en-NG')}`}
              </span>
            </p>
          ))}
      </div>
      {role === 'student' && <TestAlert />}
      {role === 'student' && <ResultAlert />}
      {role === 'teacher' && <TeacherInfo />}
    </>
  );
}
