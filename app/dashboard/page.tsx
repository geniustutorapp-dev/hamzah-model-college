'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ChevronRight, Download, GraduationCap, KeyRound, Loader2, LogOut, MapPin, Lock, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SchoolMark } from '@/lib/SchoolLogo';
import { signOutFast } from '@/lib/signOut';
import TermInfo from '@/lib/TermInfo';
import { Today } from '@/lib/dates';
import WelcomePopup from '@/lib/WelcomePopup';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const DARK = '#0c3b21';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

type Role = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';
interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  login_id: string | null;
  admission_number: string | null;
  class_name: string | null;
  photo_path: string | null;
  role: Role;
  must_change_password: boolean;
  is_active: boolean;
}
interface News {
  id: string;
  title?: string;
  body?: string;
  content?: string;
  message?: string;
  is_published?: boolean;
  published?: boolean;
}
interface Tile {
  name: string;
  note: string;
  href: string;
  Icon: typeof User;
}

const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super administrator',
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

const ADMIN = ['Lesson notes', 'Approvals', 'Website content', 'Announcements', 'Users and roles', 'Teachers and classes', 'Passport photos', 'ID cards', 'Attendance', 'Assessments', 'Student records'];

const SECTIONS: Record<'super_admin' | 'admin' | 'parent', string[]> = {
  super_admin: ['Term and fees', 'Student fees', 'Weekly register', 'Result approvals', 'Teacher handover', ...ADMIN],
  admin: ADMIN,
  parent: ['My child’s results', 'Attendance'],
};

const LINKS: Record<string, string> = {
  'Lesson notes': '/dashboard/lesson-notes',
  Approvals: '/dashboard/approvals',
  'Users and roles': '/dashboard/users',
  Assessments: '/dashboard/assessments',
  'Teachers and classes': '/dashboard/classes',
  'Passport photos': '/dashboard/photos',
  'ID cards': '/dashboard/id-cards',
  'Website content': '/dashboard/website',
  Announcements: '/dashboard/website?tab=news',
  'Term and fees': '/dashboard/website/fees',
  'Student fees': '/dashboard/website/fees/students',
  'Weekly register': '/dashboard/register',
  'Result approvals': '/dashboard/approvals/results',
  'Teacher handover': '/dashboard/handover',
};

function linkFor(name: string, role: Role): string | undefined {
  if (name === 'Attendance') {
    return role === 'parent' ? '/dashboard/my-attendance' : '/dashboard/attendance';
  }
  return LINKS[name];
}

const STUDENT_TILES: Tile[] = [
  { name: 'Tests and exams', note: 'Enter a code or see your list', href: '/dashboard/my-tests', Icon: KeyRound },
  { name: 'My results', note: 'Scores and grades', href: '/dashboard/my-results', Icon: GraduationCap },
  { name: 'My attendance', note: 'Days present and late', href: '/dashboard/my-attendance', Icon: MapPin },
  { name: 'Timetable', note: 'Coming soon', href: '', Icon: Lock },
  { name: 'CBT practice', note: 'Coming soon', href: '', Icon: Lock },
  { name: 'Weekly register', note: '13 weeks and holidays', href: '/dashboard/register', Icon: MapPin },
];

const TEACHER_TILES: Tile[] = [
  { name: 'Lesson notes', note: 'Write and view your notes', href: '/dashboard/lesson-notes', Icon: Download },
  { name: 'My classes', note: 'Your classes and students', href: '/dashboard/my-classes', Icon: User },
  { name: 'Assessments', note: 'Tests, exams and marking', href: '/dashboard/assessments', Icon: KeyRound },
  { name: 'Attendance', note: 'Scan or mark your class', href: '/dashboard/attendance', Icon: MapPin },
  { name: 'Timetable', note: 'Coming soon', href: '', Icon: Lock },
  { name: 'Weekly register', note: '13 weeks and holidays', href: '/dashboard/register', Icon: MapPin },
];

function Hero({ title, subtitle, photo }: { title: string; subtitle: string; photo: string }) {
  return (
    <section className="rounded-2xl p-5 text-white" style={{ backgroundColor: DARK }}>
      <p className="min-h-4 text-xs text-green-100"><Today /></p>
      <div className="mt-3 flex items-center gap-4">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Your passport" className="h-24 w-24 shrink-0 rounded-xl object-cover" style={{ border: `3px solid ${GOLD}` }} />
        ) : (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <User className="h-10 w-10" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-serif text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-green-100">{subtitle}</p>
        </div>
      </div>
    </section>
  );
}

function Home({ profile }: { profile: Profile }) {
  const isStudent = profile.role === 'student';
  const isMenu = isStudent || profile.role === 'teacher';
  const [photo, setPhoto] = useState('');
  const [teacher, setTeacher] = useState('');
  const [news, setNews] = useState<News[]>([]);

  useEffect(() => {
    if (isStudent) {
      supabase.rpc('my_class_teacher').then(({ data }) => setTeacher(data || ''));
    }
    supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) =>
        setNews(((data || []) as News[]).filter((n) => n.is_published !== false && n.published !== false))
      );
    if (!profile.photo_path) return;
    supabase.storage
      .from('passports')
      .createSignedUrl(profile.photo_path, 3600)
      .then(({ data }) => setPhoto(data?.signedUrl || ''));
  }, [profile.photo_path, isStudent]);

  const subtitle = isStudent ? profile.class_name || 'No class yet' : ROLE_LABEL[profile.role];
  const tiles = isStudent ? STUDENT_TILES : TEACHER_TILES;
  const details = [
    ['Full name', profile.full_name || 'Not set'],
    ['Portal ID', profile.admission_number || profile.login_id || 'Not set'],
    ['Class', profile.class_name || 'No class yet'],
    ['Class teacher', teacher || 'Not set yet'],
  ];

  return (
    <>
      <Hero title={profile.full_name || ROLE_LABEL[profile.role]} subtitle={subtitle} photo={photo} />

      <TermInfo role={profile.role} />

      {isStudent && (
        <>
          <h2 className="mt-8 font-serif text-lg font-semibold text-slate-900">My details</h2>
          <dl className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3 text-sm">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-medium text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {isMenu ? (
        <>
          <h2 className="mt-8 font-serif text-lg font-semibold text-slate-900">Menu</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {tiles.map(({ name, note, href, Icon }) => {
              const body = (
                <>
                  <div className="flex items-center justify-between">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-lg"
                      style={{ backgroundColor: href ? '#dcfce7' : '#f1f5f9', color: href ? GREEN : '#64748b' }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    {href && <ChevronRight className="h-4 w-4 text-slate-400" />}
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">{name}</p>
                  <p className="mt-1 text-xs text-slate-500">{note}</p>
                </>
              );
              return href ? (
                <Link key={name} href={href} className={`rounded-xl border border-slate-200 bg-white p-4 ${FOCUS}`}>
                  {body}
                </Link>
              ) : (
                <div key={name} className="rounded-xl border border-slate-200 bg-white p-4">
                  {body}
                </div>
              );
            })}
          </div>

          <h2 className="mt-8 font-serif text-lg font-semibold text-slate-900">Announcements</h2>
          {news.length === 0 && <p className="mt-2 text-sm text-slate-500">No announcements yet.</p>}
          {news.map((n) => (
            <article key={n.id} className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold text-slate-900">{n.title || 'Notice'}</p>
              <p className="mt-1 text-sm text-slate-600">{n.body || n.content || n.message}</p>
            </article>
          ))}
        </>
      ) : (
        <>
          <h2 className="mt-8 font-serif text-lg font-semibold text-slate-900">Your sections</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {SECTIONS[profile.role as 'super_admin' | 'admin' | 'parent'].map((name) => {
              const href = linkFor(name, profile.role);
              return href ? (
                <Link
                  key={name}
                  href={href}
                  className={`flex items-center justify-between rounded border-2 bg-white p-5 ${FOCUS}`}
                  style={{ borderColor: GOLD }}
                >
                  <span className="font-medium text-slate-900">{name}</span>
                  <span className="text-xs font-semibold" style={{ color: GREEN }}>Open</span>
                </Link>
              ) : (
                <div key={name} className="flex items-center justify-between rounded border border-slate-200 bg-white p-5">
                  <span className="font-medium text-slate-900">{name}</span>
                  <span className="text-xs text-slate-500">Coming soon</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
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
      const { data: row, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (!active) return;
      if (error || !row) return setStatus('no-profile');
      const p = row as Profile;
      if (p.is_active === false) return setStatus('disabled');
      if (p.must_change_password) return router.replace('/change-password');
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
            onClick={() => { if (window.confirm('Are you sure you want to sign out?')) { sessionStorage.removeItem('hmc_welcomed'); signOutFast(); } }}
            className={`inline-flex shrink-0 items-center gap-2 rounded border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 ${FOCUS}`}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        {status === 'loading' && (
          <p className="flex items-center gap-3 text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading your portal
          </p>
        )}

        {status === 'no-profile' && (
          <p className="rounded border border-amber-300 bg-amber-50 p-5">
            Your profile was not found. Contact the school office.
          </p>
        )}

        {status === 'disabled' && (
          <p className="rounded border border-red-200 bg-red-50 p-5">
            This account has been switched off. Contact the school office.
          </p>
        )}

        {status === 'ready' && profile && <Home profile={profile} />}
        {status === 'ready' && profile && <WelcomePopup id={profile.id} name={profile.full_name} />}
      </main>
    </div>
  );
}
