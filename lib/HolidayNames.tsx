'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TYPES = ['Public holiday', "New Year's Day", 'Good Friday', 'Easter Monday', 'Eid al-Fitr', 'Eid al-Adha', 'Mid-term break', "Workers' Day"];

export default function HolidayNames({ cls, week, holidays, locked }: { cls: string; week: number; holidays: number[]; locked: boolean }) {
  const [names, setNames] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    setNames({});
    setMessage('');
    supabase.from('term_info').select('*').maybeSingle().then(async ({ data: t }) => {
      const { data } = await supabase.from('week_registers').select('holiday_names')
        .eq('class_name', cls).eq('week', week)
        .eq('session', t?.session || '').eq('term', t?.term || '').maybeSingle();
      setNames(data?.holiday_names || {});
    });
  }, [cls, week]);

  async function save(day: number) {
    const { error } = await supabase.rpc('name_holiday', { p_class: cls, p_week: week, p_day: day, p_name: names[day] || '' });
    setMessage(error ? error.message : 'Holiday type saved');
  }

  if (holidays.length === 0) return null;

  return (
    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="font-semibold">Type of holiday</p>
      <datalist id="holiday-types">
        {TYPES.map((t) => <option key={t} value={t} />)}
      </datalist>
      {[...holidays].sort().map((d) => (
        <label key={d} className="block">
          {DAYS[d]}
          <input list="holiday-types" disabled={locked} value={names[d] || ''} placeholder="Choose or type"
            onChange={(e) => setNames({ ...names, [d]: e.target.value })} onBlur={() => save(d)}
            className="w-full rounded border border-slate-300 bg-white p-3" />
        </label>
      ))}
      <p className="text-xs">{message}</p>
    </div>
  );
}
