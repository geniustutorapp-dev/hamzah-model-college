'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const BOX = 'w-full rounded border border-slate-300 bg-white p-3';
type Teacher = { id: string; full_name: string; login_id: string; is_active: boolean };

export default function HandoverPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [disable, setDisable] = useState(true);
  const [message, setMessage] = useState('');

  async function load() {
    const { data, error } = await supabase.from('profiles').select('id, full_name, login_id, is_active').eq('role', 'teacher').order('full_name');
    setTeachers((data || []) as Teacher[]);
    if (error) setMessage(error.message);
  }

  useEffect(() => {
    load();
  }, []);

  const name = (id: string) => teachers.find((t) => t.id === id)?.full_name || '';

  async function move() {
    if (!window.confirm(`Move everything from ${name(from)} to ${name(to)}?${disable ? ' The old account will be switched off.' : ''}`)) return;
    setMessage('Working...');
    const { data, error } = await supabase.rpc('handover_teacher', { p_from: from, p_to: to, p_disable: disable });
    setMessage(error ? error.message : data);
    if (!error) {
      setFrom('');
      setTo('');
      load();
    }
  }

  const option = (t: Teacher) => (
    <option key={t.id} value={t.id}>{t.full_name} ({t.login_id}){t.is_active === false ? ' - off' : ''}</option>
  );

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Teacher handover</h1>
      <label className="block">
        Old teacher
        <select className={BOX} value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="">Choose</option>
          {teachers.map(option)}
        </select>
      </label>
      <label className="block">
        New teacher
        <select className={BOX} value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Choose</option>
          {teachers.filter((t) => t.id !== from && t.is_active !== false).map(option)}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={disable} onChange={(e) => setDisable(e.target.checked)} />
        Switch off the old account
      </label>
      <button type="button" disabled={!from || !to} onClick={move} className="w-full rounded bg-green-900 p-3 font-semibold text-white disabled:opacity-50">
        Hand over
      </button>
      {message && <p className="rounded bg-amber-50 p-3">{message}</p>}
    </main>
  );
}
