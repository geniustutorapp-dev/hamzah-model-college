'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Item = {
  id: string;
  title: string;
  kind: string;
  opens_at: string | null;
  closes_at: string | null;
  ready: boolean;
};

function when(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TestAlert() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    supabase.rpc('my_pending_assessments').then(({ data }) =>
      setItems((data || []) as Item[])
    );
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 text-slate-900"
      >
        <h2 className="text-lg font-semibold">
          You have work to do
        </h2>

        {items.map((item) => (
          <div
            key={item.id}
            className="mt-3 rounded-lg border border-slate-200 p-3 text-sm"
          >
            <p className="text-xs font-semibold uppercase text-green-900">
              {item.kind}
            </p>

            <p className="font-semibold">{item.title}</p>

            {!item.ready && (
              <p className="font-semibold text-amber-700">
                Waiting for approval
              </p>
            )}

            {item.opens_at && (
              <p>Opens: {when(item.opens_at)}</p>
            )}

            {item.closes_at && (
              <p>Closes: {when(item.closes_at)}</p>
            )}
          </div>
        ))}

        <Link
          href="/dashboard/my-tests"
          className="mt-4 block rounded bg-green-900 p-3 text-center font-semibold text-white"
        >
          Go to tests and exams
        </Link>

        <button
          type="button"
          onClick={() => setItems([])}
          className="mt-2 w-full p-3 text-sm text-slate-600"
        >
          Later
        </button>
      </div>
    </div>
  );
}
