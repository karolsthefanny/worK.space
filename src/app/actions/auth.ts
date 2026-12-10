'use server';

import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

const MISSING_ENV_MSG =
  'Supabase nao configurado neste ambiente. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY nas Environment Variables da Vercel e faca um Redeploy.';

export interface AuthActionResult {
  error?: string;
  message?: string;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { error: error.message };
  }

  redirect('/workspace');
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim() || 'Karol Menezes',
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    redirect('/workspace');
  }

  return {
    message:
      'Conta criada com sucesso. Verifique seu e-mail para confirmar o acesso ou faca login.',
  };
}

export async function signInAsDemo(): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const demoEmail = process.env.DEMO_USER_EMAIL?.trim();
  const demoPassword = process.env.DEMO_USER_PASSWORD?.trim();

  if (!demoEmail || !demoPassword) {
    return {
      error:
        'Credenciais Demo nao configuradas. Defina DEMO_USER_EMAIL e DEMO_USER_PASSWORD no arquivo .env.local.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: demoEmail,
    password: demoPassword,
  });

  if (error) {
    // Attempt to auto-provision demo user if it has not been created yet
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp(
      {
        email: demoEmail,
        password: demoPassword,
        options: {
          data: { full_name: 'Karol Menezes (Demo)' },
        },
      }
    );

    if (signUpError) {
      return {
        error: `Nao foi possivel autenticar a Conta Demo: ${error.message}`,
      };
    }

    if (signUpData.session) {
      redirect('/workspace');
    }

    return {
      error:
        'Conta Demo criada no Supabase Auth. Desative a confirmacao de e-mail para a conta demo ou confirme o e-mail no painel do Supabase.',
    };
  }

  redirect('/workspace');
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
