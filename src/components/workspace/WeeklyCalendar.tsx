'use client';

import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Plus,
  Pencil,
  Trash2,
  Repeat,
  AlertTriangle,
} from 'lucide-react';
import {
  addDays,
  formatDayMonth,
  formatWeekRange,
  relativeDue,
  startOfWeek,
  weekDates,
  WEEKDAY_LABELS,
} from '@/lib/dates';
import {
  DOMAIN_META,
  isOccurrenceDone,
  isRecurring,
  matchesDomain,
  occurrencesInRange,
  TONE_META,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { BoardDomain, ScheduleAnchor, Task } from '@/types/workspace';

interface WeeklyCalendarProps {
  domain: BoardDomain;
  onCreateTask: (defaults: Partial<Task>) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onCreateAnchor: (weekday: number) => void;
  onEditAnchor: (anchor: ScheduleAnchor) => void;
  onDeleteAnchor: (anchor: ScheduleAnchor) => void;
}

export default function WeeklyCalendar({
  domain,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onCreateAnchor,
  onEditAnchor,
  onDeleteAnchor,
}: WeeklyCalendarProps) {
  const { snapshot, today, toggleTaskDone } = useWorkspace();
  const currentWeekStart = startOfWeek(today);
  const [weekStart, setWeekStart] = useState(currentWeekStart);

  const days = useMemo(() => weekDates(weekStart), [weekStart]);
  const weekEnd = days[6];

  const domainAnchors = useMemo(
    () =>
      snapshot.anchors
        .filter((a) => matchesDomain(a, domain))
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [snapshot.anchors, domain]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Array<{ task: Task; date: string; done: boolean }>>();
    days.forEach((d) => map.set(d, []));

    snapshot.tasks
      .filter((t) => matchesDomain(t, domain))
      .forEach((task) => {
        const occs = occurrencesInRange(task, weekStart, weekEnd);
        occs.forEach((date) => {
          const done = isOccurrenceDone(task, date);
          // Hide past completed tasks from active weeks if viewing current/future week
          if (done && date < today && weekStart >= currentWeekStart) return;
          const bucket = map.get(date);
          if (bucket) bucket.push({ task, date, done });
        });
      });

    map.forEach((list) =>
      list.sort((a, b) => (a.task.due_time ?? '99:99').localeCompare(b.task.due_time ?? '99:99'))
    );
    return map;
  }, [snapshot.tasks, domain, days, weekStart, weekEnd, today, currentWeekStart]);

  // Overdue non-completed tasks from before this week
  const overdueTasks = useMemo(() => {
    return snapshot.tasks
      .filter((t) => matchesDomain(t, domain))
      .filter((t) => !isRecurring(t) && t.status !== 'completed' && t.due_date && t.due_date < today)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
  }, [snapshot.tasks, domain, today]);

  const isCurrentWeek = weekStart === currentWeekStart;

  return (
    <div className="space-y-4">
      {/* Calendar Header & Week Navigation */}
      <div className="glass-card rounded-2xl p-4 shadow-retro flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-y2k-ink" />
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Grade Semanal Dinamica
            </h3>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-semibold">
              {formatWeekRange(weekStart)}
            </span>
          </div>
          <p className="text-xs text-y2k-muted mt-0.5">
            Datas reais calculadas pelo relogio atual. Recorrencias semanais e mensais projetadas automaticamente.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-y2k-border hover:bg-y2k-lilacSoft text-xs font-display font-medium text-y2k-ink inline-flex items-center gap-1 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Semana Anterior</span>
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(currentWeekStart)}
            className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold transition ${
              isCurrentWeek
                ? 'bg-y2k-ink text-white shadow-retro'
                : 'bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-pinkSoft'
            }`}
          >
            Semana Atual
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-y2k-border hover:bg-y2k-lilacSoft text-xs font-display font-medium text-y2k-ink inline-flex items-center gap-1 transition"
          >
            <span>Proxima Semana</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overdue Alert Strip */}
      {overdueTasks.length > 0 && (
        <div className="glass-card rounded-2xl p-3.5 border-rose-200 bg-rose-50/75 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              <strong>{overdueTasks.length}</strong>{' '}
              {overdueTasks.length === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'} de datas anteriores aguardando reagendamento ou conclusao.
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {overdueTasks.slice(0, 3).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onEditTask(t)}
                className="font-mono text-[10px] px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-900 hover:bg-rose-100 transition truncate max-w-[180px]"
              >
                {t.title} ({formatDayMonth(t.due_date!)})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 7-Day Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        {days.map((dateIso, idx) => {
          const weekday = idx + 1;
          const isToday = dateIso === today;
          const isPast = dateIso < today;
          const dayAnchors = domainAnchors.filter((a) => a.weekday === weekday);
          const dayTasks = tasksByDate.get(dateIso) ?? [];

          return (
            <div
              key={dateIso}
              className={`rounded-2xl border p-3 flex flex-col justify-between min-h-[260px] transition ${
                isToday
                  ? 'bg-gradient-to-b from-y2k-pinkSoft/80 via-white to-y2k-cyanSoft/50 border-y2k-ink/40 shadow-retro-pink'
                  : isPast
                    ? 'bg-white/65 border-y2k-border/80'
                    : 'bg-white/85 border-y2k-border'
              }`}
            >
              <div>
                {/* Day Header */}
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-y2k-border">
                  <div>
                    <span className="font-display font-bold text-xs text-y2k-ink block">
                      {WEEKDAY_LABELS[idx]}
                    </span>
                    <span className="font-mono text-[10px] text-y2k-muted">
                      {formatDayMonth(dateIso)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {isToday && (
                      <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full bg-y2k-ink text-white font-bold">
                        HOJE
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onCreateAnchor(weekday)}
                      title="Adicionar compromisso fixo"
                      className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
                    >
                      <Clock className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCreateTask({
                          due_date: dateIso,
                          domain: domain === 'all' ? 'academic' : domain,
                        })
                      }
                      title="Nova tarefa neste dia"
                      className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-pinkSoft transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Anchors */}
                {dayAnchors.length > 0 && (
                  <div className="space-y-1.5 mb-2.5">
                    {dayAnchors.map((anchor) => {
                      const tone = TONE_META[anchor.tone] ?? TONE_META.lilac;
                      return (
                        <div
                          key={anchor.id}
                          className={`p-2 rounded-xl border text-[11px] group relative ${tone.block}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] text-y2k-muted">
                              {anchor.start_time}
                              {anchor.end_time ? `-${anchor.end_time}` : ''}
                            </span>
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition">
                              <button
                                type="button"
                                onClick={() => onEditAnchor(anchor)}
                                className="p-0.5 text-y2k-muted hover:text-y2k-ink"
                                title="Editar compromisso"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteAnchor(anchor)}
                                className="p-0.5 text-y2k-muted hover:text-rose-600"
                                title="Excluir compromisso"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                          <p className="font-semibold text-y2k-ink leading-snug">
                            {anchor.title}
                          </p>
                          {anchor.notes && (
                            <p className="text-[10px] text-y2k-muted leading-tight mt-0.5">
                              {anchor.notes}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Scheduled Tasks */}
                <div className="space-y-1.5">
                  {dayTasks.map(({ task, date, done }) => {
                    const rel = relativeDue(date, today);
                    const badgeClass =
                      rel.tone === 'overdue' && !done
                        ? 'bg-rose-100 text-rose-800 border-rose-200'
                        : rel.tone === 'today'
                          ? 'bg-y2k-pinkSoft text-y2k-ink border-y2k-pink'
                          : rel.tone === 'soon'
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-y2k-cyanSoft text-y2k-ink border-y2k-cyan/70';

                    return (
                      <div
                        key={`${task.id}-${date}`}
                        className="p-2 rounded-xl bg-white/95 border border-y2k-border group hover:border-y2k-ink/30 transition"
                      >
                        <div className="flex items-start gap-1.5">
                          <input
                            type="checkbox"
                            className="clean-checkbox mt-0.5"
                            checked={done}
                            onChange={() => toggleTaskDone(task, date)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 flex-wrap mb-0.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${DOMAIN_META[task.domain].dot}`}
                              />
                              {task.due_time && (
                                <span className="font-mono text-[9px] text-y2k-muted">
                                  {task.due_time}
                                </span>
                              )}
                              {isRecurring(task) && (
                                <Repeat className="w-2.5 h-2.5 text-y2k-muted" />
                              )}
                              {!done && (
                                <span
                                  className={`font-mono text-[9px] px-1.5 py-0.2 rounded-full border ${badgeClass}`}
                                >
                                  {rel.label}
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-[11px] font-semibold leading-snug ${
                                done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                              }`}
                            >
                              {task.title}
                            </p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 flex flex-col gap-0.5 transition">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              className="p-0.5 text-y2k-muted hover:text-y2k-ink"
                              title="Editar"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task)}
                              className="p-0.5 text-y2k-muted hover:text-rose-600"
                              title="Excluir"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {dayAnchors.length === 0 && dayTasks.length === 0 && (
                    <div className="py-6 text-center text-[11px] text-y2k-muted/75 border border-dashed border-y2k-border rounded-xl">
                      Dia livre
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onCreateTask({
                    due_date: dateIso,
                    domain: domain === 'all' ? 'academic' : domain,
                  })
                }
                className="mt-2.5 pt-2 border-t border-y2k-border/70 text-[10px] font-mono text-y2k-muted hover:text-y2k-ink flex items-center justify-center gap-1 transition"
              >
                <Plus className="w-3 h-3" />
                <span>Agendar</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
