'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

const MISSING_ENV_MSG =
  'Supabase nao configurado neste ambiente. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY nas Environment Variables da Vercel e faca um Redeploy.';

export interface AuthActionResult {
  error?: string;
  message?: string;
  created?: boolean;
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (
    m.includes('user already registered') ||
    m.includes('already been registered') ||
    m.includes('already exists')
  ) {
    return 'Este e-mail ja possui uma conta cadastrada. Faca login ou clique em "Esqueci minha senha".';
  }
  if (m.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (m.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada e spam).';
  }
  if (m.includes('New password should be different') || m.includes('different from the old password')) {
    return 'A nova senha deve ser diferente da senha atual.';
  }
  if (m.includes('rate limit') || m.includes('security purposes')) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  return message;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  redirect('/workspace');
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const cleanEmail = email.trim().toLowerCase();
  const supabase = await createClient();

  // Best-effort pre-check via RPC if present in DB
  const { data: existsInDb } = await supabase.rpc('check_email_registered', {
    p_email: cleanEmail,
  });
  if (existsInDb === true) {
    return {
      error:
        'Este e-mail ja possui uma conta cadastrada. Faca login ou clique em "Esqueci minha senha".',
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  // Supabase obfuscates existing emails when Confirm Email is ON by returning
  // user.identities = []. Detect this explicitly and block duplicate signups!
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      error:
        'Este e-mail ja possui uma conta cadastrada. Faca login ou clique em "Esqueci minha senha".',
    };
  }

  if (data.session) {
    await supabase.auth.signOut();
  }

  return {
    created: true,
    message: 'Agora você ja pode logar na sua conta! ;)',
  };
}

export async function requestPasswordReset(
  email: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    return { error: 'Informe seu e-mail para receber o link de redefinicao.' };
  }

  const hdrs = await headers();
  const origin =
    hdrs.get('origin') ||
    (hdrs.get('x-forwarded-host')
      ? `${hdrs.get('x-forwarded-proto') ?? 'https'}://${hdrs.get('x-forwarded-host')}`
      : 'http://localhost:3000');

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  return {
    message:
      'Enviamos um link de redefinicao de senha para o seu e-mail. Verifique a caixa de entrada e o spam.',
  };
}

export async function updateAccountPassword(
  newPassword: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) return { error: MISSING_ENV_MSG };
  if (newPassword.trim().length < 8) {
    return { error: 'A nova senha deve ter pelo menos 8 caracteres.' };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) return { error: translateAuthError(error.message) };
  return { message: 'Senha redefinida com sucesso.' };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
