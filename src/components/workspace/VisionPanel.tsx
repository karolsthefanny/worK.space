'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { MONTH_LABELS } from '@/lib/dates';
import { newId } from '@/lib/id';
import { TONE_META, TONES } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { RoadmapHorizon, Tone, VisionGoal, VisionPillar } from '@/types/workspace';

const PERIODS: Record<RoadmapHorizon, Array<{ key: string; label: string; badge: string }>> = {
  semester: [
    { key: '2027-S1', label: '1o Semestre 2027 (2027.1)', badge: 'S1' },
    { key: '2027-S2', label: '2o Semestre 2027 (2027.2)', badge: 'S2' },
  ],
  quarter: [
    { key: '2027-Q1', label: 'Q1 2027 (Jan-Mar)', badge: 'Q1' },
    { key: '2027-Q2', label: 'Q2 2027 (Abr-Jun)', badge: 'Q2' },
    { key: '2027-Q3', label: 'Q3 2027 (Jul-Set)', badge: 'Q3' },
    { key: '2027-Q4', label: 'Q4 2027 (Out-Dez)', badge: 'Q4' },
  ],
  month: MONTH_LABELS.map((name, i) => ({
    key: `2027-${String(i + 1).padStart(2, '0')}`,
    label: `${name} 2027`,
    badge: name.slice(0, 3).toUpperCase(),
  })),
};

export default function VisionPanel({
  onRequestDeletePillar,
  onRequestDeleteGoal,
}: {
  onRequestDeletePillar: (p: VisionPillar) => void;
  onRequestDeleteGoal: (g: VisionGoal) => void;
}) {
  const { snapshot, savePillar, saveGoal, showToast } = useWorkspace();

  const [scale, setScale] = useState<RoadmapHorizon>('semester');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // Pillar modal
  const [pillarModal, setPillarModal] = useState(false);
  const [editingPillar, setEditingPillar] = useState<VisionPillar | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pTag, setPTag] = useState('');
  const [pColor, setPColor] = useState<Tone>('lilac');

  // Goal edit modal
  const [editingGoal, setEditingGoal] = useState<VisionGoal | null>(null);
  const [gText, setGText] = useState('');

  const pillarGoals = snapshot.goals.filter((g) => g.horizon === 'pillar');
  const doneCount = pillarGoals.filter((g) => g.done).length;

  function openNewPillar() {
    setEditingPillar(null);
    setPTitle('');
    setPTag('');
    setPColor('lilac');
    setPillarModal(true);
  }

  function openEditPillar(p: VisionPillar) {
    setEditingPillar(p);
    setPTitle(p.title);
    setPTag(p.tag);
    setPColor(p.color);
    setPillarModal(true);
  }

  async function submitPillar(e: React.FormEvent) {
    e.preventDefault();
    if (!pTitle.trim()) return;
    await savePillar({
      id: editingPillar?.id ?? newId(),
      title: pTitle.trim(),
      tag: pTag.trim(),
      color: pColor,
      order_index: editingPillar?.order_index ?? snapshot.pillars.length,
    });
    setPillarModal(false);
    showToast(editingPillar ? 'Pilar atualizado.' : 'Pilar criado.');
  }

  async function addPillarGoal(pillarId: string) {
    const key = `pil:${pillarId}`;
    const text = (drafts[key] ?? '').trim();
    if (!text) return;
    await saveGoal({
      id: newId(),
      pillar_id: pillarId,
      horizon: 'pillar',
      period_key: null,
      text,
      done: false,
      order_index: snapshot.goals.length,
    });
    setDrafts((prev) => ({ ...prev, [key]: '' }));
    showToast('Meta adicionada.');
  }

  async function addPeriodGoal(horizon: RoadmapHorizon, periodKey: string) {
    const key = `${horizon}:${periodKey}`;
    const text = (drafts[key] ?? '').trim();
    if (!text) return;
    await saveGoal({
      id: newId(),
      pillar_id: null,
      horizon,
      period_key: periodKey,
      text,
      done: false,
      order_index: snapshot.goals.length,
    });
    setDrafts((prev) => ({ ...prev, [key]: '' }));
    showToast('Marco adicionado ao periodo.');
  }

  async function submitGoalEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingGoal || !gText.trim()) return;
    await saveGoal({ ...editingGoal, text: gText.trim() });
    setEditingGoal(null);
    showToast('Meta atualizada.');
  }

  return (
    <section className="animate-tab space-y-6">
      {/* Banner */}
      <div className="glass-card rounded-2xl p-5 shadow-retro-pink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink inline-block mb-1">
            STRATEGIC HORIZON // 2027
          </span>
          <h2 className="font-display text-xl font-bold text-y2k-ink">
            wor<span className="brand-k">K</span>.space // Mapa de Visão 2027
          </h2>
          <p className="text-xs text-y2k-muted">
            Crie, edite e acompanhe seus pilares estrategicos e marcos por semestre, trimestre ou mes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-white/90 px-3.5 py-2 rounded-xl border border-y2k-border shadow-retro">
            <span className="font-mono text-xs text-y2k-muted">Metas:</span>
            <span className="font-mono text-sm font-bold text-y2k-ink">
              {doneCount}/{pillarGoals.length}
            </span>
          </div>
          <button
            type="button"
            onClick={openNewPillar}
            className="px-3.5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Pilar</span>
          </button>
        </div>
      </div>

      {/* Pillars Grid Container */}
      <div className={`relative ${pillarModal ? 'min-h-[340px]' : ''}`}>
        {snapshot.pillars.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center border-dashed space-y-2 min-h-[220px] flex flex-col items-center justify-center">
            <p className="text-xs text-y2k-muted">
              Nenhum pilar estrategico criado ainda.
            </p>
            <button
              type="button"
              onClick={openNewPillar}
              className="px-4 py-1.5 rounded-xl bg-y2k-lilacSoft border border-y2k-border text-xs font-display font-semibold text-y2k-ink"
            >
              Criar primeiro pilar 2027
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {snapshot.pillars.map((pil) => {
            const goals = pillarGoals.filter((g) => g.pillar_id === pil.id);
            const tone = TONE_META[pil.color] ?? TONE_META.lilac;
            const draftKey = `pil:${pil.id}`;

            return (
              <div
                key={pil.id}
                className="glass-card rounded-2xl p-4 shadow-retro flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`inline-block font-mono text-[10px] px-2.5 py-0.5 rounded-full border ${tone.chip} text-y2k-ink truncate`}
                    >
                      {pil.tag || 'PILAR'}
                    </span>
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition">
                      <button
                        type="button"
                        onClick={() => openEditPillar(pil)}
                        className="p-1 text-y2k-muted hover:text-y2k-ink"
                        title="Editar pilar"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeletePillar(pil)}
                        className="p-1 text-y2k-muted hover:text-rose-600"
                        title="Excluir pilar"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-base text-y2k-ink mb-3">
                    {pil.title}
                  </h3>
                  <div className="space-y-2 mb-3">
                    {goals.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-start gap-2 p-2 rounded-xl bg-white/90 border border-y2k-border group/goal text-xs"
                      >
                        <input
                          type="checkbox"
                          className="clean-checkbox mt-0.5"
                          checked={g.done}
                          onChange={() => saveGoal({ ...g, done: !g.done })}
                        />
                        <span
                          className={`flex-1 leading-snug ${g.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                            }`}
                        >
                          {g.text}
                        </span>
                        <div className="opacity-0 group-hover/goal:opacity-100 flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGoal(g);
                              setGText(g.text);
                            }}
                            className="p-0.5 text-y2k-muted hover:text-y2k-ink"
                            title="Editar meta"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteGoal(g)}
                            className="p-0.5 text-y2k-muted hover:text-rose-600"
                            title="Excluir meta"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-1 pt-2 border-t border-y2k-border">
                  <input
                    type="text"
                    value={drafts[draftKey] ?? ''}
                    onChange={(e) => setDrafts((p) => ({ ...p, [draftKey]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void addPillarGoal(pil.id);
                    }}
                    placeholder="Adicionar meta..."
                    className="w-full px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => void addPillarGoal(pil.id)}
                    className="px-2 py-1 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {/* Pillar Modal centered inside the Pillars div */}
        {pillarModal && (
          <div
            className="absolute inset-0 z-30 rounded-2xl bg-y2k-lilacSoft/45 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setPillarModal(false)}
          >
            <div
              className="glass-card bg-white rounded-3xl w-full max-w-md p-6 shadow-retro"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
                <h3 className="font-display font-bold text-base text-y2k-ink">
                  {editingPillar ? 'Editar Pilar' : 'Novo Pilar Estrategico'}
                </h3>
                <button type="button" onClick={() => setPillarModal(false)}>
                  <X className="w-4 h-4 text-y2k-muted" />
                </button>
              </div>
              <form onSubmit={submitPillar} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">Titulo *</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="Ex: Carreira Tech"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-y2k-ink mb-1">Tag</label>
                    <input
                      type="text"
                      value={pTag}
                      onChange={(e) => setPTag(e.target.value)}
                      placeholder="UI/UX & PRODUTO"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-y2k-ink mb-1">Cor</label>
                    <select
                      value={pColor}
                      onChange={(e) => setPColor(e.target.value as Tone)}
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
                <div className="pt-2 flex justify-end gap-2 border-t border-y2k-border">
                  <button
                    type="button"
                    onClick={() => setPillarModal(false)}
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
        )}
      </div>

      {/* Temporal Horizon */}
      <div className="glass-card rounded-2xl p-5 shadow-retro">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-y2k-border">
          <div>
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Desdobramento Temporal 2027
            </h3>
            <p className="text-xs text-y2k-muted">
              Adicione, edite ou conclua marcos em cada periodo.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-y2k-lilacSoft/80 border border-y2k-border self-start sm:self-auto">
            {(
              [
                { key: 'semester', label: 'Semestres' },
                { key: 'quarter', label: 'Trimestres (Q1-Q4)' },
                { key: 'month', label: 'Mensal (Jan-Dez)' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setScale(btn.key)}
                className={`px-3 py-1 rounded-lg text-xs font-display transition ${scale === btn.key
                    ? 'font-semibold bg-white text-y2k-ink shadow-xs'
                    : 'font-medium text-y2k-muted hover:text-y2k-ink'
                  }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={
            scale === 'month'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              : 'grid grid-cols-1 md:grid-cols-2 gap-4'
          }
        >
          {PERIODS[scale].map((per) => {
            const items = snapshot.goals.filter(
              (g) => g.horizon === scale && g.period_key === per.key
            );
            const draftKey = `${scale}:${per.key}`;
            return (
              <div
                key={per.key}
                className="p-4 rounded-2xl bg-white/90 border border-y2k-border flex flex-col justify-between space-y-2.5"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-display font-bold text-sm text-y2k-ink">{per.label}</h4>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/60 text-y2k-ink">
                      {per.badge}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {items.length === 0 ? (
                      <p className="text-[11px] text-y2k-muted/75 py-2">Sem marcos definidos.</p>
                    ) : (
                      items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-y2k-lilacSoft/40 group/it text-xs"
                        >
                          <input
                            type="checkbox"
                            className="clean-checkbox mt-0.5"
                            checked={it.done}
                            onChange={() => saveGoal({ ...it, done: !it.done })}
                          />
                          <span
                            className={`flex-1 ${it.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                              }`}
                          >
                            {it.text}
                          </span>
                          <div className="opacity-0 group-hover/it:opacity-100 flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGoal(it);
                                setGText(it.text);
                              }}
                              className="p-0.5 text-y2k-muted hover:text-y2k-ink"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteGoal(it)}
                              className="p-0.5 text-y2k-muted hover:text-rose-600"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex gap-1 pt-2 border-t border-y2k-border">
                  <input
                    type="text"
                    value={drafts[draftKey] ?? ''}
                    onChange={(e) => setDrafts((p) => ({ ...p, [draftKey]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void addPeriodGoal(scale, per.key);
                    }}
                    placeholder="Novo marco..."
                    className="w-full px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => void addPeriodGoal(scale, per.key)}
                    className="px-2 py-1 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Goal Edit Modal */}
      {editingGoal && (
        <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card bg-white rounded-3xl w-full max-w-md p-6 shadow-retro">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
              <h3 className="font-display font-bold text-base text-y2k-ink">Editar Meta</h3>
              <button type="button" onClick={() => setEditingGoal(null)}>
                <X className="w-4 h-4 text-y2k-muted" />
              </button>
            </div>
            <form onSubmit={submitGoalEdit} className="space-y-3">
              <textarea
                rows={3}
                required
                value={gText}
                onChange={(e) => setGText(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              />
              <div className="pt-2 flex justify-end gap-2 border-t border-y2k-border">
                <button
                  type="button"
                  onClick={() => setEditingGoal(null)}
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
      )}
    </section>
  );
}
