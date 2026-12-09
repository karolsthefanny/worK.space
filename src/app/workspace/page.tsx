import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import WorkspaceApp from '@/components/workspace/WorkspaceApp';

export const dynamic = 'force-dynamic';

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const forceLocal = params?.mode === 'local' || !isSupabaseConfigured();

  if (forceLocal) {
    return (
      <WorkspaceApp
        mode="local"
        user={{ name: 'Modo Local', email: 'local@work.space' }}
      />
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Usuario';

  return (
    <WorkspaceApp
      mode="supabase"
      user={{ name: fullName, email: user.email ?? '' }}
    />
  );
}
