'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { toAuthEmail } from '@/lib/loginId';
import { SchoolMark } from '@/lib/SchoolLogo';
import { clearLocalSession } from '@/lib/signOut';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const DARK = '#0c3b21';
const LINK = '#a16207';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

function friendlyError(message: string) {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Login ID or password is incorrect. Check both and try again.';
  if (m.includes('email not confirmed')) return 'This account is not confirmed yet. Contact the school office.';
  if (m.includes('fetch') || m.includes('network')) return 'Could not reach the server. Check your internet connection.';
  return 'Sign-in failed. Try again, or contact the school office.';
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [year, setYear] = useState(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
    router.prefetch('/dashboard');
  }, [router]);

  // Already signed in? Go straight to the dashboard. But right after signing out, show the empty form.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('out')) {
      clearLocalSession();
      window.history.replaceState(null, '', '/login');
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/dashboard');
    });
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!window.confirm(`Sign in as ${identifier.trim()}?`)) return;
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: toAuthEmail(identifier),
        password,
      });
      if (err) {
        setError(friendlyError(err.message));
        setLoading(false);
        return;
      }
      // The dashboard sends people with a temporary password to choose a new one.
      router.replace('/dashboard');
    } catch {
      setError('Could not reach the server. Check your internet connection.');
      setLoading(false);
    }
  }

  const field = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${FOCUS}`;

  return (
    <div
      className={`${serif.variable} ${sans.variable} flex min-h-screen flex-col items-center justify-center px-4 py-10`}
      style={{ backgroundColor: DARK, fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>

      <main className="w-full max-w-md bg-white p-6 shadow-xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <SchoolMark size={72} color={GREEN} />
          <p className="font-serif mt-3 text-2xl font-bold" style={{ color: GREEN }}>
            Hamzah Model College
          </p>
          <p className="text-sm text-slate-500">School Portal</p>
        </div>

        <h1 className="mt-6 text-center text-base font-semibold text-slate-800">Sign in to your account</h1>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-slate-800">
              Portal ID or email <span className="text-red-600">*</span>
            </label>
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="Enter your Portal ID or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={field}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-800">
              Password <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${field} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className={`absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800 ${FOCUS}`}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <p className="text-right text-sm">
            <span className="text-slate-500">Forgot password? </span>
            <span className="font-medium" style={{ color: LINK }}>
              Contact the school office
            </span>
          </p>

          {error && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !identifier || !password}
            className={`flex w-full items-center justify-center gap-2 rounded px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
            style={{ backgroundColor: GREEN }}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Signing in' : 'Sign in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Don’t have an account yet?{' '}
          <span className="font-medium" style={{ color: LINK }}>
            Contact the school office
          </span>
        </p>
      </main>

      <Link
        href="/"
        className={`mt-6 inline-flex items-center gap-2 text-sm text-white/90 hover:text-white ${FOCUS}`}
      >
        <ArrowLeft className="h-4 w-4" /> Back to school website
      </Link>

      <p className="mt-8 text-xs text-white/60">© {year} Hamzah Model College</p>
    </div>
  );
}
