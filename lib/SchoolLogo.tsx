import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { supabase } from '@/lib/supabase';

// The logo address is fetched once and shared by every screen.
// It is also kept for the browser tab, so a page that reloads shows the logo straight away.
const KEY = 'hmc_logo_v1';
let cache: string | null | undefined;
let inflight: Promise<string | null> | null = null;

function readStored(): string | null | undefined {
  try {
    const v = sessionStorage.getItem(KEY);
    return v === null ? undefined : v === '' ? null : v;
  } catch {
    return undefined;
  }
}

function store(v: string | null) {
  try {
    sessionStorage.setItem(KEY, v || '');
  } catch {
    // storage unavailable
  }
}

function fetchLogo(): Promise<string | null> {
  if (cache !== undefined) return Promise.resolve(cache);
  if (!inflight) {
    inflight = (async () => {
      try {
        const { data } = await supabase.from('school_settings').select('logo_url').limit(1).maybeSingle();
        cache = (data?.logo_url as string | undefined) || null;
        store(cache);
      } catch {
        cache = null;
      }
      inflight = null;
      return cache ?? null;
    })();
  }
  return inflight;
}

export function useSchoolLogo(): string | null {
  const [logo, setLogo] = useState<string | null>(cache ?? null);
  useEffect(() => {
    let on = true;
    if (cache === undefined) {
      const s = readStored();
      if (s) setLogo(s);
    }
    fetchLogo().then((l) => {
      if (on) setLogo(l);
    });
    return () => {
      on = false;
    };
  }, []);
  return logo;
}

// Shows the uploaded logo, or the graduation cap in a green circle until one is uploaded
export function SchoolMark({ size = 40, color = '#14532d' }: { size?: number; color?: string }) {
  const logo = useSchoolLogo();
  if (logo) {
    return (
      <img
        src={logo}
        alt="School logo"
        style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      />
    );
  }
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        color: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <GraduationCap style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
