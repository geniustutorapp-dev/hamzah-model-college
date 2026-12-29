'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const BOX = 'w-full rounded border border-slate-300 bg-white p-3 text-slate-900';

export default function TermFeesPage() {
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [session, setSession] = useState('');
  const [term, setTerm] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  const [fees, setFees] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return setReady(true);
      const me = await supabase.from('profiles').select('role').eq('id', id).maybeSingle();
      if (me.data?.role !== 'super_admin') return setReady(true);
      const [t, f, s] = await Promise.all([
        supabase.from('term_info').select('*').maybeSingle(),
        supabase.from('class_fees').select('*'),
        supabase.from('profiles').select('class_name').eq('role', 'student'),
      ]);
      setSession(t.data?.session || '');
      setTerm(t.data?.term || '');
      const names = [...(f.data || []), ...(s.data || [])].map((r) => r.class_name).filter(Boolean);
      setClasses(Array.from(new Set<string>(names)).sort());
      setFees(Object.fromEntries((f.data || []).map((r) => [r.class_name, String(r.amount)])));
      setAllowed(true);
      setReady(true);
    }
    load();
  }, []);

  async function save() {
    setMessage('Saving...');
    const t = await supabase.from('term_info').upsert({ id: 1, session, term });
    const rows = classes
      .filter((c) => fees[c])
      .map((c) => ({ class_name: c, amount: Number(fees[c]) }));
    const f = rows.length ? await supabase.from('class_fees').upsert(rows) : null;
    setMessage(t.error?.message || f?.error?.message || 'Saved');
  }

  if (!ready) return <Loader2 className="m-8 h-6 w-6 animate-spin" />;
  if (!allowed) return <p className="p-6">Only the super admin can open this page.</p>;

  return (
    <main className="mx-auto max-w-md space-y-4 p-5">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">Term and fees</h1>
      <input className={BOX} placeholder="Session, e.g. 2026/2027" value={session} onChange={(e) => setSession(e.target.value)} />
      <select className={BOX} value={term} onChange={(e) => setTerm(e.target.value)}>
        <option value="">Choose term</option>
        <option>First Term</option>
        <option>Second Term</option>
        <option>Third Term</option>
      </select>
      <h2 className="font-semibold text-slate-900">Fees for this term (₦)</h2>
      {classes.map((c) => (
        <label key={c} className="block text-sm">
          {c}
          <input className={BOX} type="number" inputMode="numeric" value={fees[c] || ''} onChange={(e) => setFees({ ...fees, [c]: e.target.value })} />
        </label>
      ))}
      <button type="button" onClick={save} className="w-full rounded p-3 font-semibold text-white" style={{ backgroundColor: '#14532d' }}>
        Save
      </button>
      <p className="text-center text-sm">{message}</p>
    </main>
  );
}
