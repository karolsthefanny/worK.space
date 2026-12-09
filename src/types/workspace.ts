export type Domain = 'academic' | 'work' | 'personal';
export type BoardDomain = Domain | 'all';
export type TaskStatus = 'pending' | 'in-progress' | 'completed';
export type Pot = 'must_do' | 'microdose' | 'parking';
export type RecurrenceRule = 'none' | 'weekly' | 'monthly_day';
export type Tone = 'lilac' | 'pink' | 'cyan' | 'amber' | 'emerald' | 'slate';
export type SubjectPriority = 'low' | 'medium' | 'high' | 'critical';
export type VisionHorizon = 'pillar' | 'semester' | 'quarter' | 'month';
export type RoadmapHorizon = Exclude<VisionHorizon, 'pillar'>;
export type RepositoryMode = 'supabase' | 'local';

export interface Task {
  id: string;
  domain: Domain;
  title: string;
  notes: string;
  category: string;
  status: TaskStatus;
  pot: Pot | null;
  /** Data real ISO (YYYY-MM-DD). Para recorrentes, é a data inicial (âncora). */
  due_date: string | null;
  due_time: string | null;
  recurrence_rule: RecurrenceRule;
  /** Ocorrências concluídas (somente tarefas recorrentes). */
  completed_occurrences: string[];
  order_index: number;
  subject_id: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TaskSubitem {
  id: string;
  task_id: string;
  text: string;
  done: boolean;
  order_index: number;
}

export interface ScheduleAnchor {
  id: string;
  /** 1 = segunda ... 7 = domingo */
  weekday: number;
  start_time: string;
  end_time: string;
  title: string;
  domain: Domain;
  tone: Tone;
  notes: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  priority: SubjectPriority;
  color: Tone;
  notes: string;
  order_index: number;
}

export interface VisionPillar {
  id: string;
  title: string;
  tag: string;
  color: Tone;
  order_index: number;
}

export interface VisionGoal {
  id: string;
  pillar_id: string | null;
  horizon: VisionHorizon;
  period_key: string | null;
  text: string;
  done: boolean;
  order_index: number;
}

/** Registro do cofre seguro para o cliente: nunca contém a senha. */
export interface VaultEntry {
  id: string;
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  purpose: string;
  has_password: boolean;
}

export interface VaultInput {
  id?: string;
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  purpose: string;
  /** Senha em texto puro (criptografada antes de persistir). Vazio = manter. */
  password: string;
  clearPassword?: boolean;
}

export type ThemeMode = 'light' | 'dark';
export type AvatarStyle =
  | 'initials'
  | 'sparkles'
  | 'star'
  | 'terminal'
  | 'cpu'
  | 'moon'
  | 'flower';

export interface UserProfile {
  full_name: string;
  email: string;
  username: string;
  avatar: AvatarStyle;
  theme: ThemeMode;
  default_focus_minutes: number;
  total_focused_minutes: number;
}

export interface WorkspaceSnapshot {
  profile: UserProfile;
  tasks: Task[];
  subitems: TaskSubitem[];
  anchors: ScheduleAnchor[];
  subjects: Subject[];
  pillars: VisionPillar[];
  goals: VisionGoal[];
  vault: VaultEntry[];
}

export type TableName =
  | 'tasks'
  | 'task_subitems'
  | 'schedule_anchors'
  | 'subjects'
  | 'vision_pillars'
  | 'vision_goals';

export type EditableTable = Exclude<TableName, 'tasks' | 'task_subitems'>;

export interface TableRowMap {
  tasks: Task;
  task_subitems: TaskSubitem;
  schedule_anchors: ScheduleAnchor;
  subjects: Subject;
  vision_pillars: VisionPillar;
  vision_goals: VisionGoal;
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };
