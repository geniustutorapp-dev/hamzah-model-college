'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { Eye, EyeOff, GraduationCap, Loader2, Lock, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { toAuthEmail } from '@/lib/loginId';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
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
  }, []);

  // Already signed in? Go straight to the dashboard.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/dashboard');
    });
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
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
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      let mustChange = false;
      if (uid) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('must_change_password')
          .eq('id', uid)
          .maybeSingle();
        mustChange = !!prof?.must_change_password;
      }
      router.replace(mustChange ? '/change-password' : '/dashboard');
    } catch {
      setError('Could not reach the server. Check your internet connection.');
      setLoading(false);
    }
  }

  const field = `w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 text-slate-900 placeholder:text-slate-400 ${FOCUS}`;

  return (
    <div
      className={`${serif.variable} ${sans.variable} flex min-h-screen flex-col bg-white`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>

      {/* Top-left school mark */}
      <header className="mx-auto w-full max-w-5xl px-5 pt-6 sm:px-8">
        <Link href="/" className={`inline-flex items-center gap-3 ${FOCUS}`}>
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: GREEN }}
          >
            <GraduationCap className="h-4 w-4" />
          </span>
          <span className="font-serif text-sm font-semibold leading-tight text-slate-900">
            Hamzah Model College
          </span>
        </Link>
      </header>

      {/* Centered form */}
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <div className="mb-4 h-[3px] w-12" style={{ backgroundColor: GOLD }} />
          <h1 className="font-serif text-3xl font-bold text-slate-900">Sign in</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Students: use your admission number. Staff and parents: use your email or login ID.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-slate-800">
                Admission number or email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  placeholder="e.g. HMC/2026/001"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={`${field} pr-3.5`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-800">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${field} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className={`absolute inset-y-0 right-0 px-3.5 text-slate-500 hover:text-slate-800 ${FOCUS}`}
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 text-right text-xs text-slate-500">
                Forgot password?{' '}
                <span className="font-semibold" style={{ color: GREEN }}>
                  Contact the school office
                </span>
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !identifier || !password}
              className={`flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
              style={{ backgroundColor: GREEN }}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Signing in' : 'Login'}
            </button>
          </form>
        </div>
      </main>

      <footer className="px-5 pb-6 text-center text-xs text-slate-400">
        © {year} Hamzah Model College
      </footer>
    </div>
  );
}
