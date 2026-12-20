'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Camera, Loader2, Upload, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { normalizeLoginId } from '@/lib/loginId';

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

// Crop to a 3:4 passport portrait (450 x 600) and compress to JPEG
function toPassportBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const W = 450;
        const H = 600;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not process the image.');
        const target = W / H;
        const ratio = img.width / img.height;
        let sw = img.width;
        let sh = img.height;
        let sx = 0;
        let sy = 0;
        if (ratio > target) {
          sw = img.height * target;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / target;
          sy = (img.height - sh) * 0.2; // faces sit in the upper part
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))),
          'image/jpeg',
          0.85
        );
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file is not a valid image.'));
    };
    img.src = url;
  });
}

export default function PhotosPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [role, setRole] = useState<'all' | Role>('student');
  const [search, setSearch] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, login_id, admission_number, role, class_name, photo_path')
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
    } else {
      setUrls({});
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

  async function saveFor(row: Row, file: File): Promise<string | null> {
    try {
      const blob = await toPassportBlob(file);
      const path = `${row.id}.jpg`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (upErr) return upErr.message;
      const { error: dbErr } = await supabase.from('profiles').update({ photo_path: path }).eq('id', row.id);
      if (dbErr) return dbErr.message;
      return null;
    } catch (e: any) {
      return e?.message || 'Upload failed.';
    }
  }

  async function onSingle(row: Row, file: File | undefined) {
    if (!file) return;
    setMsg('');
    setNotice('');
    setBusyId(row.id);
    const err = await saveFor(row, file);
    if (err) setMsg(`${row.full_name || row.login_id}: ${err}`);
    else setNotice(`Photo saved for ${row.full_name || row.login_id}.`);
    await load();
    setBusyId('');
  }

  async function onBulk(files: FileList | null) {
    if (!files || !files.length) return;
    setMsg('');
    setNotice('');
    setBulkBusy(true);
    let done = 0;
    const unmatched: string[] = [];
    const failed: string[] = [];
    for (const file of Array.from(files)) {
      const key = normalizeLoginId(file.name.replace(/\.[^.]+$/, ''));
      const row = rows.find(
        (r) =>
          key &&
          (
            normalizeLoginId(r.login_id || '') === key ||
            normalizeLoginId(r.admission_number || '') === key
          )
      );
      if (!row) {
        unmatched.push(file.name);
        continue;
      }
      const err = await saveFor(row, file);
      if (err) failed.push(`${file.name} (${err})`);
      else done++;
    }
    await load();
    setNotice(`${done} of ${files.length} photos saved.`);
    const problems = [
      unmatched.length ? `No matching user for: ${unmatched.join(', ')}` : '',
      failed.length ? `Failed: ${failed.join('; ')}` : '',
    ].filter(Boolean);
    if (problems.length) setMsg(problems.join('. '));
    setBulkBusy(false);
  }

  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          (role === 'all' || r.role === role) &&
          (!missingOnly || !r.photo_path) &&
          `${r.full_name} ${r.login_id}`.toLowerCase().includes(search.toLowerCase())
      ),
    [rows, role, missingOnly, search]
  );
  const inRole = rows.filter((r) => role === 'all' || r.role === role);
  const withPhoto = inRole.filter((r) => r.photo_path).length;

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
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Passport photos</h1>
          <p className="mt-2 text-slate-600">
            Photos are cropped to a passport portrait and stored privately, ready for ID cards.
          </p>
        </div>

        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
        {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}

        <section className="rounded border border-slate-200 bg-white p-5">
          <h2 className="font-serif text-xl font-semibold text-slate-900">Upload many at once</h2>
          <p className="mt-1 text-sm text-slate-600">
            Name each photo file with the student’s Portal ID, for example HMC-2026-001.jpg. The
            slashes in a Portal ID can be written as dashes.
          </p>
          <label className={`mt-4 inline-flex cursor-pointer items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-amber-500 ${bulkBusy ? 'opacity-60' : ''}`} style={{ backgroundColor: GREEN }}>
            {bulkBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {bulkBusy ? 'Uploading' : 'Choose photos'}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={bulkBusy}
              className="sr-only"
              onChange={(e) => {
                onBulk(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </section>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-serif text-xl font-semibold text-slate-900">
              {withPhoto} of {inRole.length} have photos
            </h2>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value as any)} className={`${INPUT} sm:w-44`}>
              <option value="all">All roles</option>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <input aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or login ID" className={`${INPUT} sm:w-72`} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} className="h-4 w-4" />
              Only without a photo
            </label>
          </div>

          <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded border border-slate-200 bg-white">
            {shown.map((r) => {
              const url = r.photo_path ? urls[r.photo_path] : '';
              const name = r.full_name || r.login_id || 'No name';
              return (
                <li key={r.id} className="flex items-center gap-4 p-4">
                  <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100 text-slate-400">
                    {url ? <img src={url} alt={`Photo of ${name}`} className="h-full w-full object-cover" /> : <User className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {ROLE_LABEL[r.role]}
                      {r.login_id ? `, ${r.login_id}` : ''}
                      {r.class_name ? `, ${r.class_name}` : ''}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-amber-500">
                    {busyId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                    {r.photo_path ? 'Change' : 'Add photo'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={busyId === r.id || bulkBusy}
                      className="sr-only"
                      onChange={(e) => {
                        onSingle(r, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && (
              <li className="px-4 py-8 text-center text-slate-500">No users match.</li>
            )}
          </ul>
        </section>
      </main>
    </div>
  );
}
