'use server';

import { createClient } from '@/lib/supabase/server';
import { decryptVaultSecret, encryptVaultSecret } from '@/lib/crypto';
import type { ActionResult, VaultEntry, VaultInput } from '@/types/workspace';

/**
 * Cofre de Clientes (modo Supabase).
 * - A senha é cifrada com AES-256-GCM (VAULT_ENCRYPTION_KEY) antes de ir ao PostgreSQL.
 * - Listagens nunca devolvem a senha nem o texto cifrado ao navegador.
 * - A descriptografia acontece somente sob demanda (revelar/copiar).
 */

const COLUMNS = 'id, client_name, cnpj, cpf_login, access_code, purpose, encrypted_password';

interface VaultRow {
  id: string;
  client_name: string;
  cnpj: string | null;
  cpf_login: string | null;
  access_code: string | null;
  purpose: string | null;
  encrypted_password: string | null;
}

function toEntry(r: VaultRow): VaultEntry {
  return {
    id: r.id,
    client_name: r.client_name,
    cnpj: r.cnpj ?? '',
    cpf_login: r.cpf_login ?? '',
    access_code: r.access_code ?? '',
    purpose: r.purpose ?? '',
    has_password: Boolean(r.encrypted_password),
  };
}

function fail(error: unknown): { ok: false; error: string } {
  return { ok: false, error: error instanceof Error ? error.message : String(error) };
}

async function getContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const MAX = { client_name: 200, cnpj: 40, cpf_login: 120, access_code: 120, purpose: 300, password: 500 };

function sanitize(input: VaultInput) {
  const base = {
    client_name: input.client_name.trim(),
    cnpj: input.cnpj.trim(),
    cpf_login: input.cpf_login.trim(),
    access_code: input.access_code.trim(),
    purpose: input.purpose.trim(),
  };
  if (!base.client_name) throw new Error('Informe o nome do cliente.');
  (Object.keys(base) as Array<keyof typeof base>).forEach((k) => {
    if (base[k].length > MAX[k]) throw new Error(`Campo ${k} excede o tamanho máximo.`);
  });
  if (input.password.length > MAX.password) throw new Error('Senha excede o tamanho máximo.');
  return base;
}

export async function listVaultEntries(): Promise<ActionResult<VaultEntry[]>> {
  try {
    const { supabase, user } = await getContext();
    if (!user) return { ok: false, error: 'Não autenticado.' };

    const { data, error } = await supabase
      .from('client_vault')
      .select(COLUMNS)
      .eq('user_id', user.id)
      .order('client_name', { ascending: true });

    if (error) return { ok: false, error: `client_vault: ${error.message}` };
    return { ok: true, data: ((data ?? []) as VaultRow[]).map(toEntry) };
  } catch (err) {
    return fail(err);
  }
}

export async function saveVaultEntries(inputs: VaultInput[]): Promise<ActionResult<VaultEntry[]>> {
  try {
    const { supabase, user } = await getContext();
    if (!user) return { ok: false, error: 'Não autenticado.' };
    if (!Array.isArray(inputs) || inputs.length > 500) {
      return { ok: false, error: 'Lote inválido de credenciais.' };
    }

    const saved: VaultEntry[] = [];
    for (const input of inputs) {
      const base = sanitize(input);

      if (input.id) {
        const patch: Record<string, string | null> = { ...base };
        if (input.clearPassword) patch.encrypted_password = null;
        else if (input.password) patch.encrypted_password = encryptVaultSecret(input.password);

        const { data, error } = await supabase
          .from('client_vault')
          .update(patch)
          .eq('id', input.id)
          .eq('user_id', user.id)
          .select(COLUMNS)
          .single();
        if (error || !data) return { ok: false, error: error?.message ?? 'Credencial não encontrada.' };
        saved.push(toEntry(data as VaultRow));
      } else {
        const { data, error } = await supabase
          .from('client_vault')
          .insert({
            ...base,
            user_id: user.id,
            encrypted_password: input.password ? encryptVaultSecret(input.password) : null,
          })
          .select(COLUMNS)
          .single();
        if (error || !data) return { ok: false, error: error?.message ?? 'Erro ao salvar credencial.' };
        saved.push(toEntry(data as VaultRow));
      }
    }

    return { ok: true, data: saved };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteVaultEntry(id: string): Promise<ActionResult<true>> {
  try {
    const { supabase, user } = await getContext();
    if (!user) return { ok: false, error: 'Não autenticado.' };

    const { error } = await supabase.from('client_vault').delete().eq('id', id).eq('user_id', user.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return fail(err);
  }
}

export async function revealVaultPassword(id: string): Promise<ActionResult<string>> {
  try {
    const { supabase, user } = await getContext();
    if (!user) return { ok: false, error: 'Não autenticado.' };

    const { data, error } = await supabase
      .from('client_vault')
      .select('encrypted_password')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !data) return { ok: false, error: 'Credencial não encontrada.' };
    if (!data.encrypted_password) return { ok: false, error: 'Esta credencial não possui senha salva.' };

    return { ok: true, data: decryptVaultSecret(data.encrypted_password as string) };
  } catch (err) {
    return fail(err);
  }
}
