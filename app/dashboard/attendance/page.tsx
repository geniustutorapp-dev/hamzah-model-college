'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Camera, Loader2, X } from 'lucide-react';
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

type Status = 'present' | 'late' | 'absent';
interface Student {
  id: string;
  full_name: string | null;
  class_name: string | null;
  admission_number: string | null;
}
interface ScanLine {
  key: number;
  ok: boolean;
  text: string;
}

const STATUS_STYLE: Record<Status, { on: string; label: string }> = {
  present: { on: 'bg-green-700 text-white border-green-700', label: 'Present' },
  late: { on: 'bg-amber-400 text-slate-900 border-amber-400', label: 'Late' },
  absent: { on: 'bg-red-700 text-white border-red-700', label: 'Absent' },
};

const todayLagos = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
const nowLagos = () =>
  new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hour12: false });
const formatDay = (d: string) =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

export default function AttendancePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [meId, setMeId] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  const [cls, setCls] = useState('');
  const [date, setDate] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');
  const [lateAfter, setLateAfter] = useState('');

  // scanner
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanLog, setScanLog] = useState<ScanLine[]>([]);
  const [manualId, setManualId] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScan = useRef<{ code: string; t: number }>({ code: '', t: 0 });
  const dateRef = useRef('');
  const clsRef = useRef('');
  const meRef = useRef('');
  const handleRef = useRef<(code: string, method: 'qr' | 'manual') => void>(() => {});
  const keyRef = useRef(0);
  const lateRef = useRef('');

  lateRef.current = lateAfter;
  dateRef.current = date;
  clsRef.current = cls;
  meRef.current = meId;

  useEffect(() => {
    try {
      setLateAfter(localStorage.getItem('hmc_late_after') || '');
    } catch {
      // storage unavailable
    }
  }, []);

  function changeLateAfter(v: string) {
    setLateAfter(v);
    try {
      localStorage.setItem('hmc_late_after', v);
    } catch {
      // storage unavailable
    }
  }

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return router.replace('/login');
      const { data: me } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (!me || !['teacher', 'admin', 'super_admin'].includes(me.role)) return router.replace('/dashboard');
      setMeId(uid);
      setDate(todayLagos());
      const { data: cl } = await supabase
        .from('profiles')
        .select('class_name')
        .eq('role', 'student')
        .eq('is_active', true)
        .limit(3000);
      const present = new Set<string>();
      (cl || []).forEach((r: any) => {
        if (r.class_name) present.add(r.class_name);
      });
      const known = CLASSES.filter((c) => present.has(c));
      const others = Array.from(present).filter((c) => !CLASSES.includes(c)).sort();
      setClasses([...known, ...others]);
      setReady(true);
    })();
  }, [router]);

  const loadClass = useCallback(async () => {
    if (!cls || !date) {
      setStudents([]);
      setMarks({});
      setMethods({});
      return;
    }
    setLoadingList(true);
    const { data: st } = await supabase
      .from('profiles')
      .select('id, full_name, class_name, admission_number')
      .eq('role', 'student')
      .eq('is_active', true)
      .eq('class_name', cls)
      .order('full_name');
    const list = (st as Student[]) || [];
    setStudents(list);
    const m: Record<string, Status> = {};
    const meth: Record<string, string> = {};
    if (list.length) {
      const { data: at } = await supabase
        .from('attendance')
        .select('student_id, status, method')
        .eq('date', date)
        .in('student_id', list.map((s) => s.id));
      (at || []).forEach((a: any) => {
        m[a.student_id] = a.status;
        meth[a.student_id] = a.method;
      });
    }
    setMarks(m);
    setMethods(meth);
    setLoadingList(false);
  }, [cls, date]);

  useEffect(() => {
    if (ready) loadClass();
  }, [ready, loadClass]);

  function setMark(id: string, st: Status) {
    setMarks((prev) => {
      const next = { ...prev };
      if (next[id] === st) delete next[id];
      else next[id] = st;
      return next;
    });
  }

  const isPresent = (id: string) => marks[id] === 'present' || marks[id] === 'late';

  function togglePresent(id: string) {
    setMarks((prev) => {
      const next = { ...prev };
      if (next[id] === 'present' || next[id] === 'late') delete next[id];
      else next[id] = 'present';
      return next;
    });
  }

  // Late is still present, just labelled late
  function toggleLate(id: string) {
    setMarks((prev) => ({ ...prev, [id]: prev[id] === 'late' ? 'present' : 'late' }));
  }

  function markUnmarkedPresent() {
    setMarks((prev) => {
      const next = { ...prev };
      students.forEach((s) => {
        if (!next[s.id]) next[s.id] = 'present';
      });
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setMsg('');
    setNotice('');
    const rows = students
      .filter((s) => marks[s.id])
      .map((s) => ({
        student_id: s.id,
        class_name: cls,
        date,
        status: marks[s.id],
        marked_by: meId,
        method: methods[s.id] === 'qr' && marks[s.id] === 'present' ? 'qr' : 'manual',
      }));
    if (!rows.length) {
      setMsg('Mark at least one student first.');
      setSaving(false);
      return;
    }
    const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date' });
    if (error) setMsg(error.message);
    else setNotice(`Saved ${rows.length} record${rows.length === 1 ? '' : 's'} for ${cls}, ${formatDay(date)}.`);
    await loadClass();
    setSaving(false);
  }

  function log(ok: boolean, text: string) {
    keyRef.current += 1;
    const line = { key: keyRef.current, ok, text };
    setScanLog((prev) => [line, ...prev].slice(0, 6));
  }

  // Look up a student by Portal ID (from a QR code or typed) and mark them present
  async function markByCode(raw: string, method: 'qr' | 'manual') {
    const code = raw.trim();
    const day = dateRef.current;
    if (!code || !day || !meRef.current) return;
    const now = Date.now();
    if (method === 'qr' && lastScan.current.code === code && now - lastScan.current.t < 4000) return;
    lastScan.current = { code, t: now };

    let { data: s } = await supabase
      .from('profiles')
      .select('id, full_name, class_name')
      .eq('role', 'student')
      .ilike('admission_number', code)
      .maybeSingle();
    if (!s) {
      const r = await supabase
        .from('profiles')
        .select('id, full_name, class_name')
        .eq('role', 'student')
        .ilike('id_number', code)
        .maybeSingle();
      s = r.data;
    }
    if (!s) {
      log(false, `Not recognised: ${code}`);
      return;
    }
    const { data: ex } = await supabase
      .from('attendance')
      .select('status')
      .eq('student_id', s.id)
      .eq('date', day)
      .maybeSingle();
    if (ex && (ex.status === 'present' || ex.status === 'late')) {
      log(true, `${s.full_name || code} was already marked ${ex.status === 'late' ? 'present (late)' : 'present'}`);
      return;
    }
    const cutoff = lateRef.current;
    const late = !!cutoff && day === todayLagos() && nowLagos() > cutoff;
    const status: Status = late ? 'late' : 'present';
    const { error } = await supabase.from('attendance').upsert(
      {
        student_id: s.id,
        class_name: s.class_name,
        date: day,
        status,
        marked_by: meRef.current,
        method,
      },
      { onConflict: 'student_id,date' }
    );
    if (error) {
      log(false, `${s.full_name || code}: ${error.message}`);
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(60);
    log(true, `${s.full_name || code}${s.class_name ? ` (${s.class_name})` : ''} marked present${late ? ' (late)' : ''}`);
    if (s.class_name === clsRef.current) {
      setMarks((prev) => ({ ...prev, [s.id]: status }));
      setMethods((prev) => ({ ...prev, [s.id]: method }));
    }
  }
  handleRef.current = markByCode;

  async function startScan() {
    setScanError('');
    const BD = typeof window !== 'undefined' ? (window as any).BarcodeDetector : undefined;
    if (!BD) {
      setScanError('This browser cannot scan QR codes. Use Chrome on Android, or type the Portal ID below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
    } catch {
      setScanError('The camera could not be opened. Allow camera access for this site and try again.');
    }
  }

  function stopScan() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }

  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.play().catch(() => {});
    const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || video.readyState < 2) return;
      busy = true;
      try {
        const codes = await detector.detect(video);
        if (codes.length) handleRef.current(codes[0].rawValue, 'qr');
      } catch {
        // ignore frames that cannot be read
      }
      busy = false;
    }, 400);
    return () => clearInterval(timer);
  }, [scanning]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const count = (st: Status) => students.filter((s) => marks[s.id] === st).length;
  const unmarked = students.filter((s) => !marks[s.id]).length;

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
        <div className="mx-auto flex max-w-3xl items-center px-5 py-4 sm:px-8">
          <Link href="/dashboard" className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </div>
        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-5 py-10 sm:px-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Attendance</h1>
          <p className="mt-2 text-slate-600">
            Scan a student’s ID card, or choose a class and mark each name. {formatDay(date)}
          </p>
        </div>

        {msg && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{msg}</p>}
        {notice && <p role="status" className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p>}
               {classes.length === 0 && (
          <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            No classes with students were found for your account. If you are a teacher, ask the school office to assign your classes.
          </p>
        )}
        <section className="grid gap-4 rounded border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div>
            <label className={LABEL} htmlFor="day">Date</label>
            <input id="day" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label className={LABEL} htmlFor="cls">Class</label>
            <select id="cls" value={cls} onChange={(e) => setCls(e.target.value)} className={INPUT}>
              <option value="">Choose a class</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </section>

        <section className="rounded border border-slate-200 bg-white p-5">
          <h2 className="font-serif text-xl font-semibold text-slate-900">Scan ID cards</h2>
          <p className="mt-1 text-sm text-slate-600">
            Hold the card’s QR code in front of the camera. Each student scanned is marked present for the date above.
          </p>

          <div className="mt-4 max-w-xs">
            <label className={LABEL} htmlFor="late">Mark scans as late after (optional)</label>
            <input id="late" type="time" value={lateAfter} onChange={(e) => changeLateAfter(e.target.value)} className={INPUT} />
            <p className="mt-1 text-xs text-slate-500">
              For example 08:00. Anyone scanned after this time today is marked present and labelled late. Leave it empty to switch this off.
            </p>
          </div>

          {scanError && <p role="alert" className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{scanError}</p>}

          {scanning ? (
            <div className="mt-4 space-y-3">
              <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full rounded bg-black object-cover" />
              <button type="button" onClick={stopScan} className={`inline-flex items-center gap-2 rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
                <X className="h-4 w-4" /> Stop scanning
              </button>
            </div>
          ) : (
            <button type="button" onClick={startScan} disabled={!date} className={`mt-4 inline-flex items-center gap-2 rounded px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
              <Camera className="h-4 w-4" /> Start scanning
            </button>
          )}

          <form
            className="mt-5 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              markByCode(manualId, 'manual');
              setManualId('');
            }}
          >
            <div className="min-w-[12rem] flex-1">
              <label className={LABEL} htmlFor="manual">Or type a Portal ID</label>
              <input id="manual" value={manualId} onChange={(e) => setManualId(e.target.value)} placeholder="HMC/2026/001" autoCapitalize="none" className={INPUT} />
            </div>
            <button type="submit" disabled={!manualId.trim() || !date} className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-60 ${FOCUS}`}>
              Mark present
            </button>
          </form>

          {scanLog.length > 0 && (
            <ul className="mt-4 space-y-1.5 text-sm" aria-live="polite">
              {scanLog.map((l) => (
                <li key={l.key} className={l.ok ? 'text-green-800' : 'text-red-700'}>
                  {l.ok ? 'Done: ' : 'Problem: '}{l.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900">Class register</h2>

          {!cls && <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-6 text-center text-slate-500">Choose a class to see its students.</p>}
          {cls && loadingList && (
            <p className="mt-3 flex items-center gap-2 text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Loading students</p>
          )}
          {cls && !loadingList && students.length === 0 && (
            <p className="mt-3 rounded border border-slate-200 bg-white px-4 py-6 text-center text-slate-500">No students in this class yet.</p>
          )}

          {cls && !loadingList && students.length > 0 && (
            <>
              <p className="mt-2 text-sm text-slate-600">
                Present {count('present') + count('late')} (including {count('late')} late), absent {count('absent')}, not marked {unmarked}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" onClick={markUnmarkedPresent} className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}>
                  Mark all unmarked present
                </button>
                <button type="button" onClick={save} disabled={saving} className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`} style={{ backgroundColor: GREEN }}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save attendance
                </button>
              </div>

              <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded border border-slate-200 bg-white">
                {students.map((s, i) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{i + 1}. {s.full_name || 'No name'}</p>
                      <p className="text-xs text-slate-500">{s.admission_number}</p>
                    </div>
                    <div className="flex gap-2" role="group" aria-label={`Attendance for ${s.full_name || 'student'}`}>
                      <button
                        type="button"
                        aria-pressed={isPresent(s.id)}
                        onClick={() => togglePresent(s.id)}
                        className={`rounded border px-3 py-2 text-xs font-semibold ${
                          isPresent(s.id) ? STATUS_STYLE.present.on : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        } ${FOCUS}`}
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        aria-pressed={marks[s.id] === 'late'}
                        onClick={() => toggleLate(s.id)}
                        className={`rounded border px-3 py-2 text-xs font-semibold ${
                          marks[s.id] === 'late' ? STATUS_STYLE.late.on : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        } ${FOCUS}`}
                      >
                        Late
                      </button>
                      <button
                        type="button"
                        aria-pressed={marks[s.id] === 'absent'}
                        onClick={() => setMark(s.id, 'absent')}
                        className={`rounded border px-3 py-2 text-xs font-semibold ${
                          marks[s.id] === 'absent' ? STATUS_STYLE.absent.on : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        } ${FOCUS}`}
                      >
                        Absent
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
