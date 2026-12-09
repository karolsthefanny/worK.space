import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  DEFAULT_WEEKLY_SCHEDULE,
  ensureUserWorkspaceSeeded,
} from '@/lib/seed';
import WorkspaceShell from '@/components/workspace/WorkspaceShell';
import type {
  ClientVaultSafeItem,
  Profile,
  TaskItem,
  TaskSubitem,
  VisionItem,
  WeeklyScheduleDay,
  WorkspaceData,
} from '@/types/workspace';

export const dynamic = 'force-dynamic';

export default async function WorkspacePage() {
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
    'Karol Menezes';

  await ensureUserWorkspaceSeeded(
    supabase,
    user.id,
    user.email ?? null,
    fullName
  );

  const [profileRes, tasksRes, subitemsRes, vaultRes, visionRes] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, full_name, weekly_schedule, vault_seeded')
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('task_subitems')
        .select('id, task_id, text, done, sort_order')
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('client_vault')
        .select(
          'id, client_name, cnpj, cpf_login, access_code, encrypted_password, purpose'
        )
        .eq('user_id', user.id)
        .order('client_name', { ascending: true }),
      supabase
        .from('vision_items')
        .select('*')
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true }),
    ]);

  const rawProfile = profileRes.data;
  const schedule =
    Array.isArray(rawProfile?.weekly_schedule) &&
    rawProfile.weekly_schedule.length > 0
      ? (rawProfile.weekly_schedule as WeeklyScheduleDay[])
      : DEFAULT_WEEKLY_SCHEDULE;

  const profile: Profile = {
    id: user.id,
    email: rawProfile?.email ?? user.email ?? null,
    full_name: rawProfile?.full_name ?? fullName,
    weekly_schedule: schedule,
    vault_seeded: Boolean(rawProfile?.vault_seeded),
  };

  const subsByTask = new Map<string, TaskSubitem[]>();
  (subitemsRes.data ?? []).forEach((s) => {
    const list = subsByTask.get(s.task_id) ?? [];
    list.push({
      id: s.id,
      task_id: s.task_id,
      text: s.text,
      done: s.done,
      sort_order: s.sort_order,
    });
    subsByTask.set(s.task_id, list);
  });

  const allTasks: TaskItem[] = (tasksRes.data ?? []).map((t) => ({
    id: t.id,
    area: t.area,
    title: t.title,
    deadline: t.deadline ?? '',
    category: t.category ?? '',
    status: t.status,
    notes: t.notes ?? '',
    meta: t.meta ?? '',
    sort_order: t.sort_order ?? 0,
    subitems: subsByTask.get(t.id) ?? [],
  }));

  // Never send encrypted_password or plaintext password in initial payload
  const safeVault: ClientVaultSafeItem[] = (vaultRes.data ?? []).map((v) => ({
    id: v.id,
    client_name: v.client_name,
    cnpj: v.cnpj ?? '',
    cpf_login: v.cpf_login ?? '',
    access_code: v.access_code ?? '',
    has_password: Boolean(v.encrypted_password),
    purpose: v.purpose ?? '',
  }));

  const vision: VisionItem[] = (visionRes.data ?? []).map((v) => ({
    id: v.id,
    kind: v.kind,
    group_key: v.group_key,
    group_title: v.group_title,
    group_badge: v.group_badge ?? '',
    group_color: v.group_color ?? 'lilac',
    text: v.text,
    done: v.done,
    sort_order: v.sort_order ?? 0,
  }));

  const initialData: WorkspaceData = {
    profile,
    pote1: allTasks.filter((t) => t.area === 'pote1'),
    pote3: allTasks.filter((t) => t.area === 'pote3'),
    academico: allTasks.filter((t) => t.area === 'academico'),
    ritual: allTasks.filter((t) => t.area === 'ritual'),
    trabalho: allTasks.filter((t) => t.area === 'trabalho'),
    vault: safeVault,
    vision,
  };

  return <WorkspaceShell initialData={initialData} />;
}
