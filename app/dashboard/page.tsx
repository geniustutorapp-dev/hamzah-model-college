'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { GraduationCap, Loader2, LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SchoolMark } from '@/lib/SchoolLogo';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

type Role = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';
interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  login_id: string | null;
  role: Role;
  must_change_password: boolean;
  is_active: boolean;
}

const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super administrator',
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

// Coming-soon sections per role. Replace with real links as each module is built.
const SECTIONS: Record<Role, string[]> = {
  super_admin: ['Website content', 'Announcements', 'Users and roles', 'Teachers and classes', 'Passport photos', 'ID cards', 'Attendance', 'Assessments', 'Student records'],
  admin: ['Website content', 'Announcements', 'Users and roles', 'Teachers and classes', 'Passport photos', 'ID cards', 'Attendance', 'Assessments', 'Student records'],
  teacher: ['My classes', 'Assessments', 'Attendance'],
  student: ['My results', 'Tests and exams', 'Attendance', 'Timetable', 'CBT practice'],
  parent: ['My child’s results', 'Attendance', 'School fees'],
};

const LINKS: Record<string, string> = {
  'Users and roles': '/dashboard/users',
  Assessments: '/dashboard/assessments',
  'Tests and exams': '/dashboard/my-tests',
  'Teachers and classes': '/dashboard/classes',
  'My classes': '/dashboard/my-classes',
  'Passport photos': '/dashboard/photos',
  'ID cards': '/dashboard/id-cards',
  'Website content': '/dashboard/website',
  Announcements: '/dashboard/website?tab=news',
};

// Attendance opens a different page depending on who is signed in
function linkFor(name: string, role: Role): string | undefined {
  if (name === 'Attendance') {
    return role === 'student' || role === 'parent' ? '/dashboard/my-attendance' : '/dashboard/attendance';
  }
  return LINKS[name];
}

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'no-profile' | 'disabled'>('loading');

  useEffect(() => {
    let active = true;

    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: row, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, login_id, role, must_change_password, is_active')
        .eq('id', user.id)
        .maybeSingle();
      if (!active) return;
      if (error || !row) {
        setStatus('no-profile');
        return;
      }
      const p = row as Profile;
      if (p.is_active === false) {
        setStatus('disabled');
        return;
      }
      if (p.must_change_password) {
        router.replace('/change-password');
        return;
      }
      setProfile(p);
      setStatus('ready');
    }
    load();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/login');
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

    // Leave straight away. Clearing this device's sign-in does not wait on the network.
  function signOut() {
    try {
      supabase.auth.signOut({ scope: 'local' });
    } catch {
      // ignore
    }
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('sb-'))
        .forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {
      // storage unavailable
    }
    window.location.replace('/login');
  }

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/" className={`flex items-center gap-3 ${FOCUS}`}>
            <SchoolMark size={40} color={GREEN} />
            <span className="font-serif font-semibold text-slate-900">Hamzah Model College</span>
          </Link>
          <button
            type="button"
            onClick={signOut}
            className={`inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 ${FOCUS}`}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        {status === 'loading' && (
          <p className="flex items-center gap-3 text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading your portal
          </p>
        )}

        {status === 'no-profile' && (
          <div className="max-w-xl rounded border border-amber-300 bg-amber-50 p-6">
            <h1 className="font-serif text-2xl font-semibold text-slate-900">Account not set up yet</h1>
            <p className="mt-2">
              You are signed in, but your profile was not found. Contact the school office, or run the
              profiles SQL in Supabase if you are the administrator.
            </p>
            <button
              type="button"
              onClick={signOut}
              className={`mt-5 rounded px-5 py-2.5 text-sm font-semibold text-white ${FOCUS}`}
              style={{ backgroundColor: GREEN }}
            >
              Sign out
            </button>
          </div>
        )}

        {status === 'disabled' && (
          <div className="max-w-xl rounded border border-red-200 bg-red-50 p-6">
            <h1 className="font-serif text-2xl font-semibold text-slate-900">Account disabled</h1>
            <p className="mt-2">This account has been switched off. Contact the school office.</p>
          </div>
        )}

        {status === 'ready' && profile && (
          <>
            <div className="mb-3 h-[3px] w-14" style={{ backgroundColor: GOLD }} />
            <h1 className="font-serif text-3xl font-semibold text-slate-900 sm:text-4xl">
              Welcome{profile.full_name ? `, ${profile.full_name}` : ''}
            </h1>
            <p className="mt-2 text-slate-600">
              Signed in as {ROLE_LABEL[profile.role]}
              {profile.login_id || profile.email ? ` (${profile.login_id || profile.email})` : ''}
            </p>

            <h2 className="mt-12 font-serif text-xl font-semibold text-slate-900">Your sections</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {SECTIONS[profile.role].map((name) =>
                linkFor(name, profile.role) ? (
                  <Link
                    key={name}
                    href={linkFor(name, profile.role) as string}
                    className={`flex items-center justify-between rounded border-2 bg-white p-5 hover:bg-stone-50 ${FOCUS}`}
                    style={{ borderColor: GOLD }}
                  >
                    <span className="font-medium text-slate-900">{name}</span>
                    <span className="text-xs font-semibold" style={{ color: GREEN }}>Open</span>
                  </Link>
                ) : (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded border border-slate-200 bg-white p-5"
                  >
                    <span className="font-medium text-slate-900">{name}</span>
                    <span className="text-xs text-slate-500">Coming soon</span>
                  </div>
                )
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
