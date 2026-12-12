import LoginForm from '@/components/LoginForm';
import { isSupabaseConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; error?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const initialMode = params?.mode === 'forgot' ? 'forgot' : 'login';
  const initialInfo =
    params?.reset === '1'
      ? 'Senha redefinida com sucesso! Agora voce ja pode entrar com a nova senha.'
      : null;
  const initialError = params?.error ?? null;

  return (
    <LoginForm
      supabaseConfigured={isSupabaseConfigured()}
      initialMode={initialMode}
      initialInfo={initialInfo}
      initialError={initialError}
    />
  );
}
