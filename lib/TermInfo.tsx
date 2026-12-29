'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import TeacherInfo from '@/lib/TeacherInfo';

type Child = { full_name: string; class_name: string };
type Fee = { class_name: string; amount: number };

export default function TermInfo({ role }: { role: string }) {
  const [term, setTerm] = useState('Term not set');
  const [children, setChildren] = useState<Child[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);

  useEffect(() => {
    supabase.from('term_info').select('*').maybeSingle().then(({ data }) => {
      if (data) setTerm([data.session, data.term].filter(Boolean).join(', ') || 'Term not set');
    });
    if (role !== 'parent') return;
    supabase.rpc('my_children').then(({ data }) => setChildren((data || []) as Child[]));
    supabase.from('class_fees').select('*').then(({ data }) => setFees((data || []) as Fee[]));
  }, [role]);

  return (
    <>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-slate-900">{term}</span>
          {role === 'student' && (
            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-900">Active</span>
          )}
        </div>
        {role === 'parent' &&
          children.map((c, i) => {
            const fee = fees.find((f) => f.class_name === c.class_name);
            return (
              <p key={i} className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3">
                <span>{c.full_name} ({c.class_name})</span>
                <span className="font-semibold text-slate-900">
                  {fee ? `₦${Number(fee.amount).toLocaleString('en-NG')}` : 'Fee not set'}
                </span>
              </p>
            );
          })}
        {role === 'super_admin' && (
          <>
            <Link href="/dashboard/website/fees" className="mt-3 block font-semibold text-green-900 underline">
              Edit term and fees
            </Link>
            <Link href="/dashboard/approvals" className="mt-3 block font-semibold text-green-900 underline">
              Approve tests and exams
            </Link>
          </>
        )}
      </div>
      {role === 'teacher' && <TeacherInfo />}
    </>
  );
}
