'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Download, KeyRound, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CLASSES } from '@/lib/classes';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';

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
  role: Role;
  class_name: string | null;
  is_active: boolean;
}
interface Result {
  full_name: string;
  ok: boolean;
  login_id?: string;
  temp_password?: string;
  error?: string;
  note?: string;
}
interface NewUser {
  role: Role;
  full_name: string;
  email?: string;
  admission_number?: string;
  login_id?: string;
  class_name?: string;
  children?: string;
}

// Minimal CSV parser (supports quoted fields)
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { cur.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cur.push(cell); cell = '';
      if (cur.some((x) => x.trim())) rows.push(cur);
      cur = [];
    } else cell += c;
  }
  cur.push(cell);
  if (cur.some((x) => x.trim())) rows.push(cur);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

export default function UsersPage() {
  const router = useRouter();
  const [myRole, setMyRole] = useState<Role | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<'all' | Role>('all');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // single form
  const [role, setRole] = useState<Role>('student');
  const [fullName, setFullName] = useState('');
  const [adm, setAdm] = useState('');
  const [email, setEmail] = useState('');
  const [parentLogin, setParentLogin] = useState('');
  const [cls, setCls] = useState('');
  const [children, setChildren] = useState('');

  // csv
  const [csvRole, setCsvRole] = useState<Role>('student');
  const [csvUsers, setCsvUsers] = useState<NewUser[]>([]);

  const creatable: Role[] = useMemo(
    () => (myRole === 'super_admin' ? ['student', 'parent', 'teacher', 'admin', 'super_admin'] : ['student', 'parent', 'teacher']),
    [myRole]
  );

  const loadRows = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, login_id, role, class_name, is_active')
      .order('created_at', { ascending: false })
      .limit(500);
    setRows((data as Row[]) || []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      setMyRole(me.role as Role);
      loadRows();
    })();
  }, [router, loadRows]);

  async function api(payload: object) {
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session?.access_token || ''}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Request failed.');
    return json;
  }

  async function createOne(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      const json = await api({
        action: 'create',
        users: [{ role, full_name: fullName, email, admission_number: adm, login_id: parentLogin, class_name: cls, children }],
      });
      setResults(json.results);
      if (json.results[0]?.ok) {
        setFullName(''); setAdm(''); setEmail(''); setParentLogin(''); setCls(''); setChildren('');
      }
      loadRows();
    } catch (err: any) {
      setMsg(err.message);
    }
    setBusy(false);
  }

  async function onFile(file: File | null) {
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsv(text).map((r) => ({
      role: csvRole,
      full_name: r.full_name || r.name || '',
      email: r.email || '',
      admission_number: r.admission_number || '',
      login_id: r.login_id || '',
      class_name: r.class_name || r.class || '',
      children: r.children || '',
    }));
    setCsvUsers(parsed);
    setMsg(parsed.length ? '' : 'No rows found. Check the first row has column names.');
  }

  async function importCsv() {
    setBusy(true);
    setMsg('');
    const all: Result[] = [];
    try {
      for (let i = 0; i < csvUsers.length; i += 25) {
        const chunk = csvUsers.slice(i, i + 25).map((u) => ({ ...u, role: csvRole }));
        const json = await api({ action: 'create', users: chunk });
        all.push(...json.results);
        setResults([...all]);
      }
      setCsvUsers([]);
    } catch (err: any) {
      setMsg(err.message);
    }
    loadRows();
    setBusy(false);
  }

  async function resetPassword(r: Row) {
    if (!window.confirm(`Reset the password for ${r.full_name || r.login_id}?`)) return;
    setBusy(true);
    setMsg('');
    try {
      const json = await api({ action: 'reset', user_id: r.id });
      setResults([{ full_name: r.full_name || '', ok: true, login_id: r.login_id || '', temp_password: json.temp_password }]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setMsg(err.message);
    }
    setBusy(false);
  }

  function downloadResults() {
    const lines = ['full_name,login_id,temp_password,status'];
    results.forEach((r) =>
      lines.push([r.full_name, r.login_id || '', r.temp_password || '', r.ok ? 'created' : r.error || 'failed']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'new-logins.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadTemplate() {
    const t =
      csvRole === 'student'
        ? 'full_name,admission_number,class_name\nAisha Bello,HMC/2026/001,SS1 Science\n'
        : csvRole === 'parent'
        ? 'full_name,email,login_id,children\nMr Bello,,P-001,HMC/2026/001;HMC/2026/002\n'
        : 'full_name,email\nMrs Adeyemi,adeyemi@example.com\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' }));
    a.download = `${csvRole}-template.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const shown = rows.filter(
    (r) =>
      (filter === 'all' || r.role === filter) &&
      `${r.full_name} ${r.login_id}`.toLowerCase().includes(search.toLowerCase())
  );

  if (!myRole) {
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

      <main className="mx-auto max-w-5xl space-y-12 px-5 py-10 sm:px-8">
        <h1 className="font-serif text-3xl font-semibold text-slate-900">Users and roles</h1>

        {msg && (
          <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>
        )}

        {results.length > 0 && (
          <section className="rounded border-2 bg-white p-5" style={{ borderColor: GOLD }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-900">Login details</h2>
                <p className="text-sm text-slate-600">
                  Temporary passwords are shown only now. Download or print them before you leave this page.
                </p>
              </div>
              <button type="button" onClick={downloadResults} className={`inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
                <Download className="h-4 w-4" /> Download CSV
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Login ID</th><th className="py-2 pr-4">Temporary password</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r, i) => (
                    <tr key={i}>
                      <td className="py-2 pr-4 font-medium text-slate-900">{r.full_name}</td>
                      <td className="py-2 pr-4">{r.login_id || ''}</td>
                      <td className="py-2 pr-4 font-mono">{r.temp_password || ''}</td>
                      <td className={`py-2 ${r.ok ? 'text-green-800' : 'text-red-700'}`}>
                        {r.ok ? 'Ready' : r.error}{r.note ? ` (${r.note})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Add one */}
        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900">Add a user</h2>
          <form onSubmit={createOne} className="mt-4 grid gap-4 rounded border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="role">Role</label>
              <select id="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className={INPUT}>
                {creatable.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL} htmlFor="fn">Full name</label>
              <input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT} required />
            </div>

            {role === 'student' && (
              <>
                <div>
                  <label className={LABEL} htmlFor="adm">Admission number (their login ID)</label>
                  <input id="adm" value={adm} onChange={(e) => setAdm(e.target.value)} className={INPUT} placeholder="HMC/2026/001" required />
                </div>
                <div>
                  <label className={LABEL} htmlFor="cls">Class</label>
                  <select id="cls" value={cls} onChange={(e) => setCls(e.target.value)} className={INPUT} required>
                    <option value="">Choose a class</option>
                    {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </>
            )}
            {role === 'parent' && (
              <>
                <div>
                  <label className={LABEL} htmlFor="pe">Email (optional)</label>
                  <input id="pe" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
                </div>
                <div>
                  <label className={LABEL} htmlFor="pl">Login ID (if no email)</label>
                  <input id="pl" value={parentLogin} onChange={(e) => setParentLogin(e.target.value)} className={INPUT} placeholder="P-001" />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL} htmlFor="ch">Children’s admission numbers (separate with ;)</label>
                  <input id="ch" value={children} onChange={(e) => setChildren(e.target.value)} className={INPUT} placeholder="HMC/2026/001;HMC/2026/002" />
                </div>
              </>
            )}
            {role !== 'student' && role !== 'parent' && (
              <div className="sm:col-span-2">
                <label className={LABEL} htmlFor="em">Email</label>
                <input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} required />
              </div>
            )}

            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className={`inline-flex items-center gap-2 rounded px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account
              </button>
            </div>
          </form>
        </section>

        {/* CSV */}
        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900">Import from a CSV file</h2>
          <div className="mt-4 space-y-4 rounded border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className={LABEL} htmlFor="csvrole">Import as</label>
                <select id="csvrole" value={csvRole} onChange={(e) => { setCsvRole(e.target.value as Role); setCsvUsers([]); }} className={INPUT}>
                  {(['student', 'parent', 'teacher'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}s</option>)}
                </select>
              </div>
              <button type="button" onClick={downloadTemplate} className={`inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
                <Download className="h-4 w-4" /> Download template
              </button>
            </div>
            <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0] || null)} className="block text-sm" aria-label="Choose CSV file" />
            {csvUsers.length > 0 && (
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-sm text-slate-700">{csvUsers.length} rows ready to import.</p>
                <button type="button" onClick={importCsv} disabled={busy} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Import {ROLE_LABEL[csvRole].toLowerCase()}s
                </button>
              </div>
            )}
          </div>
        </section>

        {/* List */}
        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900">All users ({shown.length})</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <select aria-label="Filter by role" value={filter} onChange={(e) => setFilter(e.target.value as any)} className={`${INPUT} sm:w-44`}>
              <option value="all">All roles</option>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <input aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or login ID" className={`${INPUT} sm:w-72`} />
          </div>
          <div className="mt-4 overflow-x-auto rounded border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-stone-50 text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Login ID</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Class</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.full_name || 'No name'}</td>
                    <td className="px-4 py-3">{r.login_id || ''}</td>
                    <td className="px-4 py-3">{ROLE_LABEL[r.role]}</td>
                    <td className="px-4 py-3">{r.class_name || ''}</td>
                    <td className="px-4 py-3 text-right">
                      {(myRole === 'super_admin' || ['teacher', 'student', 'parent'].includes(r.role)) && (
                        <button type="button" onClick={() => resetPassword(r)} disabled={busy} className={`inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 ${FOCUS}`}>
                          <KeyRound className="h-3.5 w-3.5" /> Reset password
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No users match. Add one above.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
