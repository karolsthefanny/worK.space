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
} from 'lucide-react';
import { adjustWorkDate, formatDayMonth, relativeDue } from '@/lib/dates';
import {
  compareViews,
  createEmptyTask,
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
  onOpenTask: (task: Task, occurrenceDate: string | null) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export default function ThreePotsView({
  domain,
  onOpenTask,
  onEditTask,
  onDeleteTask,
}: ThreePotsViewProps) {
  const { snapshot, today, offDays, saveTask, toggleTaskDone, showToast } = useWorkspace();
  const offDaySet = useMemo(() => new Set(offDays), [offDays]);

  const [drafts, setDrafts] = useState<Record<Pot, string>>({
    must_do: '',
    microdose: '',
    parking: '',
  });
  const [showArchive, setShowArchive] = useState(false);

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

  const byPot: Record<Pot, TaskView[]> = {
    must_do: active.filter((v) => resolveEffectivePot(v) === 'must_do'),
    microdose: active.filter((v) => resolveEffectivePot(v) === 'microdose'),
    parking: active.filter((v) => resolveEffectivePot(v) === 'parking'),
  };

  async function quickAdd(pot: Pot) {
    const title = drafts[pot].trim();
    if (!title) return;

    if (pot === 'must_do') {
      const openCount = byPot.must_do.filter((v) => !v.done).length;
      if (openCount >= MUST_DO_LIMIT) {
        showToast('Regra do must-do-hoje: maximo de 3 acoes ativas. Conclua ou mova uma antes.');
        return;
      }
    }

    const task = createEmptyTask(
      {
        title,
        domain: domain === 'all' ? 'personal' : domain,
        pot,
        due_date: pot === 'must_do' ? today : null,
      },
      snapshot.tasks.length
    );

    await saveTask(task);
    setDrafts((prev) => ({ ...prev, [pot]: '' }));
    showToast(`Adicionado em ${POT_META[pot].short}.`);
  }

  function renderPotItem(v: TaskView) {
    const rel = v.date ? relativeDue(v.date, today) : null;
    return (
      <div
        key={v.task.id}
        className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white/90 border border-y2k-border group"
      >
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <input
            type="checkbox"
            className="clean-checkbox mt-0.5"
            checked={v.done}
            onChange={() => toggleTaskDone(v.task, v.date)}
          />
          <button
            type="button"
            onClick={() => onOpenTask(v.task, v.date)}
            className="text-left text-xs min-w-0 flex-1"
          >
            <span
              className={`font-semibold block leading-snug hover:underline ${v.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                }`}
            >
              {v.task.title}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="font-mono text-[10px] text-y2k-muted">
                {DOMAIN_META[v.task.domain].label}
              </span>
              {v.date && rel && (
                <span
                  className={`font-mono text-[10px] ${rel.tone === 'overdue' && !v.done ? 'text-rose-700 font-semibold' : 'text-y2k-muted'
                    }`}
                >
                  / {formatDayMonth(v.date)} ({rel.label})
                </span>
              )}
            </div>
          </button>
        </div>
        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition">
          <button
            type="button"
            onClick={() => onEditTask(v.task)}
            className="p-1 text-y2k-muted hover:text-y2k-ink"
            title="Editar"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteTask(v.task)}
            className="p-1 text-y2k-muted hover:text-rose-600"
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Pote 1: Must-do-hoje */}
        <div className="glass-card rounded-2xl p-5 shadow-retro-pink flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink">
                <Target className="w-3 h-3" />
                POTE 1
              </span>
              <span className="font-mono text-xs text-y2k-muted">
                {byPot.must_do.filter((v) => !v.done).length}/{Math.max(MUST_DO_LIMIT, byPot.must_do.filter((v) => !v.done).length)}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
              {POT_META.must_do.label}
            </h3>
            <p className="text-xs text-y2k-muted mb-3.5">{POT_META.must_do.description}</p>
            <div className="space-y-2">
              {byPot.must_do.length === 0 ? (
                <p className="p-4 text-center text-xs text-y2k-muted border border-dashed border-y2k-border rounded-xl">
                  Nenhuma acao critica definida hoje.
                </p>
              ) : (
                byPot.must_do.map(renderPotItem)
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex gap-1.5">
            <input
              type="text"
              value={drafts.must_do}
              onChange={(e) => setDrafts((p) => ({ ...p, must_do: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void quickAdd('must_do');
              }}
              placeholder="Nova acao (max 3 ativas)..."
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
            <button
              type="button"
              onClick={() => void quickAdd('must_do')}
              className="px-3 py-1.5 rounded-xl bg-y2k-pinkSoft hover:bg-y2k-pink/40 border border-y2k-pink text-y2k-ink"
              title="Adicionar ao Pote 1"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pote 2: Microdose + CustomFocusTimer */}
        <div className="glass-card rounded-2xl p-5 shadow-retro-cyan flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 font-semibold text-y2k-ink">
                  <FlaskConical className="w-3 h-3" />
                  POTE 2
                </span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-y2k-border text-y2k-muted">
                  15M - 2H
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
                {POT_META.microdose.label}
              </h3>
              <p className="text-xs text-y2k-muted">{POT_META.microdose.description}</p>
            </div>

            <CustomFocusTimer />

            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {byPot.microdose.map(renderPotItem)}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex gap-1.5">
            <input
              type="text"
              value={drafts.microdose}
              onChange={(e) => setDrafts((p) => ({ ...p, microdose: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void quickAdd('microdose');
              }}
              placeholder="Adicionar microdose..."
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
            <button
              type="button"
              onClick={() => void quickAdd('microdose')}
              className="px-3 py-1.5 rounded-xl bg-y2k-cyanSoft hover:bg-y2k-cyan/40 border border-y2k-cyan text-y2k-ink"
              title="Adicionar Microdose"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pote 3: Parking */}
        <div className="glass-card rounded-2xl p-5 shadow-retro flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-lilac/80 font-semibold text-y2k-ink">
                <Archive className="w-3 h-3" />
                POTE 3
              </span>
              <span className="font-mono text-xs text-y2k-muted">
                {byPot.parking.length} itens
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-y2k-ink mb-1">
              {POT_META.parking.label}
            </h3>
            <p className="text-xs text-y2k-muted mb-3.5">{POT_META.parking.description}</p>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {byPot.parking.length === 0 ? (
                <p className="p-4 text-center text-xs text-y2k-muted border border-dashed border-y2k-border rounded-xl">
                  Nenhuma ideia estacionada.
                </p>
              ) : (
                byPot.parking.map(renderPotItem)
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex gap-1.5">
            <input
              type="text"
              value={drafts.parking}
              onChange={(e) => setDrafts((p) => ({ ...p, parking: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void quickAdd('parking');
              }}
              placeholder="Estacionar ideia futura..."
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
            <button
              type="button"
              onClick={() => void quickAdd('parking')}
              className="px-3 py-1.5 rounded-xl bg-y2k-lilacSoft hover:bg-y2k-lilac/40 border border-y2k-lilac text-y2k-ink"
              title="Estacionar ideia"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Overdue & Archive Footer Card */}
      {(overdue.length > 0 || archived.length > 0) && (
        <div className="glass-card rounded-2xl p-4 shadow-retro space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3 text-xs">
              {overdue.length > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-rose-700 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {overdue.length} atrasada(s)
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono text-y2k-muted">
                <History className="w-3.5 h-3.5" />
                {archived.length} arquivada(s) de semanas anteriores
              </span>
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
                    className="p-1 text-y2k-muted hover:text-rose-600"
                    title="Excluir do historico"
                  >
                    <Trash2 className="w-3 h-3" />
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
