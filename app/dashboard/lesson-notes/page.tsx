'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Upload, Download } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const BOX = 'w-full rounded border border-slate-300 bg-white p-3 text-slate-900';
type Note = { id: string; teacher_name: string; subject: string; class_name: string; week: number; session: string; term: string; path: string; status: string; comment: string };

export default function LessonNotesPage() {
  const [role, setRole] = useState('');
  const [name, setName] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [subject, setSubject] = useState('');
  const [className, setClassName] = useState('');
  const [week, setWeek] = useState('1');
  const [file, setFile] = useState<File | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  async function load() {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return window.location.replace('/login');
    const me = await supabase.from('profiles').select('role, full_name').eq('id', id).maybeSingle();
    setRole(me.data?.role || 'none');
    setName(me.data?.full_name || '');
    const list = await supabase.from('lesson_notes').select('*').order('created_at', { ascending: false });
    setNotes((list.data || []) as Note[]);
    if (list.error) setMessage(list.error.message);
  }

  useEffect(() => {
    load();
  }, []);

  async function upload() {
    const ext = file?.name.split('.').pop()?.toLowerCase();
    if (!file || !subject || !className) return setMessage('Fill all boxes and choose a file.');
    if (ext !== 'pdf' && ext !== 'docx') return setMessage('Only PDF or .docx files.');
    setMessage('Uploading...');
    const { data } = await supabase.auth.getSession();
    const path = `${data.session?.user.id}/${Date.now()}.${ext}`;
    const sent = await supabase.storage.from('lesson-notes').upload(path, file);
    if (sent.error) return setMessage(sent.error.message);
    const t = await supabase.from('term_info').select('*').maybeSingle();
    const { error } = await supabase.from('lesson_notes').insert({
      teacher_name: name, subject, class_name: className, week: Number(week),
      session: t.data?.session, term: t.data?.term, path,
    });
    setMessage(error ? error.message : 'Sent for approval');
    load();
  }

  async function review(note: Note, status: 'approved' | 'rejected') {
    const action = status === 'approved' ? 'Approve' : 'Reject';
    if (!window.confirm(`${action} Week ${note.week}: ${note.subject}, ${note.class_name}?`)) return;
    const { error } = await supabase.from('lesson_notes').update({ status, comment: comments[note.id] || '' }).eq('id', note.id);
    setMessage(error ? error.message : 'Saved');
    load();
  }

  async function open(path: string) {
    const { data, error } = await supabase.storage.from('lesson-notes').createSignedUrl(path, 300, { download: true });
    if (data) window.location.assign(data.signedUrl);
    else setMessage(error?.message || 'Could not open file');
  }

  if (!role) return <p className="p-6">Loading...</p>;
  if (role !== 'teacher' && role !== 'super_admin') return <p className="p-6">You cannot open this page.</p>;

  return (
    <main className="mx-auto max-w-md space-y-4 p-5">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">Lesson notes</h1>
      {role === 'teacher' && (
        <div className="space-y-3">
          <input className={BOX} placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <input className={BOX} placeholder="Class, e.g. JSS 1" value={className} onChange={(e) => setClassName(e.target.value)} />
          <select className={BOX} value={week} onChange={(e) => setWeek(e.target.value)}>
            {Array.from({ length: 14 }, (_, i) => (
              <option key={i} value={i + 1}>Week {i + 1}</option>
            ))}
          </select>
          <input className={BOX} type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button type="button" onClick={upload} className="flex w-full items-center justify-center gap-2 rounded bg-green-900 p-3 font-semibold text-white">
            <Upload className="h-4 w-4" /> Send
          </button>
        </div>
      )}
      <p className="text-center text-sm">{message}</p>
      {notes.map((n) => (
        <div key={n.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900">
          <p className="font-semibold">Week {n.week}: {n.subject}, {n.class_name}</p>
          <p className="text-slate-500">{[n.teacher_name, n.session, n.term].filter(Boolean).join(' · ')}</p>
          <p className="font-semibold capitalize">{n.status}</p>
          {n.comment && <p>Comment: {n.comment}</p>}
          <button type="button" onClick={() => open(n.path)} className="inline-flex items-center gap-2 underline">
            <Download className="h-4 w-4" /> Download
          </button>
          {role === 'super_admin' && (
            <>
              <input className={BOX} placeholder="Comment (optional)" value={comments[n.id] || ''} onChange={(e) => setComments({ ...comments, [n.id]: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => review(n, 'approved')} className="rounded bg-green-900 p-2 text-white">Approve</button>
                <button type="button" onClick={() => review(n, 'rejected')} className="rounded border border-red-300 p-2 text-red-700">Reject</button>
              </div>
            </>
          )}
        </div>
      ))}
    </main>
  );
}
