'use client';

import { useState } from 'react';
import { X, Plus, Trash2, ChevronDown, ChevronUp, Calendar } from 'lucide-react';
import { addDays } from '@/lib/dates';
import {
  createEmptyTask,
  DOMAIN_META,
  DOMAINS,
  MUST_DO_LIMIT,
  POT_META,
  POTS,
  RECURRENCE_LABELS,
  STATUS_META,
  deriveTaskView,
} from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import ViewportModal from './ViewportModal';
import type { Domain, Pot, RecurrenceRule, Task, TaskStatus } from '@/types/workspace';

interface TaskModalProps {
  task: Task | null;
  defaults?: Partial<Task>;
  onClose: () => void;
}

export default function TaskModal({ task, defaults, onClose }: TaskModalProps) {
  const { snapshot, today, saveTask, showToast } = useWorkspace();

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
  const [dueDate, setDueDate] = useState(
    task?.due_date ?? defaults?.due_date ?? (defaults?.pot === 'must_do' ? today : '')
  );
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

  const hasExtraValues = Boolean(
    dueTime ||
      recurrence !== 'none' ||
      category ||
      subjectId ||
      notes ||
      existingSubs.length > 0 ||
      (task && task.status !== 'pending')
  );
  const [showMore, setShowMore] = useState(hasExtraValues);

  const tomorrowIso = addDays(today, 1);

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

    // Validate must-do-hoje 3 active tasks limit when creating a new must_do task
    if (!task && pot === 'must_do' && status !== 'completed') {
      const openMustDo = snapshot.tasks
        .map((t) => deriveTaskView(t, today))
        .filter((v) => !v.archived && !v.done && v.task.pot === 'must_do').length;
      if (openMustDo >= MUST_DO_LIMIT) {
        showToast('Limite do must-do-hoje: maximo de 3 tarefas ativas. Conclua uma antes.');
        return;
      }
    }

    setSaving(true);
    const now = new Date().toISOString();
    const finalChecklist = newSub.trim() ? [...checklist, newSub.trim()] : checklist;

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

    await saveTask(payload, finalChecklist);
    setSaving(false);
    showToast(task ? 'Tarefa atualizada.' : 'Tarefa criada.');
    onClose();
  }

  return (
    <ViewportModal onClose={onClose} maxWidthClass="max-w-xl" cardClassName="p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
        <div>
          <h3 className="font-display font-bold text-base sm:text-lg text-y2k-ink">
            {task ? 'Editar Tarefa' : 'Nova Tarefa'}
          </h3>
          <p className="text-[11px] text-y2k-muted">
            Escolha a linha, a data e o foco para organizar sua rotina sem poluicao.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Titulo */}
        <div>
          <label className="block text-xs font-semibold text-y2k-ink mb-1">
            O que precisa ser feito? *
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Prova de LFC, Emissao PGMEI, Treino..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-y2k-border text-xs sm:text-sm text-y2k-ink focus:outline-none focus:border-y2k-ink/50"
          />
        </div>

        {/* 2. Linha (Pill Buttons) */}
        <div>
          <label className="block text-xs font-semibold text-y2k-ink mb-1.5">Linha</label>
          <div className="grid grid-cols-3 gap-2">
            {DOMAINS.map((d) => {
              const selected = domain === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDomain(d)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-display transition flex items-center justify-center gap-1.5 ${
                    selected
                      ? `${DOMAIN_META[d].chip} font-bold text-y2k-ink ring-2 ring-y2k-ink/20`
                      : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${DOMAIN_META[d].dot}`} />
                  <span>{DOMAIN_META[d].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Data com atalhos rapidos */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <label className="text-xs font-semibold text-y2k-ink flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Data</span>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDueDate(today)}
                className={`font-mono text-[10px] px-2 py-0.5 rounded-lg border transition ${
                  dueDate === today
                    ? 'bg-y2k-ink text-white border-y2k-ink font-bold'
                    : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => setDueDate(tomorrowIso)}
                className={`font-mono text-[10px] px-2 py-0.5 rounded-lg border transition ${
                  dueDate === tomorrowIso
                    ? 'bg-y2k-ink text-white border-y2k-ink font-bold'
                    : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Amanha
              </button>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => {
                    setDueDate('');
                    setRecurrence('none');
                  }}
                  className="font-mono text-[10px] px-2 py-0.5 rounded-lg bg-slate-100 text-y2k-muted hover:text-y2k-ink"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
          />
        </div>

        {/* 4. Foco do Dia (Pote) */}
        <div>
          <label className="block text-xs font-semibold text-y2k-ink mb-1.5">
            Pote no Foco do Dia (opcional)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setPot('')}
              className={`py-2 px-2 rounded-xl border text-[11px] font-display transition ${
                pot === ''
                  ? 'bg-y2k-ink text-white border-y2k-ink font-semibold'
                  : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink'
              }`}
            >
              So Calendario
            </button>
            {POTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPot(p);
                  if (p === 'must_do' && !dueDate) setDueDate(today);
                }}
                className={`py-2 px-2 rounded-xl border text-[11px] font-display transition ${
                  pot === p
                    ? 'bg-y2k-pinkSoft border-y2k-pink text-y2k-ink font-bold'
                    : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                {POT_META[p].short}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Subitens / Checklist (sempre facil de achar) */}
        <div>
          <label className="block text-xs font-semibold text-y2k-ink mb-1.5">
            Subtasks ou Empresas ({checklist.length})
          </label>
          {checklist.length > 0 && (
            <div className="space-y-1.5 mb-2 max-h-36 overflow-y-auto pr-1">
              {checklist.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-y2k-lilacSoft/40 border border-y2k-border text-xs"
                >
                  <input
                    type="text"
                    value={item}
                    onChange={(e) =>
                      setChecklist((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    className="flex-1 bg-transparent text-xs text-y2k-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-y2k-muted hover:text-rose-600"
                    title="Remover subitem"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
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
              placeholder="Adicionar subitem ou empresa e tocar em +..."
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            />
            <button
              type="button"
              onClick={handleAddSub}
              className="px-3.5 py-2 rounded-xl bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
              title="Adicionar subitem"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6. Mais opcoes colapsaveis (reduz confusao visual) */}
        <div className="border-t border-y2k-border/70 pt-2.5">
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            className="w-full flex items-center justify-between text-xs font-display font-semibold text-y2k-muted hover:text-y2k-ink py-1 transition"
          >
            <span>Mais detalhes (horario, recorrencia, disciplina, notas)</span>
            {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMore && (
            <div className="space-y-3 pt-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Recorrencia
                  </label>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">Categoria</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Certidoes, Notas Fiscais, Prova..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                  />
                </div>

                {domain === 'academic' && (
                  <div>
                    <label className="block text-xs font-semibold text-y2k-ink mb-1">
                      Disciplina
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
            </div>
          )}
        </div>

        <div className="pt-3 flex items-center justify-end gap-2 border-t border-y2k-border">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100 transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:opacity-90 disabled:opacity-60 transition"
          >
            {saving ? 'Salvando...' : task ? 'Salvar Alteracoes' : 'Criar Tarefa'}
          </button>
        </div>
      </form>
    </ViewportModal>
  );
}
