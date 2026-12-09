'use client';

import { createClient } from '@/lib/supabase/client';
import {
  deleteVaultEntry,
  listVaultEntries,
  revealVaultPassword,
  saveVaultEntries,
} from '@/app/actions/vault';
import type {
  ActionResult,
  AvatarStyle,
  ScheduleAnchor,
  Subject,
  TableName,
  Task,
  TaskSubitem,
  ThemeMode,
  UserProfile,
  VisionGoal,
  VisionPillar,
} from '@/types/workspace';
import type { WorkspaceRepository } from './types';

const COLUMNS: Record<TableName, string> = {
  tasks:
    'id, domain, title, notes, category, status, pot, due_date, due_time, recurrence_rule, completed_occurrences, order_index, subject_id, completed_at, created_at',
  task_subitems: 'id, task_id, text, done, order_index',
  schedule_anchors: 'id, weekday, start_time, end_time, title, domain, tone, notes',
  subjects: 'id, name, code, priority, color, notes, order_index',
  vision_pillars: 'id, title, tag, color, order_index',
  vision_goals: 'id, pillar_id, horizon, period_key, text, done, order_index',
};

const ORDER_BY: Record<TableName, string> = {
  tasks: 'order_index',
  task_subitems: 'order_index',
  schedule_anchors: 'start_time',
  subjects: 'order_index',
  vision_pillars: 'order_index',
  vision_goals: 'order_index',
};

function unwrap<T>(res: ActionResult<T>): T {
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

export function createSupabaseRepository(): WorkspaceRepository {
  const supabase = createClient();
  let cachedUserId: string | null = null;

  async function getUserId(): Promise<string> {
    if (cachedUserId) return cachedUserId;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error('Sessao expirada. Faca login novamente.');
    cachedUserId = data.user.id;
    return cachedUserId;
  }

  async function select<T>(table: TableName): Promise<T[]> {
    const { data, error } = await supabase
      .from(table)
      .select(COLUMNS[table])
      .order(ORDER_BY[table], { ascending: true });
    if (error) throw new Error(`${table}: ${error.message}`);
    return (data ?? []) as unknown as T[];
  }

  return {
    mode: 'supabase',

    async loadAll(fallbackUser) {
      const userId = await getUserId();
      const [profileRes, tasks, subitems, anchors, subjects, pillars, goals, vault] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('full_name, email, username, avatar, theme, default_focus_minutes, total_focused_minutes')
            .eq('id', userId)
            .maybeSingle(),
          select<Task>('tasks'),
          select<TaskSubitem>('task_subitems'),
          select<ScheduleAnchor>('schedule_anchors'),
          select<Subject>('subjects'),
          select<VisionPillar>('vision_pillars'),
          select<VisionGoal>('vision_goals'),
          listVaultEntries(),
        ]);

      const raw = profileRes.data;
      const profile: UserProfile = {
        full_name: raw?.full_name || fallbackUser.name,
        email: raw?.email || fallbackUser.email,
        username: raw?.username ?? '',
        avatar: (raw?.avatar as AvatarStyle) || 'initials',
        theme: (raw?.theme as ThemeMode) === 'dark' ? 'dark' : 'light',
        default_focus_minutes:
          typeof raw?.default_focus_minutes === 'number' ? raw.default_focus_minutes : 30,
        total_focused_minutes:
          typeof raw?.total_focused_minutes === 'number' ? raw.total_focused_minutes : 0,
      };

      return {
        profile,
        tasks: tasks.map((t) => ({ ...t, completed_occurrences: t.completed_occurrences ?? [] })),
        subitems,
        anchors,
        subjects,
        pillars,
        goals,
        vault: unwrap(vault),
      };
    },

    async saveProfile(patch) {
      const userId = await getUserId();
      const cleanPatch: Record<string, unknown> = { id: userId };
      if (patch.full_name !== undefined) cleanPatch.full_name = patch.full_name.trim();
      if (patch.username !== undefined) {
        cleanPatch.username = patch.username.trim().replace(/^@+/, '') || null;
      }
      if (patch.avatar !== undefined) cleanPatch.avatar = patch.avatar;
      if (patch.theme !== undefined) cleanPatch.theme = patch.theme;
      if (patch.default_focus_minutes !== undefined) {
        cleanPatch.default_focus_minutes = Math.min(120, Math.max(15, Math.round(patch.default_focus_minutes)));
      }
      if (patch.total_focused_minutes !== undefined) {
        cleanPatch.total_focused_minutes = Math.max(0, Math.round(patch.total_focused_minutes));
      }

      const { error } = await supabase.from('profiles').upsert(cleanPatch);
      if (error) throw new Error(error.message);
    },

    async upsert(table, rows) {
      if (!rows.length) return;
      const userId = await getUserId();
      const payload = rows.map((row) => ({ ...row, user_id: userId }));
      const { error } = await supabase.from(table).upsert(payload);
      if (error) throw new Error(error.message);
    },

    async remove(table, ids) {
      if (!ids.length) return;
      const { error } = await supabase.from(table).delete().in('id', ids);
      if (error) throw new Error(error.message);
    },

    async saveVault(inputs) {
      return unwrap(await saveVaultEntries(inputs));
    },

    async deleteVault(id) {
      unwrap(await deleteVaultEntry(id));
    },

    async revealVault(id) {
      return unwrap(await revealVaultPassword(id));
    },

    async clearAllLocal() {
      // Clears local browser caches if any exist
      if (typeof window !== 'undefined') {
        Object.keys(localStorage)
          .filter((k) => k.startsWith('worKspace:'))
          .forEach((k) => localStorage.removeItem(k));
      }
    },
  };
}
