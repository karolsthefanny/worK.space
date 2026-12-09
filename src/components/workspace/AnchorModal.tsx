'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { WEEKDAY_LABELS } from '@/lib/dates';
import { newId } from '@/lib/id';
import { DOMAIN_META, DOMAINS, TONE_META, TONES } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Domain, ScheduleAnchor, Tone } from '@/types/workspace';

interface AnchorModalProps {
  anchor: ScheduleAnchor | null;
  defaultWeekday?: number;
  onClose: () => void;
}

export default function AnchorModal({
  anchor,
  defaultWeekday = 1,
  onClose,
}: AnchorModalProps) {
  const { saveAnchor, showToast } = useWorkspace();

  const [weekday, setWeekday] = useState(anchor?.weekday ?? defaultWeekday);
  const [startTime, setStartTime] = useState(anchor?.start_time ?? '08:00');
  const [endTime, setEndTime] = useState(anchor?.end_time ?? '12:00');
  const [title, setTitle] = useState(anchor?.title ?? '');
  const [domain, setDomain] = useState<Domain>(anchor?.domain ?? 'work');
  const [tone, setTone] = useState<Tone>(anchor?.tone ?? 'lilac');
  const [notes, setNotes] = useState(anchor?.notes ?? '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    await saveAnchor({
      id: anchor?.id ?? newId(),
      weekday,
      start_time: startTime,
      end_time: endTime,
      title: title.trim(),
      domain,
      tone,
      notes: notes.trim(),
    });
    showToast(anchor ? 'Compromisso atualizado.' : 'Compromisso fixo adicionado.');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-card bg-white rounded-3xl w-full max-w-md p-6 shadow-retro">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
          <h3 className="font-display font-bold text-base text-y2k-ink">
            {anchor ? 'Editar Compromisso Fixo' : 'Novo Compromisso na Grade'}
          </h3>
          <button type="button" onClick={onClose} className="text-y2k-muted hover:text-y2k-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1">Titulo *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Aulas UFS, Trabalho Presencial..."
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Dia</label>
              <select
                value={weekday}
                onChange={(e) => setWeekday(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              >
                {WEEKDAY_LABELS.map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Inicio</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Fim</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Cor do bloco</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as Tone)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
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
            <label className="block text-xs font-semibold text-y2k-ink mb-1">Notas</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes do bloco..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-y2k-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
