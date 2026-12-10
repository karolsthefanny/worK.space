import LoginForm from '@/components/LoginForm';
import { isSupabaseConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  return <LoginForm supabaseConfigured={isSupabaseConfigured()} />;
}
