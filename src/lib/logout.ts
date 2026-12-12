'use client';

import { createClient } from '@/lib/supabase/client';

/**
 * Fast, single-click logout: clears browser session immediately, wipes server
 * sb-* cookies via /api/auth/logout with a tight timeout, and redirects to /login.
 */
export async function performFastLogout(): Promise<void> {
  try {
    const supabase = createClient();
    // Clear browser storage immediately without waiting on remote revocation
    void supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  } catch {
    // ignore
  }

  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
  } catch {
    // ignore network failure; redirect proceeds regardless
  }

  window.location.replace('/login');
}
