'use client';

import { useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  Plus,
  Pencil,
  Trash2,
  ArrowUpLeft,
  CalendarOff,
  CheckSquare,
  Maximize2,
  Repeat,
} from 'lucide-react';
import {
  addDays,
  adjustWorkDate,
  formatBR,
  formatDayMonth,
  getBrazilianHolidayName,
  isoWeekday,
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

interface DayDetailModalProps {
  dateIso: string;
  domain: BoardDomain;
  onClose: () => void;
  onOpenTask: (task: Task, occurrenceDate: string) => void;
  onCreateTask: (defaults: Partial<Task>) => void;
  onCreateAnchor: (weekday: number) => void;
  onEditAnchor: (anchor: ScheduleAnchor) => void;
  onDeleteAnchor: (anchor: ScheduleAnchor) => void;
}

export default function DayDetailModal({
  dateIso,
  domain,
  onClose,
  onOpenTask,
  onCreateTask,
  onCreateAnchor,
  onEditAnchor,
  onDeleteAnchor,
}: DayDetailModalProps) {
  const { snapshot, today, offDays, toggleOffDay, toggleTaskDone, showToast } = useWorkspace();

  const weekday = isoWeekday(dateIso);
  const weekdayName = WEEKDAY_LABELS[weekday - 1];
  const holidayName = getBrazilianHolidayName(dateIso);
  const offDaySet = useMemo(() => new Set(offDays), [offDays]);
  const isOffDay = offDaySet.has(dateIso);
  const isWeekend = weekday === 6 || weekday === 7;
  const isToday = dateIso === today;

  const dayAnchors = useMemo(
    () =>
      snapshot.anchors
        .filter((a) => matchesDomain(a, domain) && a.weekday === weekday)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [snapshot.anchors, domain, weekday]
  );

  // Scan a 10-day window forward so work tasks pulled forward from weekends/holidays/off-days land on this date
  const dayTasks = useMemo(() => {
    const windowEnd = addDays(dateIso, 10);
    const items: Array<{
      task: Task;
      originalDate: string;
      done: boolean;
      pulledForward: boolean;
      reason: string | null;
    }> = [];

    snapshot.tasks
      .filter((t) => matchesDomain(t, domain))
      .forEach((task) => {
        const occs = occurrencesInRange(task, dateIso, windowEnd);
        occs.forEach((origDate) => {
          const adj =
            task.domain === 'work'
              ? adjustWorkDate(origDate, offDaySet)
              : { effectiveDate: origDate, originalDate: origDate, pulledForward: false, reason: null };

          if (adj.effectiveDate === dateIso) {
            items.push({
              task,
              originalDate: origDate,
              done: isOccurrenceDone(task, origDate),
              pulledForward: adj.pulledForward,
              reason: adj.reason,
            });
          }
        });
      });

    return items.sort((a, b) =>
      (a.task.due_time ?? '99:99').localeCompare(b.task.due_time ?? '99:99')
    );
  }, [snapshot.tasks, domain, dateIso, offDaySet]);

  const subStats = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    snapshot.subitems.forEach((s) => {
      const curr = map.get(s.task_id) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (s.done) curr.done += 1;
      map.set(s.task_id, curr);
    });
    return map;
  }, [snapshot.subitems]);

  function handleToggleOff() {
    toggleOffDay(dateIso);
    showToast(
      isOffDay
        ? `${formatDayMonth(dateIso)} voltou a ser dia util.`
        : `${formatDayMonth(dateIso)} marcado como folga. Tarefas da linha Profissional foram antecipadas para o dia util anterior.`
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-y2k-ink/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-card bg-white rounded-3xl w-full max-w-2xl p-6 shadow-soft-lilac flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-y2k-border">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-semibold">
                <Calendar className="w-3 h-3" />
                {formatBR(dateIso)}
              </span>
              {isToday && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-ink text-white font-bold">
                  HOJE
                </span>
              )}
              {holidayName && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-semibold">
                  Feriado: {holidayName}
                </span>
              )}
              {domain === 'work' && isOffDay && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink text-y2k-ink font-semibold">
                  Dia de Folga Profissional
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold text-y2k-ink">{weekdayName}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Off-day / Pull-forward Control (exclusively for Profissional line) */}
        {domain === 'work' && !isWeekend && !holidayName && (
          <div className="mt-4 p-3.5 rounded-2xl bg-y2k-lilacSoft/40 border border-y2k-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs">
              <p className="font-semibold text-y2k-ink">
                {isOffDay
                  ? 'Este dia esta marcado como folga profissional.'
                  : 'Sem atividades profissionais neste dia?'}
              </p>
              <p className="text-[11px] text-y2k-muted">
                {isOffDay
                  ? 'Todas as tarefas da linha Profissional previstas para hoje foram antecipadas automaticamente para o dia util anterior.'
                  : 'Marque como folga para antecipar automaticamente as entregas da linha Profissional deste dia.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleOff}
              className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 shrink-0 transition ${
                isOffDay
                  ? 'bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-lilacSoft'
                  : 'bg-y2k-pinkSoft border border-y2k-pink text-y2k-ink hover:brightness-95'
              }`}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span>{isOffDay ? 'Desmarcar Folga' : 'Marcar como Folga'}</span>
            </button>
          </div>
        )}

        {domain === 'work' && (isWeekend || holidayName) && (
          <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Tarefas da linha <strong>Profissional</strong> com vencimento neste dia ({holidayName || weekdayName}) sao antecipadas automaticamente para o dia util anterior.
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* Anchors */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-y2k-ink flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Compromissos Fixos ({dayAnchors.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => onCreateAnchor(weekday)}
                className="font-mono text-[11px] text-y2k-ink hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Novo compromisso</span>
              </button>
            </div>

            {dayAnchors.length === 0 ? (
              <p className="text-xs text-y2k-muted p-3 rounded-xl border border-dashed border-y2k-border text-center">
                Nenhum compromisso fixo neste dia da semana.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {dayAnchors.map((a) => {
                  const tone = TONE_META[a.tone] ?? TONE_META.lilac;
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2 ${tone.block}`}
                    >
                      <div>
                        <span className="font-mono text-[10px] text-y2k-muted block">
                          {a.start_time}
                          {a.end_time ? ` - ${a.end_time}` : ''}
                        </span>
                        <p className="font-semibold text-y2k-ink">{a.title}</p>
                        {a.notes && <p className="text-[11px] text-y2k-muted mt-0.5">{a.notes}</p>}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditAnchor(a)}
                          className="p-1 text-y2k-muted hover:text-y2k-ink"
                          title="Editar"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAnchor(a)}
                          className="p-1 text-y2k-muted hover:text-rose-600"
                          title="Excluir"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tasks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-y2k-ink">
                Tarefas do Dia ({dayTasks.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  onCreateTask({
                    due_date: dateIso,
                    domain: domain === 'all' ? 'work' : domain,
                  })
                }
                className="px-3 py-1 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Nova Tarefa Neste Dia</span>
              </button>
            </div>

            {dayTasks.length === 0 ? (
              <p className="text-xs text-y2k-muted p-6 rounded-xl border border-dashed border-y2k-border text-center">
                Nenhuma tarefa agendada para {weekdayName} ({formatDayMonth(dateIso)}).
              </p>
            ) : (
              <div className="space-y-2">
                {dayTasks.map(({ task, originalDate, done, pulledForward, reason }) => {
                  const st = subStats.get(task.id) ?? { total: 0, done: 0 };
                  return (
                    <div
                      key={`${task.id}-${originalDate}`}
                      className="p-3.5 rounded-2xl bg-white border border-y2k-border hover:border-y2k-ink/40 transition flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          className="clean-checkbox mt-0.5"
                          checked={done}
                          onChange={() => void toggleTaskDone(task, originalDate)}
                        />
                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => onOpenTask(task, originalDate)}
                        >
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span
                              className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                                DOMAIN_META[task.domain].chip
                              } text-y2k-ink`}
                            >
                              {DOMAIN_META[task.domain].label}
                            </span>
                            {task.due_time && (
                              <span className="font-mono text-[10px] text-y2k-muted">
                                {task.due_time}
                              </span>
                            )}
                            {isRecurring(task) && (
                              <Repeat className="w-3 h-3 text-y2k-muted" />
                            )}
                            {pulledForward && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
                                <ArrowUpLeft className="w-2.5 h-2.5" />
                                Antecipada de {formatDayMonth(originalDate)} ({reason})
                              </span>
                            )}
                          </div>
                          <p
                            className={`font-display font-bold text-sm ${
                              done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.notes && (
                            <p className="text-xs text-y2k-muted mt-0.5 line-clamp-2">
                              {task.notes}
                            </p>
                          )}
                          {st.total > 0 && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-y2k-muted mt-1.5">
                              <CheckSquare className="w-3 h-3" />
                              {st.done}/{st.total} empresas/subtasks concluidas
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTask(task, originalDate)}
                        className="px-2.5 py-1.5 rounded-xl bg-y2k-lilacSoft hover:bg-y2k-lilac/50 border border-y2k-border text-y2k-ink font-display font-semibold text-[11px] inline-flex items-center gap-1 shrink-0"
                        title="Abrir detalhes e subtasks"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Abrir</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
