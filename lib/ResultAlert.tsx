'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchResults, Result } from '@/lib/results';

export default function ResultAlert() {
  const [items, setItems] = useState<Result[]>([]);
  const [key, setKey] = useState('');
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => {
    fetchResults().then(({ uid, results }) => {
      const k = `hmc_seen_results_${uid}`;
      let old: string[] = [];
      try {
        old = JSON.parse(localStorage.getItem(k) || '[]');
      } catch {
        old = [];
      }
      setKey(k);
      setSeen(old);
      setItems(results.filter((r) => !old.includes(`${r.id}:${r.score}`)));
    });
  }, []);

  function close() {
    try {
      localStorage.setItem(key, JSON.stringify([...seen, ...items.map((r) => `${r.id}:${r.score}`)]));
    } catch {
      // storage unavailable
    }
    setItems([]);
  }

  if (items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-5">
      <div role="dialog" aria-modal="true" className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 text-slate-900">
        <h2 className="text-lg font-semibold">New results</h2>
        {items.map((r) => (
          <div key={r.id} className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
            <div>
              <p className="font-semibold">{r.title}</p>
              <p className="text-slate-500">{r.subject}</p>
            </div>
            <p className="shrink-0 font-semibold text-green-900">{r.score}/{r.max} ({r.grade})</p>
          </div>
        ))}
        <Link href="/dashboard/my-results" onClick={close} className="mt-4 block rounded bg-green-900 p-3 text-center font-semibold text-white">
          View my results
        </Link>
        <button type="button" onClick={close} className="mt-2 w-full p-3 text-sm text-slate-600">Close</button>
      </div>
    </div>
  );
}
