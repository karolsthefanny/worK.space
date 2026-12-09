'use client';

import { Sparkles, Star, Terminal, Cpu, Moon, Flower2 } from 'lucide-react';
import type { AvatarStyle } from '@/types/workspace';

export const AVATAR_OPTIONS: Array<{ key: AvatarStyle; label: string }> = [
  { key: 'initials', label: 'Iniciais' },
  { key: 'sparkles', label: 'Sparkles' },
  { key: 'star', label: 'Estrela' },
  { key: 'terminal', label: 'Terminal' },
  { key: 'cpu', label: 'Chip Y2K' },
  { key: 'moon', label: 'Lua' },
  { key: 'flower', label: 'Flor' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'K';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AvatarBadge({
  avatar,
  name,
  size = 'sm',
}: {
  avatar: AvatarStyle;
  name: string;
  size?: 'sm' | 'lg';
}) {
  const dims = size === 'lg' ? 'w-14 h-14 text-base' : 'w-8 h-8 text-xs';
  const iconSize = size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';

  return (
    <div
      className={`${dims} rounded-xl bg-gradient-to-tr from-y2k-pinkSoft via-y2k-lilacSoft to-y2k-cyanSoft border border-y2k-border flex items-center justify-center font-display font-bold text-y2k-ink shrink-0 shadow-xs`}
    >
      {avatar === 'initials' && <span>{getInitials(name)}</span>}
      {avatar === 'sparkles' && <Sparkles className={iconSize} />}
      {avatar === 'star' && <Star className={iconSize} />}
      {avatar === 'terminal' && <Terminal className={iconSize} />}
      {avatar === 'cpu' && <Cpu className={iconSize} />}
      {avatar === 'moon' && <Moon className={iconSize} />}
      {avatar === 'flower' && <Flower2 className={iconSize} />}
    </div>
  );
}
