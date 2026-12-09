'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { TaskArea, TaskItem, TaskStatus } from '@/types/workspace';

export interface SaveTaskPayload {
  id?: string;
  area: TaskArea;
  title: string;
  deadline: string;
  category: string;
  notes: string;
  meta?: string;
  subitems?: string[];
}

export async function createTaskAction(
  payload: SaveTaskPayload
): Promise<{ data?: TaskItem; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  // Enforce max 3 items in Pote 1
  if (payload.area === 'pote1') {
    const { count } = await supabase
      .from('tasks')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('area', 'pote1');

    if ((count ?? 0) >= 3) {
      return {
        error:
          'Regra do Pote 1: maximo de 3 acoes ativas. Conclua ou remova uma antes de adicionar.',
      };
    }
  }

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      user_id: user.id,
      area: payload.area,
      title: payload.title.trim(),
      deadline: payload.deadline.trim(),
      category: payload.category.trim(),
      status: 'pending',
      notes: payload.notes.trim(),
      meta: payload.meta?.trim() ?? '',
      sort_order: 0,
    })
    .select('*')
    .single();

  if (error || !task) {
    return { error: error?.message ?? 'Erro ao criar tarefa.' };
  }

  let createdSubitems: TaskItem['subitems'] = [];
  if (payload.area === 'trabalho') {
    const lines = (payload.subitems ?? []).map((s) => s.trim()).filter(Boolean);
    const finalLines = lines.length > 0 ? lines : [task.title];

    const { data: subs } = await supabase
      .from('task_subitems')
      .insert(
        finalLines.map((text, idx) => ({
          task_id: task.id,
          user_id: user.id,
          text,
          done: false,
          sort_order: idx + 1,
        }))
      )
      .select('id, task_id, text, done, sort_order');

    createdSubitems = subs ?? [];
  }

  revalidatePath('/workspace');
  return {
    data: {
      id: task.id,
      area: task.area,
      title: task.title,
      deadline: task.deadline,
      category: task.category,
      status: task.status,
      notes: task.notes,
      meta: task.meta,
      sort_order: task.sort_order,
      subitems: createdSubitems,
    },
  };
}

export async function updateWorkTaskAction(
  payload: SaveTaskPayload & { id: string }
): Promise<{ data?: TaskItem; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { data: existingSubs } = await supabase
    .from('task_subitems')
    .select('text, done')
    .eq('task_id', payload.id)
    .eq('user_id', user.id);

  const doneMap = new Map<string, boolean>();
  (existingSubs ?? []).forEach((s) => doneMap.set(s.text, s.done));

  const { data: task, error } = await supabase
    .from('tasks')
    .update({
      title: payload.title.trim(),
      deadline: payload.deadline.trim(),
      category: payload.category.trim(),
      notes: payload.notes.trim(),
    })
    .eq('id', payload.id)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !task) {
    return { error: error?.message ?? 'Erro ao atualizar tarefa.' };
  }

  await supabase
    .from('task_subitems')
    .delete()
    .eq('task_id', payload.id)
    .eq('user_id', user.id);

  const lines = (payload.subitems ?? []).map((s) => s.trim()).filter(Boolean);
  const finalLines = lines.length > 0 ? lines : [task.title];

  const { data: newSubs } = await supabase
    .from('task_subitems')
    .insert(
      finalLines.map((text, idx) => ({
        task_id: task.id,
        user_id: user.id,
        text,
        done: doneMap.get(text) ?? false,
        sort_order: idx + 1,
      }))
    )
    .select('id, task_id, text, done, sort_order');

  revalidatePath('/workspace');
  return {
    data: {
      id: task.id,
      area: task.area,
      title: task.title,
      deadline: task.deadline,
      category: task.category,
      status: task.status,
      notes: task.notes,
      meta: task.meta,
      sort_order: task.sort_order,
      subitems: newSubs ?? [],
    },
  };
}

export async function updateTaskStatusAction(
  taskId: string,
  status: TaskStatus,
  syncSubitems = false
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', taskId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  if (syncSubitems) {
    await supabase
      .from('task_subitems')
      .update({ done: status === 'completed' })
      .eq('task_id', taskId)
      .eq('user_id', user.id);
  }

  revalidatePath('/workspace');
  return {};
}

export async function toggleSubitemAction(
  subitemId: string,
  taskId: string,
  done: boolean
): Promise<{ nextStatus?: TaskStatus; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('task_subitems')
    .update({ done })
    .eq('id', subitemId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  const { data: subs } = await supabase
    .from('task_subitems')
    .select('done')
    .eq('task_id', taskId)
    .eq('user_id', user.id);

  const list = subs ?? [];
  const allDone = list.length > 0 && list.every((s) => s.done);
  const someDone = list.some((s) => s.done);
  const nextStatus: TaskStatus = allDone
    ? 'completed'
    : someDone
      ? 'in-progress'
      : 'pending';

  await supabase
    .from('tasks')
    .update({ status: nextStatus })
    .eq('id', taskId)
    .eq('user_id', user.id);

  revalidatePath('/workspace');
  return { nextStatus };
}

export async function deleteTaskAction(
  taskId: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/workspace');
  return {};
}

export async function resetRitualAction(): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('tasks')
    .update({ status: 'pending' })
    .eq('user_id', user.id)
    .eq('area', 'ritual');

  if (error) return { error: error.message };

  revalidatePath('/workspace');
  return {};
}

export async function resetWorkspaceDataAction(): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  await supabase.from('task_subitems').delete().eq('user_id', user.id);
  await supabase.from('tasks').delete().eq('user_id', user.id);
  await supabase.from('vision_items').delete().eq('user_id', user.id);
  await supabase.from('client_vault').delete().eq('user_id', user.id);
  await supabase
    .from('profiles')
    .update({ vault_seeded: false })
    .eq('id', user.id);

  const fullName =
    (user.user_metadata?.full_name as string | undefined) ?? 'Karol Menezes';

  await supabase.rpc('seed_user_workspace', {
    p_user_id: user.id,
    p_email: user.email ?? '',
    p_full_name: fullName,
  });

  revalidatePath('/workspace');
  return {};
}
