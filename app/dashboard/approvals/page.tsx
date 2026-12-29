'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Question = { id: string; position: number; text: string; marks: number; options: unknown };
type Test = { id: string; title: string; class_name: string; kind: string; instructions: string; pdf_path: string; assessment_questions: Question[] };

export default function ApprovalsPage() {
  const [tests, setTests] = useState<Test[]>([]);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('Loading...');

  async function load() {
    const t = await supabase.from('assessments').select('*, assessment_questions(*)').order('created_at', { ascending: false });
    const a = await supabase.from('assessment_approvals').select('*');
    setTests((t.data || []) as Test[]);
    setStatus(Object.fromEntries((a.data || []).map((x) => [x.assessment_id, x.status])));
    setMessage(t.error?.message || a.error?.message || '');
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, value: string) {
    const { error } = await supabase.from('assessment_approvals').upsert({ assessment_id: id, status: value, comment: comments[id] || '' });
    if (error) return setMessage('Only the super admin can approve. ' + error.message);
    load();
  }

  async function openPaper(path: string) {
    const { data, error } = await supabase.storage.from('assessments').createSignedUrl(path, 300, { download: true });
    if (data) window.location.assign(data.signedUrl);
    else setMessage(error?.message || 'Could not open paper');
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Approve tests and exams</h1>
      <p>{message}</p>
      {tests.map((t) => (
        <div key={t.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <p className="font-semibold">{t.title}, {t.class_name} ({t.kind})</p>
          <p className="font-semibold capitalize">{status[t.id] || 'pending'}</p>
          <p>{t.instructions}</p>
          {t.pdf_path && (
            <button type="button" onClick={() => openPaper(t.pdf_path)} className="underline">Download paper</button>
          )}
          {[...(t.assessment_questions || [])].sort((a, b) => a.position - b.position).map((q, i) => (
            <div key={q.id}>
              <p>{i + 1}. {q.text} ({q.marks} marks)</p>
              {Array.isArray(q.options) && q.options.map((o, j) => (
                <p key={j} className="pl-4 text-slate-600">- {String(o?.text ?? o)}</p>
              ))}
            </div>
          ))}
          <input className="w-full rounded border border-slate-300 p-3" placeholder="Comment (optional)" value={comments[t.id] || ''} onChange={(e) => setComments({ ...comments, [t.id]: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => decide(t.id, 'approved')} className="rounded bg-green-900 p-2 text-white">Approve</button>
            <button type="button" onClick={() => decide(t.id, 'rejected')} className="rounded border border-red-300 p-2 text-red-700">Reject</button>
          </div>
        </div>
      ))}
    </main>
  );
}
