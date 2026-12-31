'use client';

import React, { useEffect, useState } from 'react';

export default function WelcomePopup({ id, name }: { id: string; name: string | null }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('hmc_welcomed') !== id) {
        sessionStorage.setItem('hmc_welcomed', id);
        setShow(true);
      }
    } catch {
      // storage unavailable
    }
  }, [id]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5">
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-6 text-center">
        <h2 className="text-lg font-semibold text-slate-900">You are signed in</h2>
        <p className="mt-2 text-sm text-slate-600">Welcome{name ? `, ${name}` : ''}.</p>
        <button type="button" onClick={() => setShow(false)} className="mt-4 w-full rounded bg-green-900 p-3 font-semibold text-white">
          Continue
        </button>
      </div>
    </div>
  );
}
