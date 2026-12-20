'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, GraduationCap, Loader2, Printer, User } from 'lucide-react';
// @ts-ignore -- works with or without the optional @types/qrcode package
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const BUCKET = 'passports';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;

type Role = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';
const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin',
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

interface Row {
  id: string;
  full_name: string | null;
  login_id: string | null;
  admission_number: string | null;
  role: Role;
  class_name: string | null;
  photo_path: string | null;
}

const qrText = (r: Row) => r.admission_number || r.login_id || r.id;

function IdCard({ r, photo, qr }: { r: Row; photo?: string; qr?: string }) {
  const isStudent = r.role === 'student';
  const idLabel = isStudent ? 'Admission no.' : 'Staff ID';
  const idValue = r.admission_number || r.login_id || '';
  const label: React.CSSProperties = { fontSize: '5pt', color: '#64748b', lineHeight: 1.2 };
  const value: React.CSSProperties = { fontSize: '8pt', fontWeight: 600, color: '#0f172a', lineHeight: 1.2 };

  return (
    <div
      className="id-card"
      style={{
        position: 'relative',
        overflow: 'hidden',
        width: '85.6mm',
        height: '54mm',
        borderRadius: '3mm',
        border: '0.3mm solid #cbd5e1',
        background: '#ffffff',
        fontFamily: 'var(--font-sans), system-ui, sans-serif',
        flexShrink: 0,
      }}
    >
      <div style={{ background: GREEN, height: '11.5mm', display: 'flex', alignItems: 'center', gap: '2.5mm', padding: '0 3mm' }}>
        <span style={{ width: '7mm', height: '7mm', borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <GraduationCap style={{ width: '4.2mm', height: '4.2mm', color: GREEN }} />
        </span>
        <div style={{ lineHeight: 1.15, minWidth: 0 }}>
          <div className="font-serif" style={{ color: '#fff', fontSize: '9pt', fontWeight: 700 }}>Hamzah Model College</div>
          <div className="font-serif" style={{ color: GOLD, fontSize: '5.5pt', fontStyle: 'italic' }}>Success Here and Hereafter.</div>
        </div>
      </div>
      <div style={{ height: '0.8mm', background: GOLD }} />

      <div style={{ display: 'flex', gap: '3mm', padding: '3mm' }}>
        <div style={{ width: '22mm', height: '29.3mm', flexShrink: 0, background: '#f1f5f9', border: '0.3mm solid #cbd5e1', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {photo ? (
            <img src={photo} alt={`Photo of ${r.full_name || 'user'}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <User style={{ width: '8mm', height: '8mm', color: '#94a3b8' }} />
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="font-serif" style={{ fontSize: '9pt', fontWeight: 700, color: '#0f172a', lineHeight: 1.15, maxHeight: '8.4mm', overflow: 'hidden' }}>
            {r.full_name || 'No name'}
          </div>
          <div style={{ marginTop: '1.5mm' }}>
            <div style={label}>{idLabel}</div>
            <div style={value}>{idValue}</div>
          </div>
          {isStudent && (
            <div style={{ marginTop: '1.2mm' }}>
              <div style={label}>Class</div>
              <div style={value}>{r.class_name || ''}</div>
            </div>
          )}
        </div>
      </div>

      <div style={{ position: 'absolute', left: '3mm', top: '46mm', width: '22mm', textAlign: 'center', fontSize: '6pt', fontWeight: 700, color: GREEN }}>
        {ROLE_LABEL[r.role]}
      </div>
      {qr && (
        <img src={qr} alt="QR code" style={{ position: 'absolute', right: '3mm', bottom: '2.5mm', width: '13mm', height: '13mm' }} />
      )}
    </div>
  );
}

export default function IdCardsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [role, setRole] = useState<Role>('student');
  const [cls, setCls] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyPhoto, setOnlyPhoto] = useState(false);
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, login_id, admission_number, role, class_name, photo_path')
      .eq('is_active', true)
      .order('class_name')
      .order('full_name')
      .limit(1000);
    const list = (data as Row[]) || [];
    setRows(list);
    const paths = list.map((r) => r.photo_path).filter((p): p is string => !!p);
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
      const map: Record<string, string> = {};
      (signed || []).forEach((s) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });
      setUrls(map);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      setReady(true);
      load();
    })();
  }, [router, load]);

  const classes = useMemo(
    () =>
      Array.from(new Set(rows.filter((r) => r.role === role && r.class_name).map((r) => r.class_name as string))).sort(),
    [rows, role]
  );

  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.role === role &&
          (cls === 'all' || r.class_name === cls) &&
          (!onlyPhoto || !!r.photo_path) &&
          `${r.full_name} ${r.login_id}`.toLowerCase().includes(search.toLowerCase())
      ),
    [rows, role, cls, onlyPhoto, search]
  );

  // Make a QR code for every card on screen
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const need = shown.filter((r) => !qrs[r.id]);
      if (!need.length) return;
      const entries = await Promise.all(
        need.map(
          async (r) =>
            [r.id, await QRCode.toDataURL(qrText(r), { margin: 0, width: 240, errorCorrectionLevel: 'M' })] as const
        )
      );
      if (!cancelled) setQrs((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const included = shown.filter((r) => !excluded[r.id]);
  const noPhoto = included.filter((r) => !r.photo_path).length;
  const qrReady = included.every((r) => qrs[r.id]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" /> Loading
      </div>
    );
  }

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`
        .font-serif{font-family:var(--font-serif),Georgia,serif}
        .id-card, .id-card * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @page { size: A4; margin: 6mm 10mm; }
        @media print {
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .id-page { padding: 0 !important; background: #fff !important; }
          .id-grid { display: grid !important; grid-template-columns: repeat(2, 85.6mm); gap: 3mm 4mm; justify-content: center; }
          .id-wrap.is-excluded { display: none !important; }
          .id-wrap { break-inside: avoid; }
        }
      `}</style>

      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="id-page mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8">
        <div className="no-print space-y-6">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-slate-900">ID cards</h1>
            <p className="mt-2 text-slate-600">
              Choose a group, untick anyone you don’t need, then print. Each card has the photo, name, number,
              class and a QR code holding the admission number.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value as Role); setCls('all'); }} className={`${INPUT} sm:w-40`}>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}s</option>)}
            </select>
            <select aria-label="Class" value={cls} onChange={(e) => setCls(e.target.value)} className={`${INPUT} sm:w-40`}>
              <option value="all">All classes</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or ID" className={`${INPUT} sm:w-64`} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyPhoto} onChange={(e) => setOnlyPhoto(e.target.checked)} className="h-4 w-4" />
              Only with a photo
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!included.length || !qrReady}
              className={`inline-flex items-center gap-2 rounded px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
              style={{ backgroundColor: GREEN }}
            >
              {qrReady ? <Printer className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}
              Print {included.length} card{included.length === 1 ? '' : 's'}
            </button>
            <button type="button" onClick={() => setExcluded({})} className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
              Select all
            </button>
            <button
              type="button"
              onClick={() => setExcluded(Object.fromEntries(shown.map((r) => [r.id, true])))}
              className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}
            >
              Select none
            </button>
          </div>

          {noPhoto > 0 && (
            <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {noPhoto} selected card{noPhoto === 1 ? ' has' : 's have'} no photo yet.{' '}
              <Link href="/dashboard/photos" className="font-semibold underline">Add photos</Link>
            </p>
          )}
        </div>

        <div className="id-grid grid gap-5 sm:grid-cols-2">
          {shown.map((r) => (
            <div key={r.id} className={`id-wrap overflow-x-auto ${excluded[r.id] ? 'is-excluded opacity-40' : ''}`}>
              <label className="no-print mb-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!excluded[r.id]}
                  onChange={(e) => setExcluded((prev) => ({ ...prev, [r.id]: !e.target.checked }))}
                  className="h-4 w-4"
                />
                Print this card
              </label>
              <IdCard r={r} photo={r.photo_path ? urls[r.photo_path] : undefined} qr={qrs[r.id]} />
            </div>
          ))}
        </div>

        {shown.length === 0 && (
          <p className="no-print rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
            No one matches. Try another class or clear the search.
          </p>
        )}
      </main>
    </div>
  );
}
