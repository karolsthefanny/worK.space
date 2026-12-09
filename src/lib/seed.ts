import type { SupabaseClient } from '@supabase/supabase-js';
import { encryptVaultSecret } from '@/lib/crypto';
import type { WeeklyScheduleDay } from '@/types/workspace';

export const DEFAULT_WEEKLY_SCHEDULE: WeeklyScheduleDay[] = [
  {
    day: 'Segunda',
    badge: 'OURO',
    highlight: 'amber',
    footer: 'Maior tracao da semana',
    blocks: [
      {
        time: '08h-12h',
        text: 'Trabalho Presencial (Entregas dia 21)',
        tone: 'default',
      },
      {
        time: '12h30-16h',
        text: 'Casa (1h30) + Vitoria rapida Google',
        tone: 'default',
      },
      {
        time: 'Sem aula a noite',
        text: '17h-19h: E-book rascunho | 20h-21h30: Microdose LFC',
        tone: 'amber',
      },
    ],
  },
  {
    day: 'Terca',
    badge: 'UFS FULL',
    highlight: 'default',
    footer: 'Descanso pos-23h30',
    blocks: [
      {
        time: '08h-12h (HO)',
        text: 'Disponivel chefe + 09h30-11h: Microdose LFC',
        tone: 'lilac',
      },
      {
        time: '13h30-22h',
        text: 'Aulas UFS (tarde e noite)',
        tone: 'muted',
      },
      {
        time: '22h-23h30 (Onibus)',
        text: 'Audio NotebookLM no trajeto',
        tone: 'cyan',
      },
    ],
  },
  {
    day: 'Quarta',
    badge: 'NOITE LIVRE',
    highlight: 'default',
    footer: 'Noite produtiva',
    blocks: [
      {
        time: '08h-12h',
        text: 'Trabalho Presencial',
        tone: 'default',
      },
      {
        time: '12h30-18h',
        text: 'Tarde livre: Casa + Pomodoro LFC',
        tone: 'cyan',
      },
      {
        time: '18h30-20h30',
        text: 'Noite Eng. de Dados (teoria)',
        tone: 'lilac',
      },
    ],
  },
  {
    day: 'Quinta',
    badge: 'UFS FULL',
    highlight: 'default',
    footer: 'Chegar e dormir',
    blocks: [
      {
        time: '08h-12h (HO)',
        text: 'Demandas chefe + Post UFS LinkedIn',
        tone: 'lilac',
      },
      {
        time: '13h30-22h',
        text: 'Aulas UFS',
        tone: 'muted',
      },
      {
        time: '22h-23h30 (Onibus)',
        text: 'Audio NotebookLM no fone',
        tone: 'cyan',
      },
    ],
  },
  {
    day: 'Sexta',
    badge: 'SEXTOU',
    highlight: 'default',
    footer: 'Sexta livre',
    blocks: [
      {
        time: '08h-12h',
        text: 'Trabalho (Entrega dia 25)',
        tone: 'default',
      },
      {
        time: '12h30-18h',
        text: 'Tarde: Casa + Simulado LFC',
        tone: 'cyan',
      },
      {
        time: 'Noite Livre',
        text: 'Descanso 100% sem culpa',
        tone: 'emerald',
      },
    ],
  },
  {
    day: 'Sabado',
    badge: 'FDS',
    highlight: 'default',
    footer: 'Equilibrio',
    blocks: [
      {
        time: '10h-13h',
        text: 'Casa e Almoco (~3h)',
        tone: 'muted',
      },
      {
        time: '14h30-18h',
        text: 'Estudo relaxado (Eng. Dados + LFC)',
        tone: 'lilac',
      },
      {
        time: '19h-21h',
        text: 'Jantar com os pais',
        tone: 'pink',
      },
    ],
  },
  {
    day: 'Domingo',
    badge: 'BLINDADO',
    highlight: 'pink',
    footer: 'Recarga total',
    blocks: [
      {
        time: '10h-18h (Quinzenal)',
        text: 'Dia do Namorado blindado',
        tone: 'pink',
      },
      {
        time: '20h-20h15',
        text: 'Ritual Semanal (15 min)',
        tone: 'lilac',
      },
    ],
  },
];

interface SeedVaultEntry {
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  plain_password: string | null;
  purpose: string;
}

export const INITIAL_VAULT_SEED: SeedVaultEntry[] = [
  { client_name: 'Maria Joelma', cnpj: '30.386.885/0001-70', cpf_login: '763.623.105-00', access_code: 'CS: 249552602066', plain_password: null, purpose: 'Parcelamento MEI' },
  { client_name: 'Milson (Jack Pescados)', cnpj: '32.363.049/0001-03', cpf_login: '038.821.625-54', access_code: 'CS: 680586476023', plain_password: null, purpose: 'Parcelamento MEI' },
  { client_name: 'Jose Augusto Dortas', cnpj: '42.728.294/0001-12', cpf_login: '', access_code: '', plain_password: null, purpose: 'e-CAC Parcelamento / PGFN' },
  { client_name: 'Adriane', cnpj: '33.216.351/0001-93', cpf_login: '029.106.395-09', access_code: '', plain_password: '1754209Lr@', purpose: 'e-CAC Parcelamento' },
  { client_name: 'Dayane Rosario', cnpj: '35.241.797/0001-01', cpf_login: '065.618.355-14', access_code: '', plain_password: 'Mel8035?!', purpose: 'Senha GOV Parcelamento' },
  { client_name: 'Icaro', cnpj: '51.288.649/0001-90', cpf_login: '057.533.525-45', access_code: '', plain_password: 'Ic@ro1702', purpose: 'Senha GOV Parcelamento' },
  { client_name: 'Everaldo Jr (JR Conect)', cnpj: '23.249.381/0001-42', cpf_login: '', access_code: '016595304', plain_password: null, purpose: 'PGFN Regularize / Procuracao' },
  { client_name: 'Jislene', cnpj: '20.021.842/0001-37', cpf_login: '057.533.525-45', access_code: '', plain_password: null, purpose: 'Procuracao (sem procuracao no e-CAC)' },
  { client_name: 'Marcelo do Porco', cnpj: '35.575.370/0001-31', cpf_login: '532.836.945-91', access_code: 'Proc: 13621767', plain_password: null, purpose: 'Parcelamento MEI' },
  { client_name: 'Irma Ana / Brigido Corretora', cnpj: '07.040.854/0001-40', cpf_login: '000.959.685-20', access_code: '16509381', plain_password: 'Jesusmeusalvador25@', purpose: 'Entrar via e-CAC procuracao CPF' },
  { client_name: 'Aldinete', cnpj: '14.192.360/0001-47', cpf_login: '872.925.485-04', access_code: 'CS: 329269408398', plain_password: null, purpose: 'e-CAC Parcelamento' },
  { client_name: 'Lilyan Evanny', cnpj: '', cpf_login: '048.594.125-24', access_code: '016737067', plain_password: null, purpose: 'Regularize DARF PGFN (procuracao)' },
  { client_name: 'Silvia', cnpj: '', cpf_login: '032.407.575-83', access_code: 'COD: 16701370', plain_password: 'Lojao@2025', purpose: 'Contra Cheque Mensal / Senha GOV' },
  { client_name: 'Silvania (MEI)', cnpj: '03.427.129/0002-50', cpf_login: '01486109519', access_code: 'CEP: 49101389', plain_password: 'Ms800413#', purpose: 'Emissao Semanal (Segundas)' },
  { client_name: 'Camila (MEI)', cnpj: '', cpf_login: '047.223.325-41', access_code: '', plain_password: 'Nin@8813', purpose: 'Emissao 2x ao mes' },
  { client_name: 'Celio Menezes', cnpj: '11.957.466/0001-04', cpf_login: '', access_code: '', plain_password: null, purpose: 'Sulgipe & Petros Seals' },
];

/**
 * Ensures the user's client_vault is seeded with AES-256-GCM encrypted passwords
 * on first workspace load, and invokes the SQL seed function if tasks/vision are missing.
 */
export async function ensureUserWorkspaceSeeded(
  supabase: SupabaseClient,
  userId: string,
  email: string | null,
  fullName: string
): Promise<void> {
  // 1. Check profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, vault_seeded, weekly_schedule')
    .eq('id', userId)
    .maybeSingle();

  // If profile does not exist (e.g. user existed before trigger was installed), call RPC or upsert
  if (!profile) {
    const { error: rpcError } = await supabase.rpc('seed_user_workspace', {
      p_user_id: userId,
      p_email: email ?? '',
      p_full_name: fullName,
    });

    if (rpcError) {
      await supabase.from('profiles').upsert({
        id: userId,
        email,
        full_name: fullName,
        weekly_schedule: DEFAULT_WEEKLY_SCHEDULE,
        vault_seeded: false,
      });
    }
  }

  // 2. Seed client_vault with server-side AES-256-GCM encryption if not seeded yet
  const shouldSeedVault = !profile?.vault_seeded;
  if (shouldSeedVault) {
    const { count } = await supabase
      .from('client_vault')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if ((count ?? 0) === 0) {
      const encryptedRows = INITIAL_VAULT_SEED.map((item) => ({
        user_id: userId,
        client_name: item.client_name,
        cnpj: item.cnpj,
        cpf_login: item.cpf_login,
        access_code: item.access_code,
        encrypted_password: item.plain_password
          ? encryptVaultSecret(item.plain_password)
          : null,
        purpose: item.purpose,
      }));

      await supabase.from('client_vault').insert(encryptedRows);
    }

    await supabase
      .from('profiles')
      .update({ vault_seeded: true })
      .eq('id', userId);
  }
}
