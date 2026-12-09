'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { VisionItem, VisionKind } from '@/types/workspace';

export async function toggleVisionItemAction(
  itemId: string,
  done: boolean
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { error } = await supabase
    .from('vision_items')
    .update({ done })
    .eq('id', itemId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/workspace');
  return {};
}

export async function createVisionItemAction(input: {
  kind: VisionKind;
  group_key: string;
  group_title: string;
  group_badge: string;
  group_color: string;
  text: string;
}): Promise<{ data?: VisionItem; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Nao autenticado.' };

  const { data, error } = await supabase
    .from('vision_items')
    .insert({
      user_id: user.id,
      kind: input.kind,
      group_key: input.group_key,
      group_title: input.group_title,
      group_badge: input.group_badge,
      group_color: input.group_color,
      text: input.text.trim(),
      done: false,
      sort_order: 99,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Erro ao adicionar meta.' };
  }

  revalidatePath('/workspace');
  return {
    data: {
      id: data.id,
      kind: data.kind,
      group_key: data.group_key,
      group_title: data.group_title,
      group_badge: data.group_badge,
      group_color: data.group_color,
      text: data.text,
      done: data.done,
      sort_order: data.sort_order,
    },
  };
}
