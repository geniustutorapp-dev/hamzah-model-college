'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Attempt = { id: string; student_id: string; score: number | null; submitted_at: string | null; marked_at: string | null };
type Test = { id: string; title: string; class_name: string; kind: string; max_marks: number; results_released: boolean; assessment_attempts: Attempt[] };

export default function ResultApprovalsPage() {
  const [tests, setTests] = useState<Test[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('Loading...');

  async function load() {
    const t = await supabase.from('assessments').select('*, assessment_attempts(*)').order('created_at', { ascending: false });
    const a = await supabase.from('result_approvals').select('*');
    const p = await supabase.from('profiles').select('id, full_name').eq('role', 'student');
    setTests(((t.data || []) as Test[]).filter((x) => x.kind.toLowerCase() !== 'assignment' && x.assessment_attempts.length > 0));
    setStatus(Object.fromEntries((a.data || []).map((x) => [x.assessment_id, x.status])));
    setNames(Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name])));
    setMessage(t.error?.message || a.error?.message || '');
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, value: string) {
    const { error } = await supabase.from('result_approvals').upsert({ assessment_id: id, status: value, comment: comments[id] || '' });
    if (error) return setMessage('Only the super admin can approve. ' + error.message);
    load();
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Approve results</h1>
      <p>{message}</p>
      {tests.map((t) => {
        const unmarked = t.assessment_attempts.filter((x) => !x.marked_at).length;
        return (
          <div key={t.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-semibold">{t.title}, {t.class_name} ({t.kind})</p>
            <p className="font-semibold capitalize">{status[t.id] || 'pending'}{t.results_released ? ', released' : ''}</p>
            {t.assessment_attempts.map((x) => (
              <p key={x.id} className="flex justify-between gap-3 border-b border-slate-100 py-1">
                <span>{names[x.student_id] || 'Student'}</span>
                <span>{x.marked_at && x.score != null ? `${x.score}/${t.max_marks}` : 'Not marked'}</span>
              </p>
            ))}
            {unmarked > 0 && <p className="text-amber-700">{unmarked} not marked yet.</p>}
            <input className="w-full rounded border border-slate-300 p-3" placeholder="Comment (optional)" value={comments[t.id] || ''} onChange={(e) => setComments({ ...comments, [t.id]: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={unmarked > 0} onClick={() => decide(t.id, 'approved')} className="rounded bg-green-900 p-2 text-white disabled:opacity-50">Approve</button>
              <button type="button" onClick={() => decide(t.id, 'rejected')} className="rounded border border-red-300 p-2 text-red-700">Reject</button>
            </div>
          </div>
        );
      })}
    </main>
  );
}
