'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, X, Target } from 'lucide-react';
import { MONTH_LABELS } from '@/lib/dates';
import { newId } from '@/lib/id';
import { TONE_META, TONES } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import ViewportModal from './ViewportModal';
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

interface GoalModalState {
  existing: VisionGoal | null;
  mode: 'pillar' | 'period';
  pillarId: string;
  horizon: RoadmapHorizon;
  periodKey: string;
  text: string;
}

export default function VisionPanel({
  onRequestDeletePillar,
  onRequestDeleteGoal,
}: {
  onRequestDeletePillar: (p: VisionPillar) => void;
  onRequestDeleteGoal: (g: VisionGoal) => void;
}) {
  const { snapshot, savePillar, saveGoal, showToast } = useWorkspace();

  const [scale, setScale] = useState<RoadmapHorizon>('semester');

  // Pillar creation/edit modal (centered on viewport)
  const [pillarModal, setPillarModal] = useState(false);
  const [editingPillar, setEditingPillar] = useState<VisionPillar | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pTag, setPTag] = useState('');
  const [pColor, setPColor] = useState<Tone>('lilac');

  // Unified Goal/Milestone creation & edit modal (centered on viewport)
  const [goalModal, setGoalModal] = useState<GoalModalState | null>(null);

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

  function openNewPillarGoal(defaultPillarId?: string) {
    const firstPillar = defaultPillarId ?? snapshot.pillars[0]?.id ?? '';
    if (!firstPillar) {
      showToast('Crie um pilar primeiro para vincular sua meta.');
      openNewPillar();
      return;
    }
    setGoalModal({
      existing: null,
      mode: 'pillar',
      pillarId: firstPillar,
      horizon: scale,
      periodKey: PERIODS[scale][0].key,
      text: '',
    });
  }

  function openNewPeriodGoal(horizon: RoadmapHorizon, periodKey: string) {
    setGoalModal({
      existing: null,
      mode: 'period',
      pillarId: snapshot.pillars[0]?.id ?? '',
      horizon,
      periodKey,
      text: '',
    });
  }

  function openEditGoal(g: VisionGoal) {
    setGoalModal({
      existing: g,
      mode: g.horizon === 'pillar' ? 'pillar' : 'period',
      pillarId: g.pillar_id ?? snapshot.pillars[0]?.id ?? '',
      horizon: g.horizon === 'pillar' ? scale : g.horizon,
      periodKey: g.period_key ?? PERIODS[scale][0].key,
      text: g.text,
    });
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

  async function submitGoalModal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalModal || !goalModal.text.trim()) return;

    const isPillarGoal = goalModal.mode === 'pillar';
    if (isPillarGoal && !goalModal.pillarId) {
      showToast('Selecione um pilar para vincular a meta.');
      return;
    }

    await saveGoal({
      id: goalModal.existing?.id ?? newId(),
      pillar_id: isPillarGoal ? goalModal.pillarId : null,
      horizon: isPillarGoal ? 'pillar' : goalModal.horizon,
      period_key: isPillarGoal ? null : goalModal.periodKey,
      text: goalModal.text.trim(),
      done: goalModal.existing?.done ?? false,
      order_index: goalModal.existing?.order_index ?? snapshot.goals.length,
    });

    const wasEdit = Boolean(goalModal.existing);
    setGoalModal(null);
    showToast(
      wasEdit ? 'Meta atualizada.' : isPillarGoal ? 'Meta criada no pilar.' : 'Marco adicionado.'
    );
  }

  return (
    <section className="animate-tab space-y-6">
      {/* Banner */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro-pink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink inline-block mb-1">
            HORIZONTE ESTRATEGICO // 2027
          </span>
          <h2 className="font-display text-lg sm:text-xl font-bold text-y2k-ink">
            Mapa de Visao 2027
          </h2>
          <p className="text-xs text-y2k-muted">
            Organize seus pilares estrategicos e marcos por semestre, trimestre ou mes.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-white/90 px-3 py-2 rounded-xl border border-y2k-border shadow-retro">
            <span className="font-mono text-xs text-y2k-muted">Metas:</span>
            <span className="font-mono text-sm font-bold text-y2k-ink">
              {doneCount}/{pillarGoals.length}
            </span>
          </div>
          {snapshot.pillars.length > 0 && (
            <button
              type="button"
              onClick={() => openNewPillarGoal()}
              className="px-3.5 py-2 rounded-xl bg-y2k-pinkSoft border border-y2k-pink text-y2k-ink font-display font-semibold text-xs inline-flex items-center gap-1.5 hover:brightness-95 transition"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Nova Meta</span>
            </button>
          )}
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

      {/* Pillars Grid */}
      <div>
        {snapshot.pillars.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center border-dashed space-y-2.5 min-h-[200px] flex flex-col items-center justify-center">
            <p className="text-xs text-y2k-muted">
              Nenhum pilar estrategico criado ainda.
            </p>
            <button
              type="button"
              onClick={openNewPillar}
              className="px-4 py-2 rounded-xl bg-y2k-lilacSoft border border-y2k-border text-xs font-display font-semibold text-y2k-ink inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar primeiro pilar 2027</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {snapshot.pillars.map((pil) => {
              const goals = pillarGoals.filter((g) => g.pillar_id === pil.id);
              const tone = TONE_META[pil.color] ?? TONE_META.lilac;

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
                      <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center gap-0.5 transition">
                        <button
                          type="button"
                          onClick={() => openEditPillar(pil)}
                          className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
                          title="Editar pilar"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeletePillar(pil)}
                          className="p-1.5 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50"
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
                      {goals.length === 0 ? (
                        <p className="text-[11px] text-y2k-muted/80 py-2 text-center border border-dashed border-y2k-border rounded-xl">
                          Nenhuma meta neste pilar.
                        </p>
                      ) : (
                        goals.map((g) => (
                          <div
                            key={g.id}
                            className="flex items-start gap-2 p-2.5 rounded-xl bg-white/90 border border-y2k-border group/goal text-xs"
                          >
                            <input
                              type="checkbox"
                              className="clean-checkbox mt-0.5"
                              checked={g.done}
                              onChange={() => void saveGoal({ ...g, done: !g.done })}
                            />
                            <span
                              className={`flex-1 leading-snug ${
                                g.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                              }`}
                            >
                              {g.text}
                            </span>
                            <div className="opacity-100 sm:opacity-0 sm:group-hover/goal:opacity-100 flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditGoal(g)}
                                className="p-1 rounded text-y2k-muted hover:text-y2k-ink"
                                title="Editar meta"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDeleteGoal(g)}
                                className="p-1 rounded text-y2k-muted hover:text-rose-600"
                                title="Excluir meta"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openNewPillarGoal(pil.id)}
                    className="w-full mt-1 py-2 px-3 rounded-xl bg-y2k-lilacSoft/70 hover:bg-y2k-lilacSoft border border-y2k-border text-xs font-display font-semibold text-y2k-ink inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova Meta</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Temporal Horizon */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-y2k-border">
          <div>
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Desdobramento Temporal 2027
            </h3>
            <p className="text-xs text-y2k-muted">
              Adicione, edite ou conclua marcos em cada periodo.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-y2k-lilacSoft/80 border border-y2k-border overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { key: 'semester', label: 'Semestres' },
                { key: 'quarter', label: 'Trimestres' },
                { key: 'month', label: 'Mensal' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setScale(btn.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-display whitespace-nowrap transition ${
                  scale === btn.key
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
            return (
              <div
                key={per.key}
                className="p-4 rounded-2xl bg-white/90 border border-y2k-border flex flex-col justify-between space-y-3"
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
                          className="flex items-start gap-2 p-2 rounded-xl bg-y2k-lilacSoft/25 border border-y2k-border/60 group/it text-xs"
                        >
                          <input
                            type="checkbox"
                            className="clean-checkbox mt-0.5"
                            checked={it.done}
                            onChange={() => void saveGoal({ ...it, done: !it.done })}
                          />
                          <span
                            className={`flex-1 leading-snug ${
                              it.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                            }`}
                          >
                            {it.text}
                          </span>
                          <div className="opacity-100 sm:opacity-0 sm:group-hover/it:opacity-100 flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditGoal(it)}
                              className="p-1 text-y2k-muted hover:text-y2k-ink"
                              title="Editar marco"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteGoal(it)}
                              className="p-1 text-y2k-muted hover:text-rose-600"
                              title="Excluir marco"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openNewPeriodGoal(scale, per.key)}
                  className="w-full py-2 px-3 rounded-xl bg-y2k-cyanSoft/60 hover:bg-y2k-cyanSoft border border-y2k-cyan/60 text-xs font-display font-semibold text-y2k-ink inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo Marco</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pillar Creation / Edit Modal — ALWAYS centered in device viewport */}
      {pillarModal && (
        <ViewportModal
          onClose={() => setPillarModal(false)}
          maxWidthClass="max-w-md"
          cardClassName="p-5 sm:p-6"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
            <h3 className="font-display font-bold text-base text-y2k-ink">
              {editingPillar ? 'Editar Pilar Estrategico' : 'Novo Pilar Estrategico'}
            </h3>
            <button
              type="button"
              onClick={() => setPillarModal(false)}
              className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={submitPillar} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Titulo *</label>
              <input
                type="text"
                required
                autoFocus
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="Ex: Carreira Tech, Autocuidado, Financas..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Etiqueta curta
                </label>
                <input
                  type="text"
                  value={pTag}
                  onChange={(e) => setPTag(e.target.value)}
                  placeholder="Ex: UI/UX & PRODUTO"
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
            <div className="pt-2.5 flex justify-end gap-2 border-t border-y2k-border">
              <button
                type="button"
                onClick={() => setPillarModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro"
              >
                {editingPillar ? 'Salvar' : 'Criar Pilar'}
              </button>
            </div>
          </form>
        </ViewportModal>
      )}

      {/* Goal / Milestone Creation & Edit Modal — ALWAYS centered in device viewport */}
      {goalModal && (
        <ViewportModal
          onClose={() => setGoalModal(null)}
          maxWidthClass="max-w-md"
          cardClassName="p-5 sm:p-6"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
            <h3 className="font-display font-bold text-base text-y2k-ink">
              {goalModal.existing
                ? 'Editar Meta / Marco'
                : goalModal.mode === 'pillar'
                  ? 'Nova Meta Estrategica'
                  : 'Novo Marco Temporal 2027'}
            </h3>
            <button
              type="button"
              onClick={() => setGoalModal(null)}
              className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={submitGoalModal} className="space-y-3.5">
            {!goalModal.existing && snapshot.pillars.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-y2k-lilacSoft/60 border border-y2k-border">
                <button
                  type="button"
                  onClick={() => setGoalModal({ ...goalModal, mode: 'pillar' })}
                  className={`py-1.5 rounded-lg text-xs font-display transition ${
                    goalModal.mode === 'pillar'
                      ? 'bg-white text-y2k-ink font-semibold shadow-xs'
                      : 'text-y2k-muted hover:text-y2k-ink'
                  }`}
                >
                  Meta de Pilar
                </button>
                <button
                  type="button"
                  onClick={() => setGoalModal({ ...goalModal, mode: 'period' })}
                  className={`py-1.5 rounded-lg text-xs font-display transition ${
                    goalModal.mode === 'period'
                      ? 'bg-white text-y2k-ink font-semibold shadow-xs'
                      : 'text-y2k-muted hover:text-y2k-ink'
                  }`}
                >
                  Marco por Periodo
                </button>
              </div>
            )}

            {goalModal.mode === 'pillar' ? (
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">Pilar</label>
                <select
                  value={goalModal.pillarId}
                  onChange={(e) => setGoalModal({ ...goalModal, pillarId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                >
                  {snapshot.pillars.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">Escala</label>
                  <select
                    value={goalModal.horizon}
                    onChange={(e) => {
                      const nextH = e.target.value as RoadmapHorizon;
                      setGoalModal({
                        ...goalModal,
                        horizon: nextH,
                        periodKey: PERIODS[nextH][0].key,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                  >
                    <option value="semester">Semestre</option>
                    <option value="quarter">Trimestre</option>
                    <option value="month">Mes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">Periodo</label>
                  <select
                    value={goalModal.periodKey}
                    onChange={(e) => setGoalModal({ ...goalModal, periodKey: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
                  >
                    {PERIODS[goalModal.horizon].map((per) => (
                      <option key={per.key} value={per.key}>
                        {per.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Descricao da Meta / Marco *
              </label>
              <textarea
                rows={3}
                required
                autoFocus
                value={goalModal.text}
                onChange={(e) => setGoalModal({ ...goalModal, text: e.target.value })}
                placeholder="Ex: Concluir portfolio full-stack, Reserva financeira..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>

            <div className="pt-2.5 flex justify-end gap-2 border-t border-y2k-border">
              <button
                type="button"
                onClick={() => setGoalModal(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro"
              >
                {goalModal.existing ? 'Salvar' : 'Criar Meta'}
              </button>
            </div>
          </form>
        </ViewportModal>
      )}
    </section>
  );
}
