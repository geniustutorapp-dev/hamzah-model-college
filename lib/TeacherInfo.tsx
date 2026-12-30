
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Row = { kind: string; class_name: string; subject: string };
type Test = { id: string; title: string; class_name: string; kind: string };
type Approval = { assessment_id: string; status: string; comment: string };
type Note = { id: string; week: number; subject: string; class_name: string; status: string; comment: string };

const CARD = 'rounded-xl border border-slate-200 bg-white p-4 text-sm';
const HEAD = 'text-xs font-semibold uppercase tracking-wide text-slate-500';

const BADGE: Record<string, string> = {
  approved: 'bg-green-100 text-green-900',
  rejected: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-900',
};

function Item({
  title,
  sub,
  status,
  comment,
}: {
  title: string;
  sub: string;
  status: string;
  comment?: string;
}) {
  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500">{sub}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
            BADGE[status] || BADGE.pending
          }`}
        >
          {status}
        </span>
      </div>

      {comment && (
        <p className="mt-2 text-xs text-slate-600">
          Comment: {comment}
        </p>
      )}
    </div>
  );
}

export default function TeacherInfo() {
  const [me, setMe] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;

      if (!id) return;

      const p = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      setMe(p.data || {});

      supabase.rpc('my_teaching').then((r) =>
        setRows((r.data || []) as Row[])
      );

      supabase
        .from('assessments')
        .select('id, title, class_name, kind')
        .eq('teacher_id', id)
        .order('created_at', { ascending: false })
        .limit(10)
        .then((r) => setTests((r.data || []) as Test[]));

      supabase
        .from('assessment_approvals')
        .select('*')
        .then((r) => setApprovals((r.data || []) as Approval[]));

      supabase
        .from('lesson_notes')
        .select('*')
        .like('path', `${id}/%`)
        .order('created_at', { ascending: false })
        .limit(10)
        .then((r) => setNotes((r.data || []) as Note[]));
    }

    load();
  }, []);

  const classes = rows
    .filter((r) => r.kind === 'class')
    .map((r) => r.class_name)
    .sort();

  const subjects = rows.filter((r) => r.kind === 'subject');

  return (
    <div className="mt-4 space-y-3">
      <dl className={`${CARD} divide-y divide-slate-100 py-1`}>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-slate-500">Staff ID</dt>
          <dd className="font-semibold text-slate-900">
            {me.id_number || 'Not set'}
          </dd>
        </div>

        <div className="flex justify-between gap-4 py-3">
          <dt className="text-slate-500">Email</dt>
          <dd className="break-all text-right font-medium text-slate-900">
            {me.email || 'Not set'}
          </dd>
        </div>
      </dl>

      <section className={CARD}>
        <h3 className={HEAD}>Class teacher of</h3>

        <div className="mt-3 flex flex-wrap gap-2">
          {classes.length === 0 && (
            <p className="text-slate-500">None</p>
          )}

          {classes.map((c) => (
            <Link
              key={c}
              href="/dashboard/my-classes"
              className="rounded-full border border-green-200 bg-green-50 px-3 py-2 text-xs font-semibold text-green-900"
            >
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h3 className={HEAD}>Subjects you teach</h3>

        {subjects.length === 0 && (
          <p className="mt-3 text-slate-500">None assigned yet</p>
        )}

        <div className="divide-y divide-slate-100">
          {subjects.map((s, i) => (
            <div
              key={i}
              className="flex justify-between gap-4 py-3"
            >
              <span className="font-semibold text-slate-900">
                {s.subject}
              </span>
              <span className="text-slate-500">
                {s.class_name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {tests.length > 0 && (
        <section className={CARD}>
          <h3 className={HEAD}>Test and exam approval</h3>

          <div className="divide-y divide-slate-100">
            {tests.map((t) => {
              const a = approvals.find(
                (x) => x.assessment_id === t.id
              );

              return (
                <div key={t.id} className="py-3">
                  <p className="font-semibold text-slate-900">
                    {t.title}, {t.class_name}:{' '}
                    <span className="font-semibold capitalize">
                      {t.kind.toLowerCase() === 'assignment'
                        ? 'No approval needed'
                        : a?.status || 'Waiting for approval'}
                    </span>
                  </p>

                  {a?.comment && (
                    <p className="mt-2 text-xs text-slate-600">
                      Comment: {a.comment}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {notes.length > 0 && (
        <section className={CARD}>
          <h3 className={HEAD}>Lesson note approval</h3>

          <div className="divide-y divide-slate-100">
            {notes.map((n) => (
              <Item
                key={n.id}
                title={`Week ${n.week}: ${n.subject}`}
                sub={n.class_name}
                status={n.status || 'pending'}
                comment={n.comment}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
