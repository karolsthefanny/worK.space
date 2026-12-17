'use client';

import { useMemo, useState } from 'react';
import {
  Target,
  FlaskConical,
  Archive,
  Plus,
  Pencil,
  Trash2,
  Calendar,
  History,
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
} from 'lucide-react';
import { adjustWorkDate, formatDayMonth, relativeDue } from '@/lib/dates';
import {
  compareViews,
  deriveTaskView,
  DOMAIN_META,
  matchesDomain,
  MUST_DO_LIMIT,
  POT_META,
  type TaskView,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import CustomFocusTimer from './CustomFocusTimer';
import type { BoardDomain, Pot, Task } from '@/types/workspace';

interface ThreePotsViewProps {
  domain: BoardDomain;
  onCreateTask: (defaults: Partial<Task>) => void;
  onOpenTask: (task: Task, occurrenceDate: string | null) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export default function ThreePotsView({
  domain,
  onCreateTask,
  onOpenTask,
  onEditTask,
  onDeleteTask,
}: ThreePotsViewProps) {
  const { snapshot, today, offDays, toggleTaskDone, showToast } = useWorkspace();
  const offDaySet = useMemo(() => new Set(offDays), [offDays]);
  const [showArchive, setShowArchive] = useState(false);

  const subStatsByTask = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    snapshot.subitems.forEach((s) => {
      const curr = map.get(s.task_id) ?? { total: 0, done: 0 };
      curr.total += 1;
      if (s.done) curr.done += 1;
      map.set(s.task_id, curr);
    });
    return map;
  }, [snapshot.subitems]);

  const views = useMemo(
    () =>
      snapshot.tasks
        .filter((t) => matchesDomain(t, domain))
        .map((t) => deriveTaskView(t, today))
        .sort(compareViews),
    [snapshot.tasks, domain, today]
  );

  const active = views.filter((v) => !v.archived);
  const archived = views.filter((v) => v.archived);
  const overdue = active.filter((v) => v.overdue);

  const resolveEffectivePot = (v: TaskView): Pot | null => {
    if (v.task.pot === 'must_do') return 'must_do';
    if (v.date) {
      const effDate =
        v.task.domain === 'work'
          ? adjustWorkDate(v.date, offDaySet).effectiveDate
          : v.date;
      if (effDate === today) return 'must_do';
    }
    return v.task.pot;
  };

  // Tasks completed in must-do-hoje immediately disappear from this card (staying in Calendar & Kanban)
  const allMustDo = active.filter((v) => resolveEffectivePot(v) === 'must_do');
  const completedMustDoCount = allMustDo.filter((v) => v.done).length;

  const byPot: Record<Pot, TaskView[]> = {
    must_do: allMustDo.filter((v) => !v.done),
    microdose: active.filter((v) => !v.done && resolveEffectivePot(v) === 'microdose'),
    parking: active.filter((v) => !v.done && resolveEffectivePot(v) === 'parking'),
  };

  function handleOpenCreateForPot(pot: Pot) {
    if (pot === 'must_do' && byPot.must_do.length >= MUST_DO_LIMIT) {
      showToast('Limite do must-do-hoje: maximo de 3 tarefas ativas. Conclua uma antes.');
      return;
    }

    const defaultDomain =
      domain === 'all' ? (pot === 'microdose' ? 'academic' : 'personal') : domain;

    onCreateTask({
      domain: defaultDomain,
      pot,
      due_date: pot === 'must_do' ? today : null,
    });
  }

  function renderPotItem(v: TaskView) {
    const effDate =
      v.date && v.task.domain === 'work'
        ? adjustWorkDate(v.date, offDaySet).effectiveDate
        : v.date;
    const rel = effDate ? relativeDue(effDate, today) : null;
    const subs = subStatsByTask.get(v.task.id);

    return (
      <div
        key={v.task.id}
        className="flex items-start justify-between gap-2 p-3 rounded-xl bg-white/95 border border-y2k-border group"
      >
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <input
            type="checkbox"
            className="clean-checkbox mt-0.5"
            checked={v.done}
            onChange={() => void toggleTaskDone(v.task, v.date)}
          />
          <button
            type="button"
            onClick={() => onOpenTask(v.task, v.date)}
            className="text-left text-xs min-w-0 flex-1"
          >
            <span className="font-semibold block leading-snug text-y2k-ink hover:underline">
              {v.task.title}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full border ${
                  DOMAIN_META[v.task.domain].chip
                } text-y2k-ink`}
              >
                {DOMAIN_META[v.task.domain].label}
              </span>
              {effDate && rel && (
                <span
                  className={`font-mono text-[10px] ${
                    rel.tone === 'overdue' ? 'text-rose-700 font-semibold' : 'text-y2k-muted'
                  }`}
                >
                  {formatDayMonth(effDate)} ({rel.label})
                </span>
              )}
              {subs && subs.total > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-y2k-muted">
                  <CheckSquare className="w-2.5 h-2.5" />
                  {subs.done}/{subs.total}
                </span>
              )}
            </div>
          </button>
        </div>
        <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center gap-0.5 transition shrink-0">
          <button
            type="button"
            onClick={() => onEditTask(v.task)}
            className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
            title="Editar"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteTask(v.task)}
            className="p-1.5 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50"
            title="Excluir"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 3 Pots Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Pote 1: must-do-hoje */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro-pink flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink">
                <Target className="w-3 h-3" />
                PRIORIDADE DO DIA
              </span>
              <div className="flex items-center gap-1.5">
                {completedMustDoCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    {completedMustDoCount} feita(s)
                  </span>
                )}
                <span className="font-mono text-xs text-y2k-muted">
                  {byPot.must_do.length}/{Math.max(MUST_DO_LIMIT, byPot.must_do.length)}
                </span>
              </div>
            </div>
            <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
              {POT_META.must_do.label}
            </h3>
            <p className="text-xs text-y2k-muted mb-3.5">
              Ate 3 tarefas criticas para hoje. Ao concluir, elas saem daqui e continuam no Calendario.
            </p>
            <div className="space-y-2">
              {byPot.must_do.length === 0 ? (
                <div className="p-4 text-center text-xs text-y2k-muted border border-dashed border-y2k-border rounded-xl space-y-1">
                  {completedMustDoCount > 0 ? (
                    <>
                      <p className="font-semibold text-y2k-ink">Tudo concluido por hoje!</p>
                      <p className="text-[11px]">
                        Voce finalizou {completedMustDoCount}{' '}
                        {completedMustDoCount === 1 ? 'tarefa' : 'tarefas'} do must-do-hoje.
                      </p>
                    </>
                  ) : (
                    <p>Nenhuma tarefa pendente no must-do-hoje.</p>
                  )}
                </div>
              ) : (
                byPot.must_do.map(renderPotItem)
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreateForPot('must_do')}
            className="mt-4 w-full py-2.5 px-3.5 rounded-xl bg-y2k-pinkSoft hover:bg-y2k-pink/35 border border-y2k-pink text-y2k-ink font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar em must-do-hoje</span>
          </button>
        </div>

        {/* Pote 2: Microdose + CustomFocusTimer */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro-cyan flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 font-semibold text-y2k-ink">
                  <FlaskConical className="w-3 h-3" />
                  BLOCO DE FOCO
                </span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-y2k-border text-y2k-muted">
                  15M - 2H
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
                {POT_META.microdose.label}
              </h3>
              <p className="text-xs text-y2k-muted">
                Estudos ou tarefas longas divididas em sessoes curtas com o timer abaixo.
              </p>
            </div>

            <CustomFocusTimer />

            {byPot.microdose.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {byPot.microdose.map(renderPotItem)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreateForPot('microdose')}
            className="mt-4 w-full py-2.5 px-3.5 rounded-xl bg-y2k-cyanSoft hover:bg-y2k-cyan/35 border border-y2k-cyan text-y2k-ink font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Microdose</span>
          </button>
        </div>

        {/* Pote 3: Parking */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-lilac/80 font-semibold text-y2k-ink">
                <Archive className="w-3 h-3" />
                BACKLOG SEM PRESSA
              </span>
              <span className="font-mono text-xs text-y2k-muted">
                {byPot.parking.length} itens
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
              {POT_META.parking.label}
            </h3>
            <p className="text-xs text-y2k-muted mb-3.5">
              Anote ideias e pendencias futuras para tirar da cabeca sem poluir o dia.
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {byPot.parking.length === 0 ? (
                <p className="p-4 text-center text-xs text-y2k-muted border border-dashed border-y2k-border rounded-xl">
                  Nenhuma ideia estacionada no momento.
                </p>
              ) : (
                byPot.parking.map(renderPotItem)
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreateForPot('parking')}
            className="mt-4 w-full py-2.5 px-3.5 rounded-xl bg-y2k-lilacSoft hover:bg-y2k-lilac/35 border border-y2k-lilac text-y2k-ink font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Estacionar Ideia ou Pendencia</span>
          </button>
        </div>
      </div>

      {/* Overdue & Archive Footer Card */}
      {(overdue.length > 0 || archived.length > 0) && (
        <div className="glass-card rounded-2xl p-4 shadow-retro space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3 flex-wrap text-xs">
              {overdue.length > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-rose-700 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {overdue.length} atrasada(s)
                </span>
              )}
              {archived.length > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-y2k-muted">
                  <History className="w-3.5 h-3.5" />
                  {archived.length} arquivada(s) de semanas anteriores
                </span>
              )}
            </div>
            {archived.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchive((s) => !s)}
                className="font-mono text-[11px] text-y2k-ink hover:underline"
              >
                {showArchive ? 'Ocultar historico' : 'Ver historico arquivado'}
              </button>
            )}
          </div>

          {showArchive && archived.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-y2k-border">
              {archived.map((v) => (
                <div
                  key={v.task.id}
                  className="p-2.5 rounded-xl bg-white/80 border border-y2k-border flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="line-through text-y2k-muted truncate">{v.task.title}</p>
                    {v.date && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-y2k-muted">
                        <Calendar className="w-2.5 h-2.5" />
                        {formatDayMonth(v.date)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(v.task)}
                    className="p-1.5 text-y2k-muted hover:text-rose-600"
                    title="Excluir do historico"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
