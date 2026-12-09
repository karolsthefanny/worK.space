'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { VisionItem, VisionKind } from '@/types/workspace';

interface VisionTabProps {
  vision: VisionItem[];
  onToggleVision: (item: VisionItem) => void;
  onAddVision: (input: {
    kind: VisionKind;
    group_key: string;
    group_title: string;
    group_badge: string;
    group_color: string;
    text: string;
  }) => Promise<void>;
}

interface VisionGroup {
  group_key: string;
  group_title: string;
  group_badge: string;
  group_color: string;
  items: VisionItem[];
}

function groupByKind(items: VisionItem[], kind: VisionKind): VisionGroup[] {
  const map = new Map<string, VisionGroup>();
  items
    .filter((i) => i.kind === kind)
    .forEach((item) => {
      const existing = map.get(item.group_key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.group_key, {
          group_key: item.group_key,
          group_title: item.group_title,
          group_badge: item.group_badge,
          group_color: item.group_color,
          items: [item],
        });
      }
    });
  return Array.from(map.values());
}

export default function VisionTab({
  vision,
  onToggleVision,
  onAddVision,
}: VisionTabProps) {
  const [scale, setScale] = useState<'semester' | 'quarter' | 'month'>(
    'semester'
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const pillars = groupByKind(vision, 'pillar_goal');
  const roadmapGroups = groupByKind(vision, scale);

  const pillarItems = vision.filter((v) => v.kind === 'pillar_goal');
  const doneGoals = pillarItems.filter((g) => g.done).length;

  async function submitGroupItem(kind: VisionKind, grp: VisionGroup) {
    const key = `${kind}:${grp.group_key}`;
    const val = (drafts[key] ?? '').trim();
    if (!val) return;
    await onAddVision({
      kind,
      group_key: grp.group_key,
      group_title: grp.group_title,
      group_badge: grp.group_badge,
      group_color: grp.group_color,
      text: val,
    });
    setDrafts((prev) => ({ ...prev, [key]: '' }));
  }

  return (
    <section className="animate-tab space-y-6">
      {/* Banner */}
      <div className="glass-card rounded-2xl p-5 shadow-retro-pink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink">
              STRATEGIC HORIZON // 2027
            </span>
            <span className="font-mono text-[10px] text-y2k-muted">
              /workaspace/
            </span>
          </div>
          <h2 className="font-display text-xl font-bold text-y2k-ink">
            wor<span className="brand-k">K</span>.space // Vision Board e
            Roadmap 2027
          </h2>
          <p className="text-xs text-y2k-muted">
            Planejamento anual por pilares estrategicos, semestres, trimestres e
            visao mensal.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white/90 px-3.5 py-2 rounded-xl border border-y2k-border shadow-retro">
          <span className="font-mono text-xs text-y2k-muted">Metas 2027:</span>
          <span className="font-mono text-sm font-bold text-y2k-ink">
            {doneGoals}/{pillarItems.length} metas
          </span>
        </div>
      </div>

      {/* 4 Strategic Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {pillars.map((pil) => {
          const tagStyle =
            pil.group_color === 'pink'
              ? 'bg-y2k-pinkSoft border-y2k-pink/60'
              : pil.group_color === 'cyan'
                ? 'bg-y2k-cyanSoft border-y2k-cyan/60'
                : 'bg-y2k-lilacSoft border-y2k-lilac/60';
          const draftKey = `pillar_goal:${pil.group_key}`;

          return (
            <div
              key={pil.group_key}
              className="glass-card rounded-2xl p-4 shadow-retro flex flex-col justify-between"
            >
              <div>
                <span
                  className={`inline-block font-mono text-[10px] px-2.5 py-0.5 rounded-full border ${tagStyle} text-y2k-ink mb-2`}
                >
                  {pil.group_badge}
                </span>
                <h3 className="font-display font-bold text-base text-y2k-ink mb-3">
                  {pil.group_title}
                </h3>
                <div className="space-y-2 mb-3">
                  {pil.items.map((g) => (
                    <label
                      key={g.id}
                      className="flex items-start gap-2 p-2 rounded-xl bg-white/90 border border-y2k-border hover:border-y2k-ink/30 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        className="clean-checkbox mt-0.5"
                        checked={g.done}
                        onChange={() => onToggleVision(g)}
                      />
                      <span
                        className={`leading-snug ${
                          g.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                        }`}
                      >
                        {g.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-1 pt-2 border-t border-y2k-border">
                <input
                  type="text"
                  value={drafts[draftKey] ?? ''}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [draftKey]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitGroupItem('pillar_goal', pil);
                  }}
                  placeholder="Adicionar meta 2027..."
                  className="w-full px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-[11px] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => submitGroupItem('pillar_goal', pil)}
                  className="px-2 py-1 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
                  title="Adicionar meta"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Temporal Horizon Selector */}
      <div className="glass-card rounded-2xl p-5 shadow-retro">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-y2k-border">
          <div>
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Desdobramento Temporal 2027
            </h3>
            <p className="text-xs text-y2k-muted">
              Marque entregas concluidas ou adicione novas metas em cada periodo.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-y2k-lilacSoft/80 border border-y2k-border self-start sm:self-auto">
            {(
              [
                { key: 'semester', label: 'Semestres (2027.1 / 2027.2)' },
                { key: 'quarter', label: 'Trimestres (Q1-Q4)' },
                { key: 'month', label: 'Visao Mensal (Jan-Dez)' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setScale(btn.key)}
                className={`px-3 py-1 rounded-lg text-xs font-display transition ${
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
          {roadmapGroups.map((blk) => {
            const draftKey = `${scale}:${blk.group_key}`;
            return (
              <div
                key={blk.group_key}
                className="p-4 rounded-2xl bg-white/90 border border-y2k-border flex flex-col justify-between space-y-2.5"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-display font-bold text-sm text-y2k-ink">
                      {blk.group_title}
                    </h4>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/60 text-y2k-ink">
                      {blk.group_badge}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {blk.items.map((it) => (
                      <label
                        key={it.id}
                        className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-y2k-lilacSoft/40 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          className="clean-checkbox mt-0.5"
                          checked={it.done}
                          onChange={() => onToggleVision(it)}
                        />
                        <span
                          className={
                            it.done
                              ? 'line-through text-y2k-muted'
                              : 'text-y2k-ink'
                          }
                        >
                          {it.text}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex gap-1 pt-2 border-t border-y2k-border">
                  <input
                    type="text"
                    value={drafts[draftKey] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [draftKey]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitGroupItem(scale, blk);
                    }}
                    placeholder="Nova meta neste periodo..."
                    className="w-full px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-[11px] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => submitGroupItem(scale, blk)}
                    className="px-2 py-1 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink"
                    title="Adicionar meta"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
