'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Row = { kind: string; class_name: string; subject: string };
type Test = { id: string; title: string; class_name: string };
type Approval = { assessment_id: string; status: string; comment: string };

export default function TeacherInfo() {
  const [me, setMe] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return;
      const p = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      setMe(p.data || {});
      supabase.rpc('my_teaching').then((r) => setRows((r.data || []) as Row[]));
      supabase.from('assessments').select('id, title, class_name').eq('teacher_id', id)
        .order('created_at', { ascending: false }).limit(10)
        .then((r) => setTests((r.data || []) as Test[]));
      supabase.from('assessment_approvals').select('*').then((r) => setApprovals((r.data || []) as Approval[]));
      if (p.data?.photo_path) {
        const s = await supabase.storage.from('passports').createSignedUrl(p.data.photo_path, 3600);
        setPhoto(s.data?.signedUrl || '');
      }
    }
    load();
  }, []);

  const classOf = rows.filter((r) => r.kind === 'class').map((r) => r.class_name).join(', ');
  const subjects = rows.filter((r) => r.kind === 'subject');

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="Your passport" className="h-20 w-20 rounded-xl object-cover" />}
        <div>
          <p className="font-semibold text-slate-900">{me.full_name}</p>
          <p>{me.id_number}</p>
          <p className="break-all">{me.email}</p>
        </div>
      </div>
      <p><b>Class teacher of:</b> {classOf || 'None'}</p>
      <div>
        <b>Subjects you teach</b>
        {subjects.length === 0 && <p>None assigned yet</p>}
        {subjects.map((s, i) => (
          <p key={i}>{s.subject}, {s.class_name}</p>
        ))}
      </div>
      {tests.length > 0 && (
        <div>
          <b>Test and exam approval</b>
          {tests.map((t) => {
            const a = approvals.find((x) => x.assessment_id === t.id);
            return (
              <p key={t.id} className="mt-1">
                {t.title}, {t.class_name}: <span className="font-semibold capitalize">{a?.status || 'pending'}</span>
                {a?.comment && ` (${a.comment})`}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
