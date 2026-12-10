import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import WorkspaceApp from '@/components/workspace/WorkspaceApp';

export const dynamic = 'force-dynamic';

export default async function WorkspacePage() {
  if (!isSupabaseConfigured()) {
    redirect('/login');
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
      user={{ name: fullName, email: user.email ?? '' }}
    />
  );
}
