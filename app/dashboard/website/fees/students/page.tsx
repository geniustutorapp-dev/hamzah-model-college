'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const BOX = 'w-full rounded border border-slate-300 bg-white p-3 text-slate-900';
type Student = { id: string; full_name: string | null; class_name: string | null; admission_number: string | null };

export default function StudentFeesPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [fees, setFees] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('Loading...');

  useEffect(() => {
    async function load() {
      const s = await supabase.from('profiles').select('id, full_name, class_name, admission_number').eq('role', 'student').order('full_name');
      const f = await supabase.from('student_fees').select('*');
      setStudents((s.data || []) as Student[]);
      setFees(Object.fromEntries((f.data || []).map((r) => [r.student_id, String(r.amount)])));
      setMessage(s.error?.message || f.error?.message || '');
    }
    load();
  }, []);

  async function save(id: string) {
    setMessage('Saving...');
    const { error } = fees[id]
      ? await supabase.from('student_fees').upsert({ student_id: id, amount: Number(fees[id]) })
      : await supabase.from('student_fees').delete().eq('student_id', id);
    setMessage(error ? error.message : 'Saved');
  }

  const q = search.trim().toLowerCase();
  const found = q
    ? students.filter((s) => `${s.full_name} ${s.class_name} ${s.admission_number}`.toLowerCase().includes(q)).slice(0, 20)
    : [];

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Student fees</h1>
      <input className={BOX} placeholder="Search name, class or Portal ID" value={search} onChange={(e) => setSearch(e.target.value)} />
      <p>{message}</p>
      {found.map((s) => (
        <div key={s.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <p className="font-semibold">{s.full_name}</p>
          <p className="text-slate-500">{s.class_name} · {s.admission_number}</p>
          <input className={BOX} type="number" inputMode="numeric" placeholder="Amount (₦), empty = class fee" value={fees[s.id] || ''} onChange={(e) => setFees({ ...fees, [s.id]: e.target.value })} />
          <button type="button" onClick={() => save(s.id)} className="w-full rounded bg-green-900 p-3 font-semibold text-white">Save</button>
        </div>
      ))}
    </main>
  );
}
