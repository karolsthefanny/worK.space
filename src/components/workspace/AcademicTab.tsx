'use client';

import { Award, RotateCcw } from 'lucide-react';
import type { TaskItem, WeeklyScheduleDay } from '@/types/workspace';

interface AcademicTabProps {
  schedule: WeeklyScheduleDay[];
  subjects: TaskItem[];
  ritual: TaskItem[];
  onToggleSimpleTask: (task: TaskItem) => void;
  onResetRitual: () => void;
}

function blockToneClass(tone: string): string {
  switch (tone) {
    case 'amber':
      return 'bg-amber-100/70 border-amber-300';
    case 'lilac':
      return 'bg-y2k-lilacSoft/60 border-y2k-border';
    case 'cyan':
      return 'bg-y2k-cyanSoft/70 border-y2k-cyan/70';
    case 'muted':
      return 'bg-slate-50 border-slate-200';
    case 'emerald':
      return 'bg-emerald-50/70 border-emerald-200';
    case 'pink':
      return 'bg-y2k-pinkSoft/60 border-y2k-pink/60';
    default:
      return 'bg-white/90 border-y2k-border';
  }
}

export default function AcademicTab({
  schedule,
  subjects,
  ritual,
  onToggleSimpleTask,
  onResetRitual,
}: AcademicTabProps) {
  return (
    <section className="animate-tab space-y-6">
      {/* Grade Semanal & Janelas Reais */}
      <div className="glass-card rounded-2xl p-5 shadow-retro">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-y2k-border">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-y2k-ink">
                Grade Semanal e Janelas Reais
              </h2>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70">
                SEG-DOM
              </span>
            </div>
            <p className="text-xs text-y2k-muted">
              Mapeamento realista de trabalho, deslocamento UFS, aulas e janelas
              de microdose.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-3 py-1 rounded-full bg-amber-100/90 border border-amber-300 text-amber-900 font-semibold self-start sm:self-auto">
            <Award className="w-3.5 h-3.5" />
            <span>Destaque Ouro: Segunda sem aula a noite</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {schedule.map((day) => {
            const cardStyle =
              day.highlight === 'amber'
                ? 'bg-gradient-to-b from-amber-50/90 to-white border-amber-300'
                : day.highlight === 'pink'
                  ? 'bg-gradient-to-b from-y2k-pinkSoft/60 to-white border-y2k-pink/70'
                  : 'bg-white/85 border-y2k-border';

            return (
              <div
                key={day.day}
                className={`rounded-xl border p-3 flex flex-col justify-between ${cardStyle}`}
              >
                <div>
                  <div
                    className={`flex items-center justify-between pb-1.5 mb-2 border-b ${
                      day.highlight === 'amber'
                        ? 'border-amber-200'
                        : 'border-y2k-border'
                    }`}
                  >
                    <span className="font-display font-bold text-xs text-y2k-ink">
                      {day.day}
                    </span>
                    <span
                      className={`font-mono text-[10px] ${
                        day.highlight === 'amber'
                          ? 'px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 font-bold'
                          : 'text-y2k-muted'
                      }`}
                    >
                      {day.badge}
                    </span>
                  </div>

                  <div className="space-y-2 text-[11px]">
                    {day.blocks.map((blk, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-lg border ${blockToneClass(
                          blk.tone
                        )}`}
                      >
                        <span className="font-mono text-[10px] text-y2k-muted block">
                          {blk.time}
                        </span>
                        <span className="text-y2k-ink font-medium leading-snug block">
                          {blk.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <span
                  className={`font-mono text-[10px] mt-2.5 block ${
                    day.highlight === 'amber'
                      ? 'text-amber-800'
                      : 'text-y2k-muted'
                  }`}
                >
                  {day.footer}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Disciplinas + Ritual Semanal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 shadow-retro">
          <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-y2k-border">
            <div>
              <h3 className="font-display text-base font-bold text-y2k-ink">
                Disciplinas e Foco do Semestre (UFS)
              </h3>
              <p className="text-xs text-y2k-muted">
                Clique para registrar progresso de estudo ou marcar revisao
                concluida.
              </p>
            </div>
            <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border">
              {subjects.length} MATERIAS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {subjects.map((sub) => {
              const done = sub.status === 'completed';
              return (
                <label
                  key={sub.id}
                  className={`p-3.5 rounded-xl bg-white/90 border ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : 'border-y2k-border'
                  } flex items-start gap-2.5 cursor-pointer hover:border-y2k-ink/30 transition`}
                >
                  <input
                    type="checkbox"
                    className="clean-checkbox mt-0.5"
                    checked={done}
                    onChange={() => onToggleSimpleTask(sub)}
                  />
                  <div className="text-xs flex-1">
                    <div className="flex items-center justify-between gap-1 flex-wrap mb-1">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border text-y2k-ink font-semibold">
                        {sub.deadline || 'Em andamento'}
                      </span>
                      <span className="font-mono text-[10px] text-y2k-muted">
                        {sub.category}
                      </span>
                    </div>
                    <strong
                      className={`block font-display text-sm mb-0.5 ${
                        done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                      }`}
                    >
                      {sub.title}
                    </strong>
                    <span className="text-[11px] text-y2k-muted leading-snug block">
                      {sub.notes}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 shadow-retro-pink flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-y2k-border">
              <div>
                <h3 className="font-display text-base font-bold text-y2k-ink">
                  Ritual Minha Rotina em Ordem
                </h3>
                <p className="text-xs text-y2k-muted">
                  Checklist semanal rapido de 15 minutos.
                </p>
              </div>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/60 font-bold">
                15 MIN
              </span>
            </div>

            <div className="space-y-2.5">
              {ritual.map((r) => {
                const done = r.status === 'completed';
                return (
                  <label
                    key={r.id}
                    className="p-3 rounded-xl bg-white/90 border border-y2k-border flex items-start gap-2.5 cursor-pointer hover:bg-y2k-pinkSoft/30 transition"
                  >
                    <input
                      type="checkbox"
                      className="clean-checkbox mt-0.5"
                      checked={done}
                      onChange={() => onToggleSimpleTask(r)}
                    />
                    <div className="text-xs flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-y2k-pinkSoft border border-y2k-pink/60 font-bold text-y2k-ink">
                          {r.meta || '00'}
                        </span>
                        <strong
                          className={`font-display ${
                            done
                              ? 'line-through text-y2k-muted'
                              : 'text-y2k-ink'
                          }`}
                        >
                          {r.title}
                        </strong>
                      </div>
                      <p className="text-[11px] text-y2k-muted">{r.notes}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex items-center justify-between">
            <span className="font-mono text-[10px] text-y2k-muted">
              Feito e melhor que perfeito
            </span>
            <button
              type="button"
              onClick={onResetRitual}
              className="font-mono text-[11px] text-y2k-ink hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Desmarcar ritual</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
