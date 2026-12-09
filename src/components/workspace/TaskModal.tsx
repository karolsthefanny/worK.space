'use client';

import { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import {
  createEmptyTask,
  DOMAIN_META,
  DOMAINS,
  POT_META,
  POTS,
  RECURRENCE_LABELS,
  STATUS_META,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Domain, Pot, RecurrenceRule, Task, TaskStatus } from '@/types/workspace';

interface TaskModalProps {
  task: Task | null;
  defaults?: Partial<Task>;
  onClose: () => void;
}

export default function TaskModal({ task, defaults, onClose }: TaskModalProps) {
  const { snapshot, saveTask, showToast } = useWorkspace();

  const existingSubs = task
    ? snapshot.subitems
        .filter((s) => s.task_id === task.id)
        .sort((a, b) => a.order_index - b.order_index)
        .map((s) => s.text)
    : [];

  const [title, setTitle] = useState(task?.title ?? defaults?.title ?? '');
  const [domain, setDomain] = useState<Domain>(task?.domain ?? defaults?.domain ?? 'academic');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaults?.status ?? 'pending');
  const [pot, setPot] = useState<Pot | ''>(task?.pot ?? defaults?.pot ?? '');
  const [dueDate, setDueDate] = useState(task?.due_date ?? defaults?.due_date ?? '');
  const [dueTime, setDueTime] = useState(task?.due_time ?? defaults?.due_time ?? '');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>(
    task?.recurrence_rule ?? defaults?.recurrence_rule ?? 'none'
  );
  const [category, setCategory] = useState(task?.category ?? defaults?.category ?? '');
  const [subjectId, setSubjectId] = useState(task?.subject_id ?? defaults?.subject_id ?? '');
  const [notes, setNotes] = useState(task?.notes ?? defaults?.notes ?? '');
  const [checklist, setChecklist] = useState<string[]>(existingSubs);
  const [newSub, setNewSub] = useState('');
  const [saving, setSaving] = useState(false);

  function handleAddSub() {
    const clean = newSub.trim();
    if (!clean) return;
    setChecklist((prev) => [...prev, clean]);
    setNewSub('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    if (recurrence !== 'none' && !dueDate) {
      showToast('Tarefas recorrentes precisam de uma data inicial.');
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const payload: Task = task
      ? {
          ...task,
          title: cleanTitle,
          domain,
          status: recurrence !== 'none' && status === 'completed' ? 'pending' : status,
          pot: pot || null,
          due_date: dueDate || null,
          due_time: dueTime || null,
          recurrence_rule: dueDate ? recurrence : 'none',
          category: category.trim(),
          subject_id: domain === 'academic' && subjectId ? subjectId : null,
          notes: notes.trim(),
          completed_at: status === 'completed' ? task.completed_at ?? now : null,
        }
      : createEmptyTask(
          {
            title: cleanTitle,
            domain,
            status: recurrence !== 'none' && status === 'completed' ? 'pending' : status,
            pot: pot || null,
            due_date: dueDate || null,
            due_time: dueTime || null,
            recurrence_rule: dueDate ? recurrence : 'none',
            category: category.trim(),
            subject_id: domain === 'academic' && subjectId ? subjectId : null,
            notes: notes.trim(),
            completed_at: status === 'completed' ? now : null,
          },
          snapshot.tasks.length
        );

    await saveTask(payload, checklist);
    setSaving(false);
    showToast(task ? 'Tarefa atualizada.' : 'Tarefa criada.');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-card bg-white rounded-3xl w-full max-w-xl p-6 shadow-retro">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-pinkSoft border border-y2k-pink/60 font-bold">
              worK.space
            </span>
            <h3 className="font-display font-bold text-base text-y2k-ink">
              {task ? 'Editar Tarefa' : 'Nova Tarefa'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-y2k-muted hover:text-y2k-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 max-h-[78vh] overflow-y-auto pr-1">
          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1">Titulo *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Prova de LFC, Emissao PGMEI..."
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Vertente</label>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as Domain)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {DOMAIN_META[d].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              >
                {(['pending', 'in-progress', 'completed'] as const).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Pote (opcional)</label>
              <select
                value={pot}
                onChange={(e) => setPot(e.target.value as Pot | '')}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              >
                <option value="">Nenhum</option>
                {POTS.map((p) => (
                  <option key={p} value={p}>
                    {POT_META[p].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Data (ISO)</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Horario</label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Recorrencia</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              >
                {(['none', 'weekly', 'monthly_day'] as const).map((r) => (
                  <option key={r} value={r}>
                    {RECURRENCE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Categoria</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Certidoes, Notas Fiscais, Avaliacao..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>

            {domain === 'academic' && (
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Disciplina (opcional)
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                >
                  <option value="">Sem disciplina vinculada</option>
                  {snapshot.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code ? `${s.code} - ` : ''}
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1">Observacoes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes, links ou instrucoes..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            />
          </div>

          {/* Checklist / Subitems */}
          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1.5">
              Subitens / Checklist interno
            </label>
            <div className="space-y-1.5 mb-2">
              {checklist.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-y2k-lilacSoft/40 border border-y2k-border text-xs"
                >
                  <input
                    type="text"
                    value={item}
                    onChange={(e) =>
                      setChecklist((prev) =>
                        prev.map((v, i) => (i === idx ? e.target.value : v))
                      )
                    }
                    className="flex-1 bg-transparent text-xs text-y2k-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-y2k-muted hover:text-rose-600"
                    title="Remover subitem"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSub();
                  }
                }}
                placeholder="Adicionar item ao checklist..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs"
              />
              <button
                type="button"
                onClick={handleAddSub}
                className="px-3 py-1.5 rounded-xl bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-y2k-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:bg-y2k-ink/90 disabled:opacity-60 transition"
            >
              {saving ? 'Salvando...' : 'Salvar Tarefa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
