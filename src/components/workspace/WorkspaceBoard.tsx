'use client';

import { useMemo, useState } from 'react';
import { Calendar, Kanban, Layers, Plus, Sparkles } from 'lucide-react';
import { deriveTaskView, DOMAIN_META, matchesDomain } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import WeeklyCalendar from './WeeklyCalendar';
import KanbanBoard from './KanbanBoard';
import ThreePotsView from './ThreePotsView';
import type { BoardDomain, ScheduleAnchor, Task } from '@/types/workspace';

interface WorkspaceBoardProps {
  domain: BoardDomain;
  onCreateTask: (defaults: Partial<Task>) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onCreateAnchor: (weekday: number) => void;
  onEditAnchor: (anchor: ScheduleAnchor) => void;
  onDeleteAnchor: (anchor: ScheduleAnchor) => void;
}

export default function WorkspaceBoard({
  domain,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onCreateAnchor,
  onEditAnchor,
  onDeleteAnchor,
}: WorkspaceBoardProps) {
  const { snapshot, today, isEmptyWorkspace, loadStarterTemplate } = useWorkspace();
  const [viewMode, setViewMode] = useState<'calendar' | 'kanban' | 'pots'>('calendar');
  const [loadingTpl, setLoadingTpl] = useState(false);

  const stats = useMemo(() => {
    const views = snapshot.tasks
      .filter((t) => matchesDomain(t, domain))
      .map((t) => deriveTaskView(t, today))
      .filter((v) => !v.archived);

    const total = views.length;
    const done = views.filter((v) => v.done).length;
    const overdue = views.filter((v) => v.overdue).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, overdue, pct };
  }, [snapshot.tasks, domain, today]);

  const title =
    domain === 'all' ? 'Hub Geral' : `Vertente ${DOMAIN_META[domain].label}`;

  return (
    <div className="space-y-5 animate-tab">
      {/* Empty State Onboarding Banner (Optional Template) */}
      {isEmptyWorkspace && (
        <div className="glass-card rounded-2xl p-6 shadow-retro-pink text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-y2k-ink">
            Seu worK.space começa limpo e 100% seu!
          </h2>
          <p className="text-xs text-y2k-muted max-w-lg mx-auto">
            Nenhum dado estatico foi fixado no codigo. Crie sua primeira tarefa,
            importe planilhas/listas ou carregue o template inicial opcional para testar.
          </p>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => onCreateTask({ domain: domain === 'all' ? 'academic' : domain })}
              className="px-4 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar primeira tarefa</span>
            </button>
            <button
              type="button"
              disabled={loadingTpl}
              onClick={async () => {
                setLoadingTpl(true);
                await loadStarterTemplate();
                setLoadingTpl(false);
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-y2k-pinkSoft via-y2k-lilacSoft to-y2k-cyanSoft border border-y2k-border text-y2k-ink font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{loadingTpl ? 'Carregando...' : 'Carregar template inicial'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Executive Summary + Symmetric View Switcher */}
      <div className="glass-card rounded-2xl p-4 shadow-retro flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-base font-bold text-y2k-ink">{title}</h2>
            <p className="font-mono text-[11px] text-y2k-muted">
              {stats.done}/{stats.total} concluidas ({stats.pct}%)
              {stats.overdue > 0 ? ` / ${stats.overdue} atrasada(s)` : ''}
            </p>
          </div>
          <div className="w-28 bg-y2k-lilacSoft h-2 rounded-full overflow-hidden hidden sm:block">
            <div
              className="bg-gradient-to-r from-y2k-pink via-y2k-lilac to-y2k-cyan h-full transition-all duration-500"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'calendar', label: 'Grade Semanal', icon: Calendar },
              { id: 'kanban', label: 'Kanban', icon: Kanban },
              { id: 'pots', label: 'Sistema 3 Potes', icon: Layers },
            ] as const
          ).map((btn) => {
            const Icon = btn.icon;
            const active = viewMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setViewMode(btn.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-display transition inline-flex items-center gap-1.5 ${active
                  ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                  : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Views */}
      {viewMode === 'calendar' && (
        <WeeklyCalendar
          domain={domain}
          onCreateTask={onCreateTask}
          onEditTask={onEditTask}
          onDeleteTask={onDeleteTask}
          onCreateAnchor={onCreateAnchor}
          onEditAnchor={onEditAnchor}
          onDeleteAnchor={onDeleteAnchor}
        />
      )}

      {viewMode === 'kanban' && (
        <KanbanBoard
          domain={domain}
          onCreateTask={onCreateTask}
          onEditTask={onEditTask}
          onDeleteTask={onDeleteTask}
        />
      )}

      {viewMode === 'pots' && (
        <ThreePotsView
          domain={domain}
          onEditTask={onEditTask}
          onDeleteTask={onDeleteTask}
        />
      )}
    </div>
  );
}
