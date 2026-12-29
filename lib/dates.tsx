'use client';

import React, { useEffect, useState } from 'react';

export function longDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const day = Number(get('day'));
  const end = day > 3 && day < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] || 'th';
  return `${get('weekday')} ${day}${end} ${get('month')}, ${get('year')}`;
}

export function Today() {
  const [text, setText] = useState('');
  useEffect(() => {
    setText(longDate(new Date()));
  }, []);
  return <>{text}</>;
}

export function Year() {
  const [year, setYear] = useState('');
  useEffect(() => {
    setYear(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric' }).format(new Date()));
  }, []);
  return <>{year}</>;
}
