import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  const cookieStore = await cookies();

  // Fire Supabase sign-out without blocking cookie deletion if network is slow
  try {
    const supabase = await createClient();
    await Promise.race([
      supabase.auth.signOut(),
      new Promise((resolve) => setTimeout(resolve, 400)),
    ]);
  } catch {
    // ignore; we explicitly wipe all sb-* auth cookies below
  }

  const response = NextResponse.json({ ok: true });
  for (const c of cookieStore.getAll()) {
    if (c.name.startsWith('sb-')) {
      cookieStore.delete(c.name);
      response.cookies.delete(c.name);
    }
  }

  return response;
}
