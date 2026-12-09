/**
 * Indica se o Supabase está configurado. Sem ele, o worK.space roda em
 * modo local (localStorage) com as mesmas funcionalidades.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}
