'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

// Wraps every dashboard page.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // The Back button can bring back a frozen copy of an old page, even another person's.
    // Reload it so it is always current.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', onShow);

    // Signed out in another tab? Leave this one too.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') window.location.replace('/login');
    });

    return () => {
      window.removeEventListener('pageshow', onShow);
      sub.subscription.unsubscribe();
    };
  }, []);

  return <>{children}</>;
}
