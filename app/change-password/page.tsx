'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SchoolMark } from '@/lib/SchoolLogo';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const GREEN = '#14532d';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace('/login');
    });
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (pw.length < 8) return setError('Use at least 8 characters.');
    if (pw !== pw2) return setError('The two passwords do not match.');
    setLoading(true);
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    if (err) {
      setError('Could not change the password. Try a different one.');
      setLoading(false);
      return;
    }
    if (uid) await supabase.from('profiles').update({ must_change_password: false }).eq('id', uid);
    router.replace('/dashboard');
  }

  const input = `w-full rounded border border-slate-300 bg-white px-3.5 py-3 text-slate-900 ${FOCUS}`;

  return (
    <div
      className={`${serif.variable} ${sans.variable} flex min-h-screen items-center justify-center bg-stone-50 px-5`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      <form onSubmit={submit} className="w-full max-w-sm space-y-5">
        <div>
          <div className="mb-4">
            <SchoolMark size={56} color={GREEN} />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Choose a new password</h1>
          <p className="mt-2 text-slate-600">
            You signed in with a temporary password. Set your own before you continue.
          </p>
        </div>
        <div>
          <label htmlFor="pw" className="mb-1.5 block text-sm font-medium text-slate-800">New password</label>
          <input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="pw2" className="mb-1.5 block text-sm font-medium text-slate-800">Repeat new password</label>
          <input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={input} />
        </div>
        {error && (
          <p role="alert" className="rounded border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{error}</p>
        )}
        <button
          type="submit"
          disabled={loading || !pw || !pw2}
          className={`flex w-full items-center justify-center gap-2 rounded px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
          style={{ backgroundColor: GREEN }}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Save password
        </button>
      </form>
    </div>
  );
}
