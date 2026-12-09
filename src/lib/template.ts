import { addDays, nextMonthDay, nextWeekday } from './dates';
import { newId } from './id';
import type {
  Domain,
  Pot,
  RecurrenceRule,
  RoadmapHorizon,
  ScheduleAnchor,
  Subject,
  SubjectPriority,
  Task,
  TaskStatus,
  TaskSubitem,
  Tone,
  VaultInput,
  VisionGoal,
  VisionPillar,
} from '@/types/workspace';

/**
 * Formato do template opcional (public/templates/workspace-template.json).
 * Datas são relativas ao dia em que o template é carregado.
 */
export interface TemplateDue {
  offset_days?: number;
  month_day?: number;
  weekday?: number;
}

export interface WorkspaceTemplate {
  anchors: Array<Omit<ScheduleAnchor, 'id'>>;
  subjects: Array<{ key: string; name: string; code: string; priority: SubjectPriority; color: Tone; notes: string }>;
  tasks: Array<{
    title: string;
    domain: Domain;
    category?: string;
    notes?: string;
    status?: TaskStatus;
    pot?: Pot | null;
    subject_key?: string;
    due?: TemplateDue;
    due_time?: string;
    recurrence_rule?: RecurrenceRule;
    checklist?: string[];
  }>;
  pillars: Array<{ title: string; tag: string; color: Tone; goals: Array<{ text: string; done?: boolean }> }>;
  milestones: Array<{ horizon: RoadmapHorizon; period_key: string; text: string; done?: boolean }>;
  vault: Array<Omit<VaultInput, 'id'>>;
}

export interface ResolvedTemplate {
  anchors: ScheduleAnchor[];
  subjects: Subject[];
  tasks: Task[];
  subitems: TaskSubitem[];
  pillars: VisionPillar[];
  goals: VisionGoal[];
  vault: VaultInput[];
}

function resolveDue(due: TemplateDue | undefined, today: string): string | null {
  if (!due) return null;
  if (typeof due.month_day === 'number') return nextMonthDay(today, due.month_day);
  if (typeof due.weekday === 'number') return nextWeekday(today, due.weekday);
  if (typeof due.offset_days === 'number') return addDays(today, due.offset_days);
  return null;
}

export function resolveTemplate(tpl: WorkspaceTemplate, today: string, startOrder: number): ResolvedTemplate {
  const now = new Date().toISOString();
  const subjectIds = new Map<string, string>();

  const subjects: Subject[] = (tpl.subjects ?? []).map((s, i) => {
    const id = newId();
    subjectIds.set(s.key, id);
    return { id, name: s.name, code: s.code, priority: s.priority, color: s.color, notes: s.notes, order_index: i };
  });

  const tasks: Task[] = [];
  const subitems: TaskSubitem[] = [];
  (tpl.tasks ?? []).forEach((t, i) => {
    const dueDate = resolveDue(t.due, today);
    const recurrence: RecurrenceRule = dueDate ? t.recurrence_rule ?? 'none' : 'none';
    const status: TaskStatus = recurrence !== 'none' && t.status === 'completed' ? 'pending' : t.status ?? 'pending';
    const id = newId();
    tasks.push({
      id,
      domain: t.domain,
      title: t.title,
      notes: t.notes ?? '',
      category: t.category ?? '',
      status,
      pot: t.pot ?? null,
      due_date: dueDate,
      due_time: t.due_time ?? null,
      recurrence_rule: recurrence,
      completed_occurrences: [],
      order_index: startOrder + i,
      subject_id: t.subject_key ? subjectIds.get(t.subject_key) ?? null : null,
      completed_at: status === 'completed' ? now : null,
      created_at: now,
    });
    (t.checklist ?? []).forEach((text, j) => {
      subitems.push({ id: newId(), task_id: id, text, done: false, order_index: j });
    });
  });

  const pillars: VisionPillar[] = [];
  const goals: VisionGoal[] = [];
  (tpl.pillars ?? []).forEach((p, i) => {
    const id = newId();
    pillars.push({ id, title: p.title, tag: p.tag, color: p.color, order_index: i });
    p.goals.forEach((g, j) => {
      goals.push({ id: newId(), pillar_id: id, horizon: 'pillar', period_key: null, text: g.text, done: Boolean(g.done), order_index: j });
    });
  });
  (tpl.milestones ?? []).forEach((m, i) => {
    goals.push({ id: newId(), pillar_id: null, horizon: m.horizon, period_key: m.period_key, text: m.text, done: Boolean(m.done), order_index: i });
  });

  const anchors: ScheduleAnchor[] = (tpl.anchors ?? []).map((a) => ({ ...a, id: newId() }));

  return { anchors, subjects, tasks, subitems, pillars, goals, vault: tpl.vault ?? [] };
}
