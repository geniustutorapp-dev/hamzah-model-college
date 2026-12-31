'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import HolidayNames from '@/lib/HolidayNames';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const BOX = 'w-full rounded border border-slate-300 bg-white p-3';
const CARD = 'space-y-2 rounded-xl border border-slate-200 bg-white p-4';
const MAIN = 'bg-green-900 text-white';

type Student = { id: string; full_name: string };
type Reg = {
  id: string; class_name: string; session: string; term: string; week: number; students: number; present: number;
  days_open: number; percent: number | null; status: string; comment: string; holidays: number[];
  marks: Record<string, number[]>; holiday_names: Record<string, string>; submitted_by: string; approved_by: string; approved_at: string; signature: string;
};

const day = (v: string) => new Date(v).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric' });

function SignPad({ onSign }: { onSign: (data: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height] as const;
  }

  return (
    <div>
      <p className="text-xs text-slate-500">Sign below with your finger</p>
      <canvas
        ref={ref}
        width={300}
        height={100}
        className="w-full rounded border border-dashed border-slate-400 bg-white"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          drawing.current = true;
          const g = e.currentTarget.getContext('2d');
          g?.beginPath();
          g?.moveTo(...point(e));
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const g = e.currentTarget.getContext('2d');
          g?.lineTo(...point(e));
          g?.stroke();
        }}
        onPointerUp={(e) => {
          drawing.current = false;
          onSign(e.currentTarget.toDataURL());
        }}
      />
      <button type="button" className="text-xs underline" onClick={() => { ref.current?.getContext('2d')?.clearRect(0, 0, 300, 100); onSign(''); }}>
        Clear signature
      </button>
    </div>
  );
}

function Summary({ r }: { r: Reg }) {
  return (
    <>
      <p className="font-semibold">{r.class_name}, Week {r.week} ({r.term}, {r.session})</p>
      <p>Students: {r.students}. Present marks: {r.present}. Days open: {r.days_open}.</p>
      {r.holidays.map((d) => <p key={d}>{DAYS[d]}: {r.holiday_names?.[d] || 'Holiday'}</p>)}
      <p className="text-lg font-semibold text-green-900">{r.percent == null ? 'No school days' : `${r.percent}%`}</p>
      <p className="capitalize">{r.status}{r.submitted_by ? `, by ${r.submitted_by}` : ''}</p>
      {r.comment && <p>Comment: {r.comment}</p>}
      {r.status === 'approved' && (
        <div>
          <p>Approved by {r.approved_by} on {day(r.approved_at)}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={r.signature} alt="Signature" className="h-16" />
        </div>
      )}
    </>
  );
}

export default function RegisterPage() {
  const [role, setRole] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  const [term, setTerm] = useState({ session: '', term: '', week1: '' });
  const [cls, setCls] = useState('');
  const [week, setWeek] = useState(1);
  const [students, setStudents] = useState<Student[]>([]);
  const [marks, setMarks] = useState<Record<string, number[]>>({});
  const [holidays, setHolidays] = useState<number[]>([]);
  const [reg, setReg] = useState<Reg | null>(null);
  const [list, setList] = useState<Reg[]>([]);
  const [signs, setSigns] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  async function loadList() {
    const { data } = await supabase.from('week_registers').select('*').neq('status', 'draft').order('submitted_at', { ascending: false }).limit(60);
    setList((data || []) as Reg[]);
  }

  async function loadWeek(c: string, w: number) {
    if (!c) return;
    const s = await supabase.rpc('class_students', { p_class: c });
    const r = await supabase.from('week_registers').select('*').eq('class_name', c).eq('week', w)
      .eq('session', term.session).eq('term', term.term).maybeSingle();
    const found = r.data as Reg | null;
    setStudents((s.data || []) as Student[]);
    setReg(found);
    setMarks(found?.marks || {});
    setHolidays(found?.holidays || []);
  }

  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return window.location.replace('/login');
      const me = await supabase.from('profiles').select('role').eq('id', id).maybeSingle();
      const t = await supabase.from('term_info').select('*').maybeSingle();
      setTerm({ session: t.data?.session || '', term: t.data?.term || '', week1: t.data?.week1 || '' });
      if (me.data?.role === 'teacher') {
        const mine = await supabase.rpc('my_teaching');
        setClasses(((mine.data || []) as { kind: string; class_name: string }[]).filter((x) => x.kind === 'class').map((x) => x.class_name));
      }
      if (me.data?.role === 'super_admin') loadList();
      setRole(me.data?.role || 'none');
    }
    load();
  }, []);

  useEffect(() => {
    loadWeek(cls, week);
    setMessage('');
  }, [cls, week]);

  const open = [0, 1, 2, 3, 4].filter((d) => !holidays.includes(d));
  const present = students.reduce((sum, s) => sum + (marks[s.id] || []).filter((d) => open.includes(d)).length, 0);
  const percent = students.length && open.length ? ((present * 100) / students.length / open.length).toFixed(1) : '0';
  const locked = reg?.status === 'submitted' || reg?.status === 'approved';
  const flip = (arr: number[], d: number) => (arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d]);

  async function save(submit: boolean) {
    if (submit && !window.confirm('Send to the super admin? You cannot edit it after this.')) return;
    const { error } = await supabase.rpc('save_register', { p_class: cls, p_week: week, p_holidays: holidays, p_marks: marks, p_submit: submit });
    if (error) return setMessage(error.message);
    await loadWeek(cls, week);
    setMessage(submit ? 'Sent for approval' : 'Saved');
  }

  async function review(id: string, ok: boolean) {
    const { error } = await supabase.rpc('review_register', { p_id: id, p_ok: ok, p_signature: signs[id] || '', p_comment: notes[id] || '' });
    setMessage(error ? error.message : 'Done');
    loadList();
  }

  async function saveStart() {
    const { error } = await supabase.from('term_info').update({ week1: term.week1 || null }).eq('id', 1);
    setMessage(error ? error.message : 'Saved');
  }

  if (!role) return <p className="p-6">Loading...</p>;
  if (role !== 'teacher' && role !== 'super_admin') return <p className="p-6">You cannot open this page.</p>;

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm text-slate-900">
      <Link href="/dashboard" className="inline-flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Weekly register</h1>
      {message && <p className="rounded bg-amber-50 p-3">{message}</p>}

      {role === 'super_admin' && (
        <>
          <div className={CARD}>
            <p>Monday of Week 1 this term</p>
            <input type="date" className={BOX} value={term.week1} onChange={(e) => setTerm({ ...term, week1: e.target.value })} />
            <button type="button" onClick={saveStart} className={`rounded px-4 py-2 ${MAIN}`}>Save date</button>
          </div>
          {list.length === 0 && <p>No registers sent yet.</p>}
          {list.map((r) => (
            <div key={r.id} className={CARD}>
              <Summary r={r} />
              {r.status === 'submitted' && (
                <>
                  <SignPad onSign={(d) => setSigns((p) => ({ ...p, [r.id]: d }))} />
                  <input className={BOX} placeholder="Comment (optional)" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => review(r.id, true)} className={`rounded p-2 ${MAIN}`}>Approve</button>
                    <button type="button" onClick={() => review(r.id, false)} className="rounded border border-red-300 p-2 text-red-700">Return</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </>
      )}

      {role === 'teacher' && (
        <>
          {classes.length === 0 && <p>Only class teachers can mark the register.</p>}
          <select className={BOX} value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">Choose class</option>
            {classes.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={BOX} value={week} onChange={(e) => setWeek(Number(e.target.value))}>
            {Array.from({ length: 13 }, (_, i) => <option key={i} value={i + 1}>Week {i + 1}</option>)}
          </select>
          {cls && (
            <>
              {reg && reg.status !== 'draft' && <div className={CARD}><Summary r={reg} /></div>}
              <div className={CARD}>
                <p className="font-semibold">Holidays (tap the day)</p>
                <div className="grid grid-cols-5 gap-1">
                  {DAYS.map((name, d) => (
                    <button key={name} type="button" disabled={locked} onClick={() => setHolidays(flip(holidays, d))}
                      className={`rounded border p-2 ${holidays.includes(d) ? 'border-amber-500 bg-amber-100' : 'border-slate-300'}`}>
                      {name}
                    </button>
                  ))}
                </div>
              </div>
                          
              <HolidayNames cls={cls} week={week} holidays={holidays} locked={locked} />
              {students.map((s) => (
                <div key={s.id} className={CARD}>
                  <p className="font-semibold">{s.full_name}</p>
                  <div className="grid grid-cols-5 gap-1">
                    {DAYS.map((name, d) => {
                      const on = (marks[s.id] || []).includes(d) && !holidays.includes(d);
                      return (
                        <button key={name} type="button" disabled={locked || holidays.includes(d)} aria-pressed={on}
                          onClick={() => setMarks({ ...marks, [s.id]: flip(marks[s.id] || [], d) })}
                          className={`rounded border p-2 disabled:opacity-40 ${on ? 'border-green-800 bg-green-800 text-white' : 'border-slate-300'}`}>
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {!locked && (
                <>
                  <p className="text-center font-semibold">Week attendance: {percent}%</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => save(false)} className="rounded border border-slate-300 p-3">Save</button>
                    <button type="button" onClick={() => save(true)} className={`rounded p-3 ${MAIN}`}>Submit week</button>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
