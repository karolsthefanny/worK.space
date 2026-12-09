'use client';

import { newId } from '@/lib/id';
import type { TableName, UserProfile, VaultEntry, WorkspaceSnapshot } from '@/types/workspace';
import type { WorkspaceRepository } from './types';

const PREFIX = 'worKspace:v2:';
const VAULT_TABLE = 'client_vault';
const PROFILE_KEY = `${PREFIX}profile`;
const VAULT_KEY_STORAGE = `${PREFIX}vault-key`;

interface LocalVaultRecord extends Omit<VaultEntry, 'has_password'> {
  encrypted_password: string | null;
}

function read<T>(table: string): T[] {
  try {
    const raw = localStorage.getItem(PREFIX + table);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(table: string, rows: T[]): void {
  localStorage.setItem(PREFIX + table, JSON.stringify(rows));
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => {
    s += String.fromCharCode(b);
  });
  return btoa(s);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}

function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Criptografia local indisponivel: abra via http://localhost ou HTTPS.');
  }
  return globalThis.crypto.subtle;
}

async function getKey(): Promise<CryptoKey> {
  const stored = localStorage.getItem(VAULT_KEY_STORAGE);
  if (stored) {
    return subtle().importKey('raw', fromBase64(stored), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  const key = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = new Uint8Array(await subtle().exportKey('raw', key));
  localStorage.setItem(VAULT_KEY_STORAGE, toBase64(raw));
  return key;
}

async function encrypt(plain: string): Promise<string> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(
    await subtle().encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain))
  );
  return `v1:${toBase64(iv)}:${toBase64(cipher)}`;
}

async function decrypt(payload: string): Promise<string> {
  const [version, ivB64, dataB64] = payload.split(':');
  if (version !== 'v1' || !ivB64 || !dataB64) throw new Error('Formato de senha invalido.');
  const key = await getKey();
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(ivB64) }, key, fromBase64(dataB64));
  return new TextDecoder().decode(plain);
}

function toEntry(r: LocalVaultRecord): VaultEntry {
  const { encrypted_password, ...rest } = r;
  return { ...rest, has_password: Boolean(encrypted_password) };
}

export function createLocalRepository(): WorkspaceRepository {
  return {
    mode: 'local',

    async loadAll(fallbackUser): Promise<WorkspaceSnapshot> {
      let profile: UserProfile = {
        full_name: fallbackUser.name,
        email: fallbackUser.email,
        username: '',
        avatar: 'initials',
        theme: 'light',
        default_focus_minutes: 30,
        total_focused_minutes: 0,
      };
      try {
        const raw = localStorage.getItem(PROFILE_KEY);
        if (raw) {
          profile = { ...profile, ...(JSON.parse(raw) as Partial<UserProfile>) };
        }
      } catch {
        // ignore
      }

      return {
        profile,
        tasks: read('tasks'),
        subitems: read('task_subitems'),
        anchors: read('schedule_anchors'),
        subjects: read('subjects'),
        pillars: read('vision_pillars'),
        goals: read('vision_goals'),
        vault: read<LocalVaultRecord>(VAULT_TABLE)
          .map(toEntry)
          .sort((a, b) => a.client_name.localeCompare(b.client_name)),
      };
    },

    async saveProfile(patch) {
      let current: Partial<UserProfile> = {};
      try {
        const raw = localStorage.getItem(PROFILE_KEY);
        if (raw) current = JSON.parse(raw) as Partial<UserProfile>;
      } catch {
        // ignore
      }
      const next = { ...current, ...patch };
      if (next.username) next.username = next.username.trim().replace(/^@+/, '');
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    },

    async upsert(table, rows) {
      if (!rows.length) return;
      const map = new Map(read<{ id: string }>(table).map((r) => [r.id, r]));
      (rows as Array<{ id: string }>).forEach((r) => map.set(r.id, r));
      write(table, Array.from(map.values()));
    },

    async remove(table: TableName, ids) {
      const set = new Set(ids);
      write(table, read<{ id: string }>(table).filter((r) => !set.has(r.id)));
      if (table === 'tasks') {
        write('task_subitems', read<{ id: string; task_id: string }>('task_subitems').filter((s) => !set.has(s.task_id)));
      }
      if (table === 'vision_pillars') {
        write('vision_goals', read<{ id: string; pillar_id: string | null }>('vision_goals').filter((g) => !g.pillar_id || !set.has(g.pillar_id)));
      }
      if (table === 'subjects') {
        write(
          'tasks',
          read<{ id: string; subject_id: string | null }>('tasks').map((t) =>
            t.subject_id && set.has(t.subject_id) ? { ...t, subject_id: null } : t
          )
        );
      }
    },

    async saveVault(inputs) {
      const records = read<LocalVaultRecord>(VAULT_TABLE);
      const saved: LocalVaultRecord[] = [];

      for (const input of inputs) {
        const base = {
          client_name: input.client_name.trim(),
          cnpj: input.cnpj.trim(),
          cpf_login: input.cpf_login.trim(),
          access_code: input.access_code.trim(),
          purpose: input.purpose.trim(),
        };
        if (!base.client_name) throw new Error('Informe o nome do cliente.');

        const existingIndex = input.id ? records.findIndex((r) => r.id === input.id) : -1;
        if (existingIndex >= 0) {
          const current = records[existingIndex];
          let encrypted = current.encrypted_password;
          if (input.clearPassword) encrypted = null;
          else if (input.password) encrypted = await encrypt(input.password);
          const next = { ...current, ...base, encrypted_password: encrypted };
          records[existingIndex] = next;
          saved.push(next);
        } else {
          const next: LocalVaultRecord = {
            id: newId(),
            ...base,
            encrypted_password: input.password ? await encrypt(input.password) : null,
          };
          records.push(next);
          saved.push(next);
        }
      }

      write(VAULT_TABLE, records);
      return saved.map(toEntry);
    },

    async deleteVault(id) {
      write(VAULT_TABLE, read<LocalVaultRecord>(VAULT_TABLE).filter((r) => r.id !== id));
    },

    async revealVault(id) {
      const record = read<LocalVaultRecord>(VAULT_TABLE).find((r) => r.id === id);
      if (!record?.encrypted_password) throw new Error('Esta credencial nao possui senha salva.');
      return decrypt(record.encrypted_password);
    },

    async clearAllLocal() {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIX) || k.startsWith('worKspace:'))
        .forEach((k) => localStorage.removeItem(k));
    },
  };
}
