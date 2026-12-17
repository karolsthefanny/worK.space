'use client';

import { useState } from 'react';
import { BookOpen, Plus, Pencil, Trash2, X } from 'lucide-react';
import { newId } from '@/lib/id';
import { PRIORITIES, PRIORITY_META, TONE_META, TONES } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import ViewportModal from './ViewportModal';
import type { Subject, SubjectPriority, Tone } from '@/types/workspace';

export default function SubjectsPanel({
  onRequestDelete,
}: {
  onRequestDelete: (subject: Subject) => void;
}) {
  const { snapshot, saveSubject, showToast } = useWorkspace();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [priority, setPriority] = useState<SubjectPriority>('medium');
  const [color, setColor] = useState<Tone>('lilac');
  const [notes, setNotes] = useState('');

  function openNew() {
    setEditing(null);
    setName('');
    setCode('');
    setPriority('medium');
    setColor('lilac');
    setNotes('');
    setModalOpen(true);
  }

  function openEdit(s: Subject) {
    setEditing(s);
    setName(s.name);
    setCode(s.code);
    setPriority(s.priority);
    setColor(s.color);
    setNotes(s.notes);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await saveSubject({
      id: editing?.id ?? newId(),
      name: name.trim(),
      code: code.trim(),
      priority,
      color,
      notes: notes.trim(),
      order_index: editing?.order_index ?? snapshot.subjects.length,
    });
    setModalOpen(false);
    showToast(editing ? 'Disciplina atualizada.' : 'Disciplina criada.');
  }

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-y2k-border">
        <div className="flex items-start gap-2.5">
          <BookOpen className="w-4 h-4 text-y2k-ink mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Disciplinas e Materias
            </h3>
            <p className="text-xs text-y2k-muted">
              Cadastre disciplinas e vincule provas, leituras e entregas academicas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-3.5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center justify-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nova Disciplina</span>
        </button>
      </div>

      {snapshot.subjects.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-y2k-border rounded-2xl space-y-2.5">
          <p className="text-xs text-y2k-muted">Nenhuma disciplina cadastrada ainda.</p>
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2 rounded-xl bg-y2k-lilacSoft border border-y2k-border text-xs font-display font-semibold text-y2k-ink inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Cadastrar primeira disciplina</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {snapshot.subjects.map((sub) => {
            const linkedCount = snapshot.tasks.filter((t) => t.subject_id === sub.id).length;
            const tone = TONE_META[sub.color] ?? TONE_META.lilac;
            return (
              <div
                key={sub.id}
                className="p-4 rounded-xl bg-white/90 border border-y2k-border flex flex-col justify-between gap-2 group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`w-2 h-2 rounded-full ${tone.dot}`} />
                      {sub.code && (
                        <span className="font-mono text-[10px] font-bold text-y2k-ink">
                          {sub.code}
                        </span>
                      )}
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                          PRIORITY_META[sub.priority].chip
                        }`}
                      >
                        {PRIORITY_META[sub.priority].label}
                      </span>
                    </div>
                    <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center gap-0.5 transition shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(sub)}
                        className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
                        title="Editar"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(sub)}
                        className="p-1.5 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50"
                        title="Excluir"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <h4 className="font-display font-bold text-sm text-y2k-ink">{sub.name}</h4>
                  {sub.notes && <p className="text-[11px] text-y2k-muted mt-1">{sub.notes}</p>}
                </div>
                <span className="font-mono text-[10px] text-y2k-muted pt-2 border-t border-y2k-border/60">
                  {linkedCount} tarefa(s) vinculada(s)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <ViewportModal
          onClose={() => setModalOpen(false)}
          maxWidthClass="max-w-md"
          cardClassName="p-5 sm:p-6"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
            <h3 className="font-display font-bold text-base text-y2k-ink">
              {editing ? 'Editar Disciplina' : 'Nova Disciplina'}
            </h3>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Nome *</label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Engenharia de Dados"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">Sigla</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ex: LFC"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">Prioridade</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SubjectPriority)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_META[p].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">Cor</label>
                <select
                  value={color}
                  onChange={(e) => setColor(e.target.value as Tone)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                >
                  {TONES.map((t) => (
                    <option key={t} value={t}>
                      {TONE_META[t].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Observacoes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Professor, horario, criterios de avaliacao..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>
            <div className="pt-2.5 flex justify-end gap-2 border-t border-y2k-border">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro"
              >
                {editing ? 'Salvar' : 'Criar Disciplina'}
              </button>
            </div>
          </form>
        </ViewportModal>
      )}
    </div>
  );
}
