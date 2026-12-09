export type TaskArea = 'trabalho' | 'pote1' | 'pote3' | 'academico' | 'ritual';
export type TaskStatus = 'pending' | 'in-progress' | 'completed';
export type VisionKind = 'pillar_goal' | 'semester' | 'quarter' | 'month';

export interface ScheduleBlock {
  time: string;
  text: string;
  tone: 'default' | 'amber' | 'lilac' | 'cyan' | 'muted' | 'emerald' | 'pink';
}

export interface WeeklyScheduleDay {
  day: string;
  badge: string;
  highlight: 'default' | 'amber' | 'pink';
  footer: string;
  blocks: ScheduleBlock[];
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  weekly_schedule: WeeklyScheduleDay[];
  vault_seeded: boolean;
}

export interface TaskSubitem {
  id: string;
  task_id: string;
  text: string;
  done: boolean;
  sort_order: number;
}

export interface TaskItem {
  id: string;
  area: TaskArea;
  title: string;
  deadline: string;
  category: string;
  status: TaskStatus;
  notes: string;
  meta: string;
  sort_order: number;
  subitems: TaskSubitem[];
}

export interface ClientVaultSafeItem {
  id: string;
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  has_password: boolean;
  purpose: string;
}

export interface VisionItem {
  id: string;
  kind: VisionKind;
  group_key: string;
  group_title: string;
  group_badge: string;
  group_color: string;
  text: string;
  done: boolean;
  sort_order: number;
}

export interface WorkspaceData {
  profile: Profile;
  pote1: TaskItem[];
  pote3: TaskItem[];
  academico: TaskItem[];
  ritual: TaskItem[];
  trabalho: TaskItem[];
  vault: ClientVaultSafeItem[];
  vision: VisionItem[];
}
