'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Pencil,
  Trash2,
  Plus,
  Repeat,
  Calendar,
  CheckSquare,
  Maximize2,
  ArrowUpLeft,
  ArrowRight,
  Check,
} from 'lucide-react';
import { adjustWorkDate, formatDayMonth, relativeDue } from '@/lib/dates';
import {
  compareViews,
  deriveTaskView,
  DOMAIN_META,
  isRecurring,
  kanbanStatus,
  matchesDomain,
  STATUS_META,
  withOccurrenceDone,
  type TaskView,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { BoardDomain, Task, TaskStatus } from '@/types/workspace';

interface KanbanBoardProps {
  domain: BoardDomain;
  onOpenTask: (task: Task, occurrenceDate: string | null) => void;
  onCreateTask: (defaults: Partial<Task>) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

const COLUMNS: Array<{
  status: TaskStatus;
  dot: string;
  shadow: string;
  badge: string;
}> = [
  {
    status: 'pending',
    dot: 'bg-y2k-pink',
    shadow: 'shadow-retro-pink',
    badge: 'bg-y2k-pinkSoft border-y2k-pink/60 text-y2k-ink',
  },
  {
    status: 'in-progress',
    dot: 'bg-y2k-cyan',
    shadow: 'shadow-retro-cyan',
    badge: 'bg-y2k-cyanSoft border-y2k-cyan/60 text-y2k-ink',
  },
  {
    status: 'completed',
    dot: 'bg-emerald-400',
    shadow: 'shadow-retro',
    badge: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
];

// Prefer pointerWithin so dropping onto empty columns ALWAYS registers cleanly
const collisionStrategy: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) return pointerHits;
  return closestCorners(args);
};

function KanbanCard({
  view,
  currentStatus,
  subStats,
  today,
  offDaySet,
  onOpen,
  onEdit,
  onDelete,
  onQuickMove,
  isOverlay = false,
}: {
  view: TaskView;
  currentStatus: TaskStatus;
  subStats: { total: number; done: number };
  today: string;
  offDaySet: Set<string>;
  onOpen: (t: Task, d: string | null) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onQuickMove: (v: TaskView, nextStatus: TaskStatus) => void;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: view.task.id, disabled: isOverlay });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      };

  const adj =
    view.date && view.task.domain === 'work'
      ? adjustWorkDate(view.date, offDaySet)
      : null;
  const effDate = adj ? adj.effectiveDate : view.date;
  const rel = effDate ? relativeDue(effDate, today) : null;

  const dueClass =
    rel?.tone === 'overdue' && !view.done
      ? 'bg-rose-100 border-rose-200 text-rose-800'
      : rel?.tone === 'today'
        ? 'bg-y2k-pinkSoft border-y2k-pink text-y2k-ink'
        : rel?.tone === 'soon'
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-y2k-cyanSoft border-y2k-cyan/60 text-y2k-ink';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(!isOverlay ? attributes : {})}
      {...(!isOverlay ? listeners : {})}
      className={`p-3.5 rounded-xl bg-white/95 border border-y2k-border space-y-2 transition select-none ${
        isOverlay
          ? 'shadow-soft-lilac ring-2 ring-y2k-lilac cursor-grabbing'
          : 'md:cursor-grab md:active:cursor-grabbing hover:border-y2k-ink/40 shadow-xs'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="touch-none p-0.5 -ml-1 text-y2k-muted shrink-0" title="Arrastar card">
            <GripVertical className="w-3.5 h-3.5" />
          </span>
          <span
            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
              DOMAIN_META[view.task.domain].chip
            } text-y2k-ink`}
          >
            {DOMAIN_META[view.task.domain].label}
          </span>
          {view.task.category && (
            <span className="font-mono text-[10px] text-y2k-muted">
              {view.task.category}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onOpen(view.task, view.date)}
            className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-cyanSoft transition"
            title="Abrir detalhes e subtasks"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(view.task)}
            className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
            title="Editar tarefa"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(view.task)}
            className="p-1.5 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50 transition"
            title="Excluir tarefa"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onOpen(view.task, view.date)}
        className={`text-left font-display font-bold text-xs sm:text-[13px] leading-snug hover:underline block w-full ${
          view.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
        }`}
      >
        {view.task.title}
      </button>

      {view.task.notes && (
        <p className="text-[11px] text-y2k-muted line-clamp-2">{view.task.notes}</p>
      )}

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-y2k-border/70 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {effDate && rel && (
            <span
              className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-md border ${dueClass}`}
            >
              <Calendar className="w-2.5 h-2.5" />
              <span>{formatDayMonth(effDate)}</span>
              {!view.done && <span>/ {rel.label}</span>}
            </span>
          )}
          {adj?.pulledForward && (
            <span
              className="inline-flex items-center gap-0.5 font-mono text-[9px] text-amber-800"
              title={`Antecipada de ${formatDayMonth(adj.originalDate)} (${adj.reason})`}
            >
              <ArrowUpLeft className="w-2.5 h-2.5" />
            </span>
          )}
          {view.recurring && (
            <Repeat className="w-2.5 h-2.5 text-y2k-muted" />
          )}
        </div>

        {subStats.total > 0 && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onOpen(view.task, view.date)}
            className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-y2k-lilacSoft/60 text-y2k-ink hover:bg-y2k-lilac/40 transition"
            title="Ver e editar subtasks"
          >
            <CheckSquare className="w-3 h-3" />
            <span>
              {subStats.done}/{subStats.total}
            </span>
          </button>
        )}
      </div>

      {/* Mobile 1-Tap Quick Move Strip (makes moving columns effortless on iPhone Safari) */}
      {!isOverlay && (
        <div
          className="flex md:hidden items-center gap-1.5 pt-2 border-t border-y2k-border/60"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {currentStatus !== 'pending' && (
            <button
              type="button"
              onClick={() => onQuickMove(view, 'pending')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-y2k-pinkSoft/70 border border-y2k-pink/60 text-[11px] font-display font-semibold text-y2k-ink text-center"
            >
              A Fazer
            </button>
          )}
          {currentStatus !== 'in-progress' && (
            <button
              type="button"
              onClick={() => onQuickMove(view, 'in-progress')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-y2k-cyanSoft/70 border border-y2k-cyan/70 text-[11px] font-display font-semibold text-y2k-ink inline-flex items-center justify-center gap-1"
            >
              <ArrowRight className="w-3 h-3" />
              <span>Em Andamento</span>
            </button>
          )}
          {currentStatus !== 'completed' && (
            <button
              type="button"
              onClick={() => onQuickMove(view, 'completed')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-display font-semibold text-emerald-800 inline-flex items-center justify-center gap-1"
            >
              <Check className="w-3 h-3" />
              <span>Concluir</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function KanbanColumn({
  status,
  dot,
  shadow,
  badge,
  views,
  subStatsByTask,
  today,
  offDaySet,
  mobileHidden,
  onOpen,
  onCreate,
  onEdit,
  onDelete,
  onQuickMove,
}: {
  status: TaskStatus;
  dot: string;
  shadow: string;
  badge: string;
  views: TaskView[];
  subStatsByTask: Map<string, { total: number; done: number }>;
  today: string;
  offDaySet: Set<string>;
  mobileHidden: boolean;
  onOpen: (t: Task, d: string | null) => void;
  onCreate: () => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onQuickMove: (v: TaskView, nextStatus: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });

  return (
    <div
      ref={setNodeRef}
      className={`glass-card rounded-2xl p-4 ${shadow} flex-col md:min-h-[480px] transition ${
        mobileHidden ? 'hidden md:flex' : 'flex'
      } ${isOver ? 'ring-2 ring-y2k-lilac bg-y2k-lilacSoft/45' : ''}`}
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-y2k-border">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
          <h3 className="font-display font-bold text-sm text-y2k-ink">
            {STATUS_META[status].label}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`font-mono text-xs px-2 py-0.5 rounded-full border ${badge}`}>
            {views.length}
          </span>
          <button
            type="button"
            onClick={onCreate}
            title={`Nova tarefa em ${STATUS_META[status].label}`}
            className="p-1.5 rounded-lg bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink transition"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <SortableContext
        items={views.map((v) => v.task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2.5 flex-1">
          {views.length === 0 ? (
            <div className="p-8 text-center font-mono text-[11px] text-y2k-muted border border-dashed border-y2k-border rounded-xl space-y-2">
              <p>Nenhuma tarefa em {STATUS_META[status].label}.</p>
              <button
                type="button"
                onClick={onCreate}
                className="px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink font-display font-semibold text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Criar tarefa</span>
              </button>
            </div>
          ) : (
            views.map((view) => (
              <KanbanCard
                key={view.task.id}
                view={view}
                currentStatus={status}
                subStats={subStatsByTask.get(view.task.id) ?? { total: 0, done: 0 }}
                today={today}
                offDaySet={offDaySet}
                onOpen={onOpen}
                onEdit={onEdit}
                onDelete={onDelete}
                onQuickMove={onQuickMove}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export default function KanbanBoard({
  domain,
  onOpenTask,
  onCreateTask,
  onEditTask,
  onDeleteTask,
}: KanbanBoardProps) {
  const { snapshot, today, offDays, reorderKanban, showToast } = useWorkspace();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileCol, setMobileCol] = useState<TaskStatus>('pending');
  const offDaySet = useMemo(() => new Set(offDays), [offDays]);

  // MouseSensor + TouchSensor with press delay prevents hijacking vertical scroll on iOS Safari
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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

  const activeViews = useMemo(() => {
    return snapshot.tasks
      .filter((t) => matchesDomain(t, domain))
      .map((t) => deriveTaskView(t, today))
      .filter((v) => !v.archived)
      .sort(compareViews);
  }, [snapshot.tasks, domain, today]);

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, TaskView[]> = {
      pending: [],
      'in-progress': [],
      completed: [],
    };
    activeViews.forEach((v) => {
      map[kanbanStatus(v)].push(v);
    });
    return map;
  }, [activeViews]);

  const activeView = activeId
    ? activeViews.find((v) => v.task.id === activeId) ?? null
    : null;

  function moveTaskToColumn(view: TaskView, targetStatus: TaskStatus, insertIndex?: number) {
    const sourceStatus = kanbanStatus(view);
    if (sourceStatus === targetStatus) return;

    const now = new Date().toISOString();
    const sourceList = byStatus[sourceStatus]
      .filter((v) => v.task.id !== view.task.id)
      .map((v, idx) => ({ ...v.task, order_index: idx }));

    let movedTask: Task;
    if (isRecurring(view.task) && view.date) {
      if (targetStatus === 'completed') {
        movedTask = withOccurrenceDone(view.task, view.date, true);
      } else {
        const uncompleted = withOccurrenceDone(view.task, view.date, false);
        movedTask = { ...uncompleted, status: targetStatus };
      }
    } else {
      movedTask = {
        ...view.task,
        status: targetStatus,
        completed_at: targetStatus === 'completed' ? now : null,
      };
    }

    const targetListRaw = byStatus[targetStatus].map((v) => v.task);
    const idx =
      typeof insertIndex === 'number'
        ? Math.max(0, Math.min(insertIndex, targetListRaw.length))
        : 0;
    targetListRaw.splice(idx, 0, movedTask);
    const targetList = targetListRaw.map((t, i) => ({ ...t, order_index: i }));

    void reorderKanban([...sourceList, ...targetList]);
    showToast(`Movida para ${STATUS_META[targetStatus].label}.`);
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);
    if (draggedId === overId) return;

    const draggedView = activeViews.find((v) => v.task.id === draggedId);
    if (!draggedView) return;

    const sourceStatus = kanbanStatus(draggedView);
    let targetStatus: TaskStatus = sourceStatus;
    let targetIndex = -1;

    if (overId.startsWith('col:')) {
      targetStatus = overId.replace('col:', '') as TaskStatus;
      targetIndex = byStatus[targetStatus].length;
    } else {
      const overView = activeViews.find((v) => v.task.id === overId);
      if (!overView) return;
      targetStatus = kanbanStatus(overView);
      targetIndex = byStatus[targetStatus].findIndex((v) => v.task.id === overId);
    }

    if (sourceStatus === targetStatus) {
      const list = byStatus[sourceStatus];
      const oldIdx = list.findIndex((v) => v.task.id === draggedId);
      if (oldIdx < 0 || targetIndex < 0 || oldIdx === targetIndex) return;
      const reordered = arrayMove(list, oldIdx, targetIndex).map((v, idx) => ({
        ...v.task,
        order_index: idx,
      }));
      void reorderKanban(reordered);
      return;
    }

    moveTaskToColumn(draggedView, targetStatus, targetIndex);
  }

  return (
    <div className="space-y-3.5">
      {/* Mobile Column Switcher Tabs (iOS / Android) */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl glass-card md:hidden">
        {COLUMNS.map((col) => {
          const active = mobileCol === col.status;
          const count = byStatus[col.status].length;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileCol(col.status)}
              className={`py-2 px-2 rounded-xl text-xs font-display transition flex items-center justify-center gap-1.5 ${
                active
                  ? 'bg-y2k-ink text-white font-semibold shadow-retro'
                  : 'text-y2k-muted hover:text-y2k-ink'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${col.dot} shrink-0`} />
              <span className="truncate">{STATUS_META[col.status].label}</span>
              <span className="font-mono text-[10px] opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collisionStrategy}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              dot={col.dot}
              shadow={col.shadow}
              badge={col.badge}
              views={byStatus[col.status]}
              subStatsByTask={subStatsByTask}
              today={today}
              offDaySet={offDaySet}
              mobileHidden={mobileCol !== col.status}
              onOpen={onOpenTask}
              onCreate={() =>
                onCreateTask({
                  status: col.status,
                  domain: domain === 'all' ? 'work' : domain,
                })
              }
              onEdit={onEditTask}
              onDelete={onDeleteTask}
              onQuickMove={(v, next) => moveTaskToColumn(v, next)}
            />
          ))}
        </div>

        <DragOverlay>
          {activeView ? (
            <KanbanCard
              view={activeView}
              currentStatus={kanbanStatus(activeView)}
              subStats={subStatsByTask.get(activeView.task.id) ?? { total: 0, done: 0 }}
              today={today}
              offDaySet={offDaySet}
              onOpen={() => {}}
              onEdit={() => {}}
              onDelete={() => {}}
              onQuickMove={() => {}}
              isOverlay
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
