'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const BUCKET = 'site-media';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';
const BTN = `inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 ${FOCUS}`;

type Rec = Record<string, any>;
type Kind = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'bool' | 'image' | 'color';
interface Field {
  key: string;
  label: string;
  kind: Kind;
  options?: [string, string][];
  required?: boolean;
  help?: string;
  folder?: string;
  maxW?: number;
  png?: boolean;
  showIf?: (v: Rec) => boolean;
}
interface Order {
  col: string;
  asc: boolean;
}

// ---------------------------------------------------------------- sections
const NEWS_FIELDS: Field[] = [
  { key: 'type', label: 'Type', kind: 'select', required: true, options: [['news', 'News'], ['event', 'Event']] },
  { key: 'title', label: 'Headline', kind: 'text', required: true },
  { key: 'event_date', label: 'Event date', kind: 'date', showIf: (v) => v.type === 'event', help: 'Shown on the homepage instead of the posting date.' },
  { key: 'body', label: 'Details', kind: 'textarea', required: true },
];
const ACH_FIELDS: Field[] = [
  { key: 'title', label: 'Title', kind: 'text', required: true },
  { key: 'category', label: 'Category', kind: 'text', help: 'For example Academic, Sports or Competitions.' },
  { key: 'year', label: 'Year', kind: 'number' },
  { key: 'description', label: 'Description', kind: 'textarea' },
  { key: 'image_url', label: 'Picture', kind: 'image', folder: 'achievements' },
  { key: 'display_order', label: 'Order (smaller numbers come first)', kind: 'number' },
  { key: 'is_featured', label: 'Show on the homepage', kind: 'bool' },
];
const TEST_FIELDS: Field[] = [
  { key: 'author_name', label: 'Name', kind: 'text', required: true },
  { key: 'author_role', label: 'Role', kind: 'text', help: 'For example Parent or Alumna.' },
  { key: 'quote', label: 'What they said', kind: 'textarea', required: true },
  { key: 'avatar_url', label: 'Photo', kind: 'image', folder: 'people', maxW: 600 },
  { key: 'display_order', label: 'Order (smaller numbers come first)', kind: 'number' },
  { key: 'is_published', label: 'Show on the homepage', kind: 'bool' },
];
const SLIDE_FIELDS: Field[] = [
  { key: 'title', label: 'Big headline', kind: 'text', required: true },
  { key: 'subtitle', label: 'Smaller line under it', kind: 'text' },
  { key: 'image_url', label: 'Background picture', kind: 'image', folder: 'slides', required: true, help: 'A wide picture works best.' },
  { key: 'cta_label', label: 'Button text', kind: 'text', help: 'For example Open the school portal.' },
  { key: 'cta_link', label: 'Button link', kind: 'text', help: 'For example /login or #achievements.' },
  { key: 'display_order', label: 'Order (smaller numbers come first)', kind: 'number' },
  { key: 'is_active', label: 'Show this slide', kind: 'bool' },
];
const ABOUT_FIELDS: Field[] = [
  { key: 'history_title', label: 'History heading', kind: 'text' },
  { key: 'history_body', label: 'History', kind: 'textarea' },
  { key: 'history_image_url', label: 'History picture', kind: 'image', folder: 'about' },
  { key: 'vision_statement', label: 'Vision', kind: 'textarea' },
  { key: 'mission_statement', label: 'Mission', kind: 'textarea' },
  { key: 'principal_name', label: 'Principal’s name', kind: 'text' },
  { key: 'principal_welcome_note', label: 'Principal’s welcome message', kind: 'textarea' },
  { key: 'principal_photo_url', label: 'Principal’s photo', kind: 'image', folder: 'people', maxW: 600 },
];
const SETTINGS_FIELDS: Field[] = [
  { key: 'logo_url', label: 'School logo', kind: 'image', folder: 'brand', maxW: 600, png: true, help: 'A square logo with a see-through background works best. It appears on the login page, the homepage and the ID cards.' },
  { key: 'school_name', label: 'School name', kind: 'text' },
  { key: 'motto', label: 'Motto', kind: 'text' },
  { key: 'address', label: 'Address', kind: 'text' },
  { key: 'primary_color', label: 'Main colour', kind: 'color' },
  { key: 'secondary_color', label: 'Accent colour', kind: 'color' },
    { key: 'head_title', label: 'Title of the head of school', kind: 'select', options: [['Principal', 'Principal'], ['Proprietor', 'Proprietor'], ['Proprietress', 'Proprietress'], ['Director', 'Director']] },
];

const NEWS_ORDER: Order[] = [{ col: 'created_at', asc: false }];
const ORDERED: Order[] = [{ col: 'display_order', asc: true }];

const TABS = [
  { id: 'news', label: 'News and events' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'slides', label: 'Homepage slides' },
  { id: 'about', label: 'About and principal' },
  { id: 'settings', label: 'School settings' },
];

// ---------------------------------------------------------------- images
function toJpegBlob(file: File, maxW: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not process the image.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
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

// Keeps see-through backgrounds, which a logo needs
function toPngBlob(file: File, maxW: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not process the image.');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))),
          'image/png'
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

async function uploadImage(file: File, folder: string, maxW: number, png = false): Promise<string> {
  const blob = png ? await toPngBlob(file, maxW) : await toJpegBlob(file, maxW);
  const name = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${png ? 'png' : 'jpg'}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(name, blob, { contentType: png ? 'image/png' : 'image/jpeg', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return supabase.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
}

function ImageInput({ f, value, onChange }: { f: Field; value: string | null; onChange: (v: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      onChange(await uploadImage(file, f.folder || 'misc', f.maxW || 1600, !!f.png));
    } catch (e: any) {
      setErr(e?.message || 'Upload failed.');
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-16 w-24 items-center justify-center overflow-hidden rounded border border-slate-200 bg-stone-50">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <span className="text-xs text-slate-400">No image</span>}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-amber-500">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {value ? 'Change' : 'Upload'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-xs font-medium text-red-700 underline">
            Remove
          </button>
        )}
      </div>
      {err && <p role="alert" className="mt-2 text-xs text-red-700">{err}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- form
function FieldControl({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  const id = `f-${f.key}`;
  if (f.kind === 'bool') {
    return (
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
        {f.label}
      </label>
    );
  }
  return (
    <div>
      <label className={LABEL} htmlFor={id}>
        {f.label}
        {f.required ? ' *' : ''}
      </label>
      {f.kind === 'textarea' ? (
        <textarea id={id} rows={4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={INPUT} />
      ) : f.kind === 'select' ? (
        <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={INPUT}>
          {(f.options || []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : f.kind === 'image' ? (
        <ImageInput f={f} value={value || null} onChange={onChange} />
      ) : f.kind === 'color' ? (
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#14532d'}
            onChange={(e) => onChange(e.target.value)}
            className="h-11 w-16 cursor-pointer rounded border border-slate-300 bg-white p-1"
          />
          <input aria-label={`${f.label} code`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="#14532d" className={`${INPUT} max-w-[10rem]`} />
        </div>
      ) : (
        <input
          id={id}
          type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : 'text'}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={INPUT}
        />
      )}
      {f.help && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
    </div>
  );
}

function RecordForm({
  fields,
  initial,
  saving,
  saveLabel,
  onSave,
  onCancel,
}: {
  fields: Field[];
  initial: Rec;
  saving: boolean;
  saveLabel: string;
  onSave: (values: Rec) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState<Rec>(() => ({ ...initial }));
  const [err, setErr] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    for (const f of fields) {
      const shown = !f.showIf || f.showIf(v);
      const x = v[f.key];
      if (f.required && shown && (x === undefined || x === null || String(x).trim() === '')) {
        setErr(`${f.label} is required.`);
        return;
      }
    }
    const out: Rec = {};
    for (const f of fields) {
      if (f.showIf && !f.showIf(v)) {
        out[f.key] = null;
        continue;
      }
      let x = v[f.key];
      if (f.kind === 'number') x = x === '' || x === null || x === undefined ? null : Number(x);
      else if (f.kind === 'bool') x = !!x;
      else if (typeof x === 'string') {
        x = x.trim();
        if (x === '') x = null;
      }
      out[f.key] = x === undefined ? null : x;
    }
    setErr('');
    onSave(out);
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded border-2 bg-white p-5" style={{ borderColor: GOLD }}>
      {fields.map((f) =>
        !f.showIf || f.showIf(v) ? (
          <FieldControl key={f.key} f={f} value={v[f.key]} onChange={(x) => setV((prev) => ({ ...prev, [f.key]: x }))} />
        ) : null
      )}
      {err && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} {saveLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={BTN}>Cancel</button>
        )}
      </div>
    </form>
  );
}

function Messages({ msg, notice }: { msg: string; notice: string }) {
  return (
    <>
      {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
      {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}
    </>
  );
}

// ---------------------------------------------------------------- editors
function ListEditor({
  table,
  fields,
  order,
  defaults,
  noun,
  titleOf,
  subOf,
  badgeOf,
}: {
  table: string;
  fields: Field[];
  order: Order[];
  defaults: Rec;
  noun: string;
  titleOf: (r: Rec) => string;
  subOf?: (r: Rec) => string;
  badgeOf?: (r: Rec) => string | null;
}) {
  const [rows, setRows] = useState<Rec[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Rec | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');
  const imgKey = fields.find((f) => f.kind === 'image')?.key;

  const load = useCallback(async () => {
    let q = supabase.from(table).select('*');
    for (const o of order) q = q.order(o.col, { ascending: o.asc });
    const { data, error } = await q.limit(500);
    if (error) setMsg(error.message);
    setRows(data || []);
    setLoading(false);
  }, [table, order]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(values: Rec) {
    setSaving(true);
    setMsg('');
    setNotice('');
    const res =
      editing === 'new'
        ? await supabase.from(table).insert(values)
        : await supabase.from(table).update(values).eq('id', (editing as Rec).id);
    if (res.error) {
      setMsg(res.error.message);
    } else {
      setNotice('Saved. The homepage shows it the next time it loads.');
      setEditing(null);
      await load();
    }
    setSaving(false);
  }

  async function remove(r: Rec) {
    if (!window.confirm(`Delete “${titleOf(r)}”? This cannot be undone.`)) return;
    setMsg('');
    setNotice('');
    const { error } = await supabase.from(table).delete().eq('id', r.id);
    if (error) setMsg(error.message);
    else {
      setNotice('Deleted.');
      await load();
    }
  }

  if (loading) {
    return <p className="flex items-center gap-2 text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Loading</p>;
  }

  return (
    <div className="space-y-4">
      <Messages msg={msg} notice={notice} />
      {editing === 'new' ? (
        <RecordForm key="new" fields={fields} initial={defaults} saving={saving} saveLabel={`Add ${noun}`} onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => { setNotice(''); setEditing('new'); }} className={`rounded px-5 py-2.5 text-sm font-semibold text-white ${FOCUS}`} style={{ backgroundColor: GREEN }}>
          Add {noun}
        </button>
      )}

      {rows.length === 0 && editing !== 'new' && (
        <p className="rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
          Nothing here yet. The homepage shows its sample text until you add something.
        </p>
      )}

      <ul className="space-y-3">
        {rows.map((r) =>
          editing && editing !== 'new' && editing.id === r.id ? (
            <li key={r.id}>
              <RecordForm key={r.id} fields={fields} initial={r} saving={saving} saveLabel="Save changes" onSave={save} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={r.id} className="flex items-center gap-4 rounded border border-slate-200 bg-white p-4">
              {imgKey && (
                <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100">
                  {r[imgKey] ? <img src={r[imgKey]} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] text-slate-400">No image</span>}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{titleOf(r) || 'Untitled'}</p>
                {subOf && <p className="truncate text-xs text-slate-500">{subOf(r)}</p>}
                {badgeOf && badgeOf(r) && (
                  <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{badgeOf(r)}</span>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => { setNotice(''); setEditing(r); }} className={`${BTN} !px-3 !py-1.5 text-xs`}>Edit</button>
                <button type="button" onClick={() => remove(r)} className={`inline-flex items-center rounded border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 ${FOCUS}`}>Delete</button>
              </div>
            </li>
          )
        )}
      </ul>
    </div>
  );
}

function SingleEditor({ table, fields }: { table: string; fields: Field[] }) {
  const [row, setRow] = useState<Rec | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('*').limit(1).maybeSingle();
    if (error) setMsg(error.message);
    setRow(data || null);
    setLoading(false);
  }, [table]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(values: Rec) {
    setSaving(true);
    setMsg('');
    setNotice('');
    const res =
      row && row.id != null
        ? await supabase.from(table).update(values).eq('id', row.id)
        : await supabase.from(table).insert(values);
    if (res.error) setMsg(res.error.message);
    else {
      setNotice('Saved. The homepage shows it the next time it loads.');
      await load();
    }
    setSaving(false);
  }

  if (loading) {
    return <p className="flex items-center gap-2 text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Loading</p>;
  }

  return (
    <div className="space-y-4">
      <Messages msg={msg} notice={notice} />
      <RecordForm key={String(row?.id ?? 'new')} fields={fields} initial={row || {}} saving={saving} saveLabel="Save changes" onSave={save} />
    </div>
  );
}

// ---------------------------------------------------------------- page
export default function WebsitePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('news');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      const wanted = new URLSearchParams(window.location.search).get('tab');
      if (wanted && TABS.some((t) => t.id === wanted)) setTab(wanted);
      setReady(true);
    })();
  }, [router]);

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
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
          <a href="/" target="_blank" rel="noreferrer" className={`text-sm font-medium underline ${FOCUS}`} style={{ color: GREEN }}>
            View homepage
          </a>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Website content</h1>
          <p className="mt-2 text-slate-600">Change what visitors see on the school homepage. Pictures are resized for you.</p>
        </div>

        <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
          <div role="tablist" aria-label="Website sections" className="flex gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded border px-4 py-2 text-sm font-medium ${
                  tab === t.id ? 'border-green-800 bg-green-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'
                } ${FOCUS}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'news' && (
          <ListEditor
            key="news"
            table="announcements"
            fields={NEWS_FIELDS}
            order={NEWS_ORDER}
            defaults={{ type: 'news' }}
            noun="a news item or event"
            titleOf={(r) => r.title}
            subOf={(r) => `${r.type === 'event' ? 'Event' : 'News'}${r.event_date ? `, ${r.event_date}` : ''}`}
          />
        )}
        {tab === 'achievements' && (
          <ListEditor
            key="ach"
            table="cms_achievements"
            fields={ACH_FIELDS}
            order={ORDERED}
            defaults={{ is_featured: true, display_order: 0 }}
            noun="an achievement"
            titleOf={(r) => r.title}
            subOf={(r) => [r.category, r.year].filter(Boolean).join(', ')}
            badgeOf={(r) => (r.is_featured === false ? 'Hidden' : null)}
          />
        )}
        {tab === 'testimonials' && (
          <ListEditor
            key="test"
            table="cms_testimonials"
            fields={TEST_FIELDS}
            order={ORDERED}
            defaults={{ is_published: true, display_order: 0 }}
            noun="a testimonial"
            titleOf={(r) => r.author_name}
            subOf={(r) => r.author_role || ''}
            badgeOf={(r) => (r.is_published === false ? 'Hidden' : null)}
          />
        )}
        {tab === 'slides' && (
          <ListEditor
            key="slides"
            table="cms_hero_slides"
            fields={SLIDE_FIELDS}
            order={ORDERED}
            defaults={{ is_active: true, display_order: 0 }}
            noun="a slide"
            titleOf={(r) => r.title}
            subOf={(r) => r.subtitle || ''}
            badgeOf={(r) => (r.is_active === false ? 'Switched off' : null)}
          />
        )}
        {tab === 'about' && <SingleEditor key="about" table="cms_about_content" fields={ABOUT_FIELDS} />}
        {tab === 'settings' && <SingleEditor key="settings" table="school_settings" fields={SETTINGS_FIELDS} />}
      </main>
    </div>
  );
}
