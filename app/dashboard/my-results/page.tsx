'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { fetchResults } from '@/lib/results';

const KIND: Record<string, string> = { assignment: 'Assignment', test: 'Test', exam: 'Examination' };

export default function MyResultsPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchResults>> | null>(null);

  useEffect(() => {
    fetchResults().then(setData);
  }, []);

  if (!data) return <p className="p-6">Loading...</p>;

  const { results } = data;
  const average = results.length ? Math.round(results.reduce((s, r) => s + r.percent, 0) / results.length) : null;
  const subjects = Array.from(new Set(results.map((r) => r.subject))).sort();

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2 print:hidden">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <header className="rounded-2xl p-5 text-center text-white" style={{ backgroundColor: '#0c3b21', printColorAdjust: 'exact' }}>
        <p className="text-lg font-semibold">Hamzah Model College</p>
        <p className="text-xs" style={{ color: '#c9a227' }}>Success Here and Hereafter</p>
        <p className="mt-3 font-semibold">{data.name}</p>
        <p className="text-xs">{data.portalId} · {data.className}</p>
      </header>
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-2xl font-semibold">{average === null ? '-' : `${average}%`}</p>
          <p className="text-slate-500">Average</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-2xl font-semibold">{results.length}</p>
          <p className="text-slate-500">Results released</p>
        </div>
      </div>
      {data.waiting > 0 && <p className="rounded bg-amber-50 p-3">{data.waiting} submitted, waiting for results.</p>}
      {results.length === 0 && <p>No results released yet.</p>}
      {subjects.map((s) => (
        <section key={s} className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="border-b-2 pb-2 font-semibold uppercase" style={{ borderColor: '#c9a227' }}>{s}</h2>
          {results.filter((r) => r.subject === s).map((r) => (
            <div key={r.id} className="border-b border-slate-100 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-xs text-slate-500">{KIND[r.kind] || r.kind}</p>
                </div>
                <p className="shrink-0 text-right font-semibold">
                  {r.score}/{r.max}
                  <span className="ml-2 rounded-full bg-green-100 px-2 py-1 text-xs text-green-900">{r.grade} · {r.percent}%</span>
                </p>
              </div>
              {r.comment && <p className="mt-1 text-xs">Teacher: {r.comment}</p>}
              {r.mode === 'cbt' && (
                <Link href={`/dashboard/my-tests/review?id=${r.id}`} className="text-xs underline print:hidden">See corrections</Link>
              )}
            </div>
          ))}
        </section>
      ))}
      <button type="button" onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded border border-slate-300 p-3 print:hidden">
        <Printer className="h-4 w-4" /> Print or save as PDF
      </button>
    </main>
  );
}
