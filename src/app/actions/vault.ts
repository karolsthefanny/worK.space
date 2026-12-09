'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { decryptVaultSecret, encryptVaultSecret } from '@/lib/crypto';
import type { ClientVaultSafeItem } from '@/types/workspace';

export interface VaultInput {
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  password: string;
  purpose: string;
}

export async function createVaultEntry(
  input: VaultInput
): Promise<{ data?: ClientVaultSafeItem; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const cleanPass = input.password.trim();
  const encryptedPassword = cleanPass ? encryptVaultSecret(cleanPass) : null;

  const { data, error } = await supabase
    .from('client_vault')
    .insert({
      user_id: user.id,
      client_name: input.client_name.trim(),
      cnpj: input.cnpj.trim(),
      cpf_login: input.cpf_login.trim(),
      access_code: input.access_code.trim(),
      encrypted_password: encryptedPassword,
      purpose: input.purpose.trim(),
    })
    .select('id, client_name, cnpj, cpf_login, access_code, encrypted_password, purpose')
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Erro ao salvar credencial no cofre.' };
  }

  revalidatePath('/workspace');

  return {
    data: {
      id: data.id,
      client_name: data.client_name,
      cnpj: data.cnpj,
      cpf_login: data.cpf_login,
      access_code: data.access_code,
      has_password: Boolean(data.encrypted_password),
      purpose: data.purpose,
    },
  };
}

export async function deleteVaultEntry(
  entryId: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('client_vault')
    .delete()
    .eq('id', entryId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/workspace');
  return {};
}

/**
 * Decrypts a single client password on-demand on the server after verifying
 * user authentication and RLS ownership.
 */
export async function revealVaultPassword(
  entryId: string
): Promise<{ password?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { data, error } = await supabase
    .from('client_vault')
    .select('encrypted_password')
    .eq('id', entryId)
    .eq('user_id', user.id)
    .single();

  if (error || !data) {
    return { error: 'Credencial nao encontrada.' };
  }

  if (!data.encrypted_password) {
    return { error: 'Esta credencial nao possui senha cadastrada.' };
  }

  try {
    const plaintext = decryptVaultSecret(data.encrypted_password);
    return { password: plaintext };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Erro ao descriptografar senha.',
    };
  }
}
