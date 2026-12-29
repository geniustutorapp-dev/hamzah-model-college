import { supabase } from '@/lib/supabase';

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Forgets any saved account on this device.
export function clearLocalSession() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sb-'))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // storage unavailable
  }
  try {
    sessionStorage.clear();
  } catch {
    // storage unavailable
  }
}

function storedAccessToken(): string | null {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
        const v = JSON.parse(localStorage.getItem(k) || 'null');
        if (v?.access_token) return v.access_token as string;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

// Signs this device out at once and for good.
export function signOutFast() {
  const token = storedAccessToken();

  // 1. Stop the sign-in from being renewed in the background.
  try {
    void supabase.auth.stopAutoRefresh();
  } catch {
    // ignore
  }

  // 2. Tell the server. keepalive lets this finish even after the page changes.
  if (token && SB_URL) {
    try {
      fetch(`${SB_URL}/auth/v1/logout?scope=local`, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` },
      }).catch(() => {});
    } catch {
      // ignore
    }
  }

  // 3. Forget the account on this device right now.
  clearLocalSession();

  // 4. Go to the login page, which will not sign anyone back in.
  window.location.replace('/login?out=1');
}
