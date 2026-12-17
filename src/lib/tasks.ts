import { addDays, isoWeekday, monthDayDate, parseISODate, startOfWeek, toISODate, WEEKDAY_LABELS } from './dates';
import { newId } from './id';
import type {
  BoardDomain,
  Domain,
  Pot,
  RecurrenceRule,
  SubjectPriority,
  Task,
  TaskStatus,
  Tone,
} from '@/types/workspace';

// ----------------------------------------------------------------------------
// Metadados de interface (estrutura, não dados)
// ----------------------------------------------------------------------------
export const DOMAINS: Domain[] = ['academic', 'work', 'personal'];

export const DOMAIN_META: Record<Domain, { label: string; chip: string; dot: string }> = {
  academic: { label: 'Acadêmico', chip: 'bg-y2k-cyanSoft border-y2k-cyan/70', dot: 'bg-y2k-cyan' },
  work: { label: 'Profissional', chip: 'bg-y2k-lilacSoft border-y2k-lilac/80', dot: 'bg-y2k-lilac' },
  personal: { label: 'Pessoal', chip: 'bg-y2k-pinkSoft border-y2k-pink/70', dot: 'bg-y2k-pink' },
};

export const CALENDAR_TITLES: Record<BoardDomain, string> = {
  all: 'Calendário Geral',
  academic: 'Calendário Acadêmico',
  work: 'Calendário Profissional',
  personal: 'Calendário Pessoal',
};

export const STATUS_META: Record<TaskStatus, { label: string }> = {
  pending: { label: 'A Fazer' },
  'in-progress': { label: 'Em Andamento' },
  completed: { label: 'Concluído' },
};

export const POTS: Pot[] = ['must_do', 'microdose', 'parking'];

export const POT_META: Record<Pot, { label: string; short: string; description: string }> = {
  must_do: { label: 'must-do-hoje', short: 'must-do-hoje', description: 'Máximo de 3 ações críticas ativas.' },
  microdose: { label: 'Microdose Diária', short: 'Microdose', description: 'Blocos curtos de 30 minutos, sem surto.' },
  parking: { label: 'Estacionamento', short: 'Estacionar', description: 'Ideias e demandas futuras, sem culpa.' },
};

export const MUST_DO_LIMIT = 3;

export const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  none: 'Data única',
  weekly: 'Semanal (mesmo dia da semana)',
  monthly_day: 'Mensal (mesmo dia do mês)',
};

export const TONES: Tone[] = ['lilac', 'pink', 'cyan', 'amber', 'emerald', 'slate'];

export const TONE_META: Record<Tone, { label: string; block: string; dot: string; chip: string }> = {
  lilac: { label: 'Lilás', block: 'bg-y2k-lilacSoft/80 border-y2k-lilac/60', dot: 'bg-y2k-lilac', chip: 'bg-y2k-lilacSoft border-y2k-lilac/70' },
  pink: { label: 'Rosa bebê', block: 'bg-y2k-pinkSoft/80 border-y2k-pink/60', dot: 'bg-y2k-pink', chip: 'bg-y2k-pinkSoft border-y2k-pink/70' },
  cyan: { label: 'Ciano bebê', block: 'bg-y2k-cyanSoft/80 border-y2k-cyan/70', dot: 'bg-y2k-cyan', chip: 'bg-y2k-cyanSoft border-y2k-cyan/70' },
  amber: { label: 'Ouro', block: 'bg-amber-50 border-amber-300', dot: 'bg-amber-300', chip: 'bg-amber-100 border-amber-300' },
  emerald: { label: 'Verde', block: 'bg-emerald-50 border-emerald-200', dot: 'bg-emerald-400', chip: 'bg-emerald-50 border-emerald-200' },
  slate: { label: 'Neutro', block: 'bg-slate-50 border-slate-200', dot: 'bg-slate-300', chip: 'bg-slate-50 border-slate-200' },
};

export const PRIORITIES: SubjectPriority[] = ['critical', 'high', 'medium', 'low'];

export const PRIORITY_META: Record<SubjectPriority, { label: string; chip: string }> = {
  critical: { label: 'Prioridade altíssima', chip: 'bg-y2k-pinkSoft border-y2k-pink text-y2k-ink' },
  high: { label: 'Prioridade alta', chip: 'bg-amber-50 border-amber-300 text-amber-900' },
  medium: { label: 'Prioridade média', chip: 'bg-y2k-lilacSoft border-y2k-lilac/70 text-y2k-ink' },
  low: { label: 'Prioridade baixa', chip: 'bg-slate-50 border-slate-200 text-y2k-muted' },
};

// ----------------------------------------------------------------------------
// Recorrência e ocorrências
// ----------------------------------------------------------------------------
export function isRecurring(task: Task): boolean {
  return task.recurrence_rule !== 'none' && Boolean(task.due_date);
}

/** Datas em que a tarefa ocorre dentro do intervalo [start, end]. */
export function occurrencesInRange(task: Task, start: string, end: string): string[] {
  const anchor = task.due_date;
  if (!anchor) return [];

  if (task.recurrence_rule === 'none') {
    return anchor >= start && anchor <= end ? [anchor] : [];
  }

  const from = anchor > start ? anchor : start;
  if (from > end) return [];
  const out: string[] = [];

  if (task.recurrence_rule === 'weekly') {
    const weekday = isoWeekday(anchor);
    let d = addDays(from, (weekday - isoWeekday(from) + 7) % 7);
    while (d <= end) {
      out.push(d);
      d = addDays(d, 7);
    }
    return out;
  }

  // monthly_day
  const day = parseISODate(anchor).getDate();
  const cursor = parseISODate(from);
  let year = cursor.getFullYear();
  let month = cursor.getMonth() + 1;
  for (let i = 0; i < 400; i += 1) {
    const candidate = monthDayDate(year, month, day);
    if (candidate > end) break;
    if (candidate >= from) out.push(candidate);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

export function previousOccurrence(task: Task, before: string): string | null {
  if (!isRecurring(task)) return null;
  const list = occurrencesInRange(task, addDays(before, -40), addDays(before, -1));
  return list.length ? list[list.length - 1] : null;
}

export function firstPendingOccurrence(task: Task, from: string): string | null {
  if (!isRecurring(task)) return null;
  let start = from;
  for (let i = 0; i < 24; i += 1) {
    const end = addDays(start, 60);
    const hit = occurrencesInRange(task, start, end).find(
      (d) => !task.completed_occurrences.includes(d)
    );
    if (hit) return hit;
    start = addDays(end, 1);
  }
  return null;
}

export function isOccurrenceDone(task: Task, date: string): boolean {
  return isRecurring(task)
    ? task.completed_occurrences.includes(date)
    : task.status === 'completed';
}

export function recurrenceDescription(rule: RecurrenceRule, dueDate: string | null): string {
  if (!dueDate || rule === 'none') return 'Data única';
  if (rule === 'weekly') {
    const wd = isoWeekday(dueDate);
    const name = WEEKDAY_LABELS[wd - 1].toLowerCase();
    return `${wd >= 6 ? 'Todo' : 'Toda'} ${name}`;
  }
  return `Todo dia ${parseISODate(dueDate).getDate()} do mês`;
}

// ----------------------------------------------------------------------------
// Ciclo de vida (derivado do relógio atual)
// ----------------------------------------------------------------------------
export interface TaskView {
  task: Task;
  /** Data relevante: data única ou ocorrência atual da recorrência. */
  date: string | null;
  done: boolean;
  overdue: boolean;
  /** Concluída e com data passada: sai das visões ativas e vai ao Arquivo. */
  archived: boolean;
  recurring: boolean;
}

export function deriveTaskView(task: Task, today: string): TaskView {
  const weekStart = startOfWeek(today);

  if (!isRecurring(task)) {
    const done = task.status === 'completed';
    const date = task.due_date;
    let archived = false;
    if (done) {
      const completedDay = task.completed_at ? toISODate(new Date(task.completed_at)) : null;
      // Keep tasks completed today or scheduled in the current week visible in Concluido
      if (completedDay && completedDay >= weekStart) {
        archived = false;
      } else if (date) {
        archived = date < weekStart;
      } else if (completedDay) {
        archived = completedDay < weekStart;
      }
    }
    return { task, date, done, overdue: !done && !!date && date < today, archived, recurring: false };
  }

  const completedDay = task.completed_at ? toISODate(new Date(task.completed_at)) : null;
  const weekEnd = addDays(weekStart, 6);
  const weekOccs = occurrencesInRange(task, weekStart, weekEnd);
  const doneThisWeek =
    (weekOccs.length > 0 && weekOccs.every((d) => task.completed_occurrences.includes(d))) ||
    (task.status === 'completed' && Boolean(completedDay && completedDay >= weekStart));

  const prev = previousOccurrence(task, today);
  if (prev && !task.completed_occurrences.includes(prev) && !doneThisWeek) {
    return {
      task,
      date: prev,
      done: false,
      overdue: true,
      archived: false,
      recurring: true,
    };
  }
  return {
    task,
    date: firstPendingOccurrence(task, today),
    done: doneThisWeek,
    overdue: false,
    archived: false,
    recurring: true,
  };
}

export function kanbanStatus(view: TaskView): TaskStatus {
  if (view.recurring) {
    return view.done ? 'completed' : view.task.status === 'in-progress' ? 'in-progress' : 'pending';
  }
  return view.task.status;
}

export function matchesDomain(task: { domain: Domain }, domain: BoardDomain): boolean {
  return domain === 'all' || task.domain === domain;
}

/** Marca/desmarca uma ocorrencia (recorrente) ou a tarefa inteira (data unica). */
export function withOccurrenceDone(task: Task, date: string | null, done: boolean): Task {
  const now = new Date().toISOString();
  if (isRecurring(task) && date) {
    const set = new Set(task.completed_occurrences);
    if (done) set.add(date);
    else set.delete(date);
    return {
      ...task,
      completed_occurrences: Array.from(set).sort(),
      status: done ? 'completed' : 'pending',
      completed_at: done ? now : null,
    };
  }
  return { ...task, status: done ? 'completed' : 'pending', completed_at: done ? now : null };
}

export function compareViews(a: TaskView, b: TaskView): number {
  if (a.task.order_index !== b.task.order_index) return a.task.order_index - b.task.order_index;
  return (a.date ?? '9999').localeCompare(b.date ?? '9999');
}

export function createEmptyTask(defaults: Partial<Task>, orderIndex: number): Task {
  return {
    id: newId(),
    domain: 'personal',
    title: '',
    notes: '',
    category: '',
    status: 'pending',
    pot: null,
    due_date: null,
    due_time: null,
    recurrence_rule: 'none',
    completed_occurrences: [],
    order_index: orderIndex,
    subject_id: null,
    completed_at: null,
    created_at: new Date().toISOString(),
    ...defaults,
  };
}
