'use client';

import { useMemo, useState } from 'react';
import {
  X,
  Pencil,
  Trash2,
  Plus,
  Copy,
  Check,
  Calendar,
  Repeat,
  ArrowUpLeft,
  Clock,
} from 'lucide-react';
import { adjustWorkDate, formatBR, formatDayMonth, relativeDue } from '@/lib/dates';
import {
  DOMAIN_META,
  isRecurring,
  recurrenceDescription,
  STATUS_META,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Task, TaskStatus, TaskSubitem } from '@/types/workspace';

interface TaskDetailModalProps {
  taskId: string;
  occurrenceDate?: string | null;
  onClose: () => void;
  onEditProperties: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export default function TaskDetailModal({
  taskId,
  occurrenceDate,
  onClose,
  onEditProperties,
  onDeleteTask,
}: TaskDetailModalProps) {
  const {
    snapshot,
    today,
    offDays,
    saveTask,
    toggleTaskDone,
    toggleSubitem,
    updateSubitemText,
    addSubitem,
    deleteSubitem,
    copyText,
    showToast,
  } = useWorkspace();

  const task = snapshot.tasks.find((t) => t.id === taskId);
  const subitems = useMemo(
    () =>
      snapshot.subitems
        .filter((s) => s.task_id === taskId)
        .sort((a, b) => a.order_index - b.order_index),
    [snapshot.subitems, taskId]
  );

  const [newSubText, setNewSubText] = useState('');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubVal, setEditingSubVal] = useState('');

  const offDaySet = useMemo(() => new Set(offDays), [offDays]);

  if (!task) return null;

  const baseDate = occurrenceDate ?? task.due_date;
  const adjusted =
    baseDate && task.domain === 'work' ? adjustWorkDate(baseDate, offDaySet) : null;
  const displayDate = adjusted ? adjusted.effectiveDate : baseDate;
  const rel = displayDate ? relativeDue(displayDate, today) : null;

  const totalSubs = subitems.length;
  const doneSubs = subitems.filter((s) => s.done).length;
  const pct = totalSubs > 0 ? Math.round((doneSubs / totalSubs) * 100) : task.status === 'completed' ? 100 : 0;

  async function handleStatusChange(nextStatus: TaskStatus) {
    if (!task) return;
    if (isRecurring(task) && baseDate && nextStatus === 'completed') {
      await toggleTaskDone(task, baseDate);
      showToast('Ocorrencia marcada como concluida.');
      return;
    }
    const now = new Date().toISOString();
    await saveTask({
      ...task,
      status: nextStatus,
      completed_at: nextStatus === 'completed' ? now : null,
    });
    showToast(`Status alterado para ${STATUS_META[nextStatus].label}.`);
  }

  async function handleAddSub() {
    const clean = newSubText.trim();
    if (!clean) return;
    await addSubitem(taskId, clean);
    setNewSubText('');
  }

  async function handleSaveSubEdit(sub: TaskSubitem) {
    await updateSubitemText(sub, editingSubVal);
    setEditingSubId(null);
  }

  function renderSubTextWithCnpj(text: string) {
    const regex = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\b\d{14}\b)/g;
    const parts = text.split(regex);
    return parts.map((part, i) => {
      if (regex.test(part)) {
        return (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void copyText(part, `CNPJ ${part} copiado.`);
            }}
            className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-y2k-lilacSoft hover:bg-y2k-lilac/50 border border-y2k-border text-y2k-ink inline-flex items-center gap-1 mx-0.5"
            title="Copiar CNPJ"
          >
            <span>{part}</span>
            <Copy className="w-2.5 h-2.5" />
          </button>
        );
      }
      return <span key={i}>{part}</span>;
    });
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
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`font-mono text-[10px] px-2.5 py-0.5 rounded-full border ${
                  DOMAIN_META[task.domain].chip
                } text-y2k-ink font-semibold`}
              >
                {DOMAIN_META[task.domain].label}
              </span>
              {task.category && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white border border-y2k-border text-y2k-muted">
                  {task.category}
                </span>
              )}
              {isRecurring(task) && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink">
                  <Repeat className="w-2.5 h-2.5" />
                  {recurrenceDescription(task.recurrence_rule, task.due_date)}
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-y2k-ink leading-snug">
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* Date & Status Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-y2k-lilacSoft/40 border border-y2k-border space-y-1.5">
              <span className="font-mono text-[10px] text-y2k-muted uppercase block">
                Prazo e Data Efetiva
              </span>
              {displayDate ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-y2k-ink">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatBR(displayDate)}
                    </span>
                    {task.due_time && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-y2k-muted">
                        <Clock className="w-3 h-3" />
                        {task.due_time}
                      </span>
                    )}
                    {rel && task.status !== 'completed' && (
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                          rel.tone === 'overdue'
                            ? 'bg-rose-100 border-rose-200 text-rose-800'
                            : 'bg-y2k-pinkSoft border-y2k-pink text-y2k-ink'
                        }`}
                      >
                        {rel.label}
                      </span>
                    )}
                  </div>
                  {adjusted?.pulledForward && (
                    <div className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                      <ArrowUpLeft className="w-3 h-3 shrink-0" />
                      <span>
                        Antecipada de {formatDayMonth(adjusted.originalDate)} ({adjusted.reason})
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <span className="text-xs text-y2k-muted">Sem data definida</span>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-y2k-lilacSoft/40 border border-y2k-border space-y-1.5">
              <span className="font-mono text-[10px] text-y2k-muted uppercase block">
                Status no Kanban
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['pending', 'in-progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void handleStatusChange(st)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-display transition ${
                      task.status === st
                        ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                        : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                    }`}
                  >
                    {STATUS_META[st].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {task.notes && (
            <div className="p-3.5 rounded-2xl bg-white border border-y2k-border">
              <span className="font-mono text-[10px] text-y2k-muted uppercase block mb-1">
                Observacoes
              </span>
              <p className="text-xs text-y2k-ink whitespace-pre-wrap leading-relaxed">
                {task.notes}
              </p>
            </div>
          )}

          {/* Subitems / Empresas Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-sm text-y2k-ink">
                  Subtasks e Empresas ({doneSubs}/{totalSubs})
                </h3>
                <p className="text-[11px] text-y2k-muted">
                  Marque como concluido, clique no lapis para editar ou adicione novos itens.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-y2k-ink">{pct}%</span>
            </div>

            <div className="w-full h-2 rounded-full bg-y2k-lilacSoft overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-y2k-pink via-y2k-lilac to-y2k-cyan transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="space-y-2">
              {subitems.length === 0 ? (
                <p className="p-4 text-center text-xs text-y2k-muted border border-dashed border-y2k-border rounded-xl">
                  Nenhuma subtask cadastrada nesta tarefa.
                </p>
              ) : (
                subitems.map((sub) => {
                  const isEditing = editingSubId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-y2k-border group"
                    >
                      <input
                        type="checkbox"
                        className="clean-checkbox mt-0.5"
                        checked={sub.done}
                        onChange={() => void toggleSubitem(sub)}
                      />

                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={editingSubVal}
                            onChange={(e) => setEditingSubVal(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleSaveSubEdit(sub);
                              if (e.key === 'Escape') setEditingSubId(null);
                            }}
                            className="flex-1 px-2.5 py-1 rounded-lg bg-y2k-lilacSoft/40 border border-y2k-ink/40 text-xs font-mono text-y2k-ink focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveSubEdit(sub)}
                            className="p-1.5 rounded-lg bg-y2k-ink text-white"
                            title="Salvar edicao"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubId(null)}
                            className="p-1.5 rounded-lg bg-slate-100 text-y2k-muted"
                            title="Cancelar"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div
                            className={`flex-1 text-xs leading-relaxed ${
                              sub.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                            }`}
                          >
                            {renderSubTextWithCnpj(sub.text)}
                          </div>
                          <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSubId(sub.id);
                                setEditingSubVal(sub.text);
                              }}
                              className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
                              title="Editar subtask"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteSubitem(sub.id)}
                              className="p-1 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50"
                              title="Excluir subtask"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Add New Subitem */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newSubText}
                onChange={(e) => setNewSubText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddSub();
                  }
                }}
                placeholder="Adicionar nova empresa ou subtask..."
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
              />
              <button
                type="button"
                onClick={() => void handleAddSub()}
                className="px-3.5 py-2 rounded-xl bg-y2k-lilacSoft hover:bg-y2k-lilac/50 border border-y2k-lilac text-y2k-ink font-display font-semibold text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-y2k-border flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDeleteTask(task);
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-display font-semibold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Excluir Tarefa</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditProperties(task);
              }}
              className="px-4 py-2 rounded-xl bg-white border border-y2k-border hover:bg-y2k-lilacSoft text-y2k-ink text-xs font-display font-semibold inline-flex items-center gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Propriedades</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-y2k-ink text-white text-xs font-display font-semibold shadow-retro"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
