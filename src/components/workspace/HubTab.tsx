'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Headphones,
  ArrowRight,
  Plus,
  X,
  Target,
  FlaskConical,
  Archive,
} from 'lucide-react';
import type { TaskItem } from '@/types/workspace';

interface HubTabProps {
  pote1: TaskItem[];
  pote3: TaskItem[];
  academico: TaskItem[];
  trabalho: TaskItem[];
  onToggleSimpleTask: (task: TaskItem) => void;
  onQuickCompleteWorkTask: (task: TaskItem) => void;
  onAddPote1: (title: string) => Promise<void>;
  onAddPote3: (title: string) => Promise<void>;
  onDeleteTask: (taskId: string) => void;
  onGoAcademic: () => void;
  onShowToast: (msg: string) => void;
}

export default function HubTab({
  pote1,
  pote3,
  academico,
  trabalho,
  onToggleSimpleTask,
  onQuickCompleteWorkTask,
  onAddPote1,
  onAddPote3,
  onDeleteTask,
  onGoAcademic,
  onShowToast,
}: HubTabProps) {
  const [feedFilter, setFeedFilter] = useState<
    'Todas' | 'Academico' | 'Trabalho' | 'Pessoal'
  >('Todas');
  const [newPote1, setNewPote1] = useState('');
  const [newPote3, setNewPote3] = useState('');

  // Pomodoro state (30:00)
  const [pomoSeconds, setPomoSeconds] = useState(30 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!pomoRunning) return;
    timerRef.current = setInterval(() => {
      setPomoSeconds((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          onShowToast('Microdose de 30:00 concluida. Hora de pausar.');
          return 30 * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [pomoRunning, onShowToast]);

  const minutes = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
  const seconds = String(pomoSeconds % 60).padStart(2, '0');

  const totalWork = trabalho.length;
  const doneWork = trabalho.filter((t) => t.status === 'completed').length;
  const totalPote1 = pote1.length;
  const donePote1 = pote1.filter((t) => t.status === 'completed').length;
  const totalSubjects = academico.length;
  const doneSubjects = academico.filter((s) => s.status === 'completed').length;

  const totalAll = totalWork + totalPote1 + totalSubjects;
  const doneAll = doneWork + donePote1 + doneSubjects;
  const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;

  async function submitPote1() {
    const val = newPote1.trim();
    if (!val) return;
    await onAddPote1(val);
    setNewPote1('');
  }

  async function submitPote3() {
    const val = newPote3.trim();
    if (!val) return;
    await onAddPote3(val);
    setNewPote3('');
  }

  interface FeedRow {
    id: string;
    tag: 'Academico' | 'Trabalho' | 'Pessoal';
    badgeStyle: string;
    title: string;
    sub: string;
    done: boolean;
    onToggle: () => void;
  }

  const unifiedFeed: FeedRow[] = [
    ...pote1.map((p) => ({
      id: `p1-${p.id}`,
      tag: 'Academico' as const,
      badgeStyle: 'bg-y2k-cyanSoft border-y2k-cyan/70',
      title: p.title,
      sub: p.meta || 'Pote 1',
      done: p.status === 'completed',
      onToggle: () => onToggleSimpleTask(p),
    })),
    ...academico.slice(0, 2).map((s) => ({
      id: `ac-${s.id}`,
      tag: 'Academico' as const,
      badgeStyle: 'bg-y2k-cyanSoft border-y2k-cyan/70',
      title: `${s.title} (${s.deadline})`,
      sub: s.category,
      done: s.status === 'completed',
      onToggle: () => onToggleSimpleTask(s),
    })),
    ...trabalho.slice(0, 6).map((w) => ({
      id: `wt-${w.id}`,
      tag: 'Trabalho' as const,
      badgeStyle: 'bg-y2k-lilacSoft border-y2k-lilac/70',
      title: w.title,
      sub: `Prazo: ${w.deadline} | ${w.category}`,
      done: w.status === 'completed',
      onToggle: () => onQuickCompleteWorkTask(w),
    })),
    ...pote3.map((pk) => ({
      id: `pk-${pk.id}`,
      tag: 'Pessoal' as const,
      badgeStyle: 'bg-y2k-pinkSoft border-y2k-pink/70',
      title: pk.title,
      sub: `Estacionamento | ${pk.category || 'Ideia'}`,
      done: pk.status === 'completed',
      onToggle: () => onToggleSimpleTask(pk),
    })),
  ];

  const filteredFeed =
    feedFilter === 'Todas'
      ? unifiedFeed
      : unifiedFeed.filter((item) => item.tag === feedFilter);

  return (
    <section className="animate-tab space-y-6">
      {/* 4 Executive Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="glass-card rounded-2xl p-4 shadow-retro flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-y2k-muted">
              Tarefas Totais
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border">
              WORKSPACE
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold text-y2k-ink">
              {totalAll}
            </span>
            <span className="font-mono text-[11px] text-y2k-muted">
              itens ativos
            </span>
          </div>
          <p className="font-mono text-[10px] text-y2k-muted mt-2">
            Academico + Fiscal + 2027
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 shadow-retro-pink flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-y2k-muted">
              Concluidas
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/60">
              FEITO
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold text-y2k-ink">
              {doneAll}
            </span>
            <span className="text-xs text-y2k-muted">finalizadas</span>
          </div>
          <p className="font-mono text-[10px] text-y2k-muted mt-2">
            Ritmo de menor atrito
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 shadow-retro flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-y2k-muted">
              Progresso Geral
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border">
              STATUS
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold text-y2k-ink">
              {pct}%
            </span>
            <span className="font-mono text-[11px] text-y2k-muted">
              {doneAll}/{totalAll}
            </span>
          </div>
          <div className="w-full bg-y2k-lilacSoft h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-y2k-pink via-y2k-lilac to-y2k-cyan h-full rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 shadow-retro-cyan flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-y2k-muted">
              Foco Academico
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70">
              PROVA 06/10
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-bold text-y2k-ink">
              LFC
            </span>
            <span className="text-xs text-y2k-muted">+ Eng. Dados</span>
          </div>
          <p className="font-mono text-[10px] text-y2k-muted mt-2">
            30m Pomodoro + Audio Bus
          </p>
        </div>
      </div>

      {/* Sistema dos 3 Potes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Pote 1 */}
        <div className="glass-card rounded-2xl p-5 shadow-retro-pink flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/70 font-semibold text-y2k-ink">
                <Target className="w-3 h-3" />
                POTE 1 / MUST-DO DE HOJE
              </span>
              <span className="font-mono text-xs text-y2k-muted">
                {donePote1}/{totalPote1}
              </span>
            </div>
            <h2 className="font-display text-base font-bold text-y2k-ink mb-1">
              Max. 3 Acoes Criticas
            </h2>
            <p className="text-xs text-y2k-muted mb-3.5">
              Vitorias rapidas + entregas inadiaveis para destravar o dia.
            </p>

            <div className="space-y-2.5">
              {pote1.map((item) => {
                const done = item.status === 'completed';
                return (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white/90 border border-y2k-border group"
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        className="clean-checkbox mt-0.5"
                        checked={done}
                        onChange={() => onToggleSimpleTask(item)}
                      />
                      <div className="text-xs">
                        <span
                          className={`font-semibold block ${
                            done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="font-mono text-[10px] text-y2k-muted">
                          {item.meta || 'Adicionado hoje'}
                        </span>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(item.id)}
                      title="Remover"
                      className="opacity-0 group-hover:opacity-100 text-y2k-muted hover:text-rose-600 p-1 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex gap-1.5">
            <input
              type="text"
              value={newPote1}
              onChange={(e) => setNewPote1(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitPote1();
              }}
              placeholder="Nova acao (max 3 ativas)..."
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
            <button
              type="button"
              onClick={submitPote1}
              className="px-3 py-1.5 rounded-xl bg-y2k-pinkSoft hover:bg-y2k-pink/40 border border-y2k-pink text-y2k-ink"
              title="Adicionar ao Pote 1"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pote 2: Pomodoro */}
        <div className="glass-card rounded-2xl p-5 shadow-retro-cyan flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 font-semibold text-y2k-ink">
                <FlaskConical className="w-3 h-3" />
                POTE 2 / MICRODOSE DIARIA
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-y2k-border">
                30-40 MIN
              </span>
            </div>
            <h2 className="font-display text-base font-bold text-y2k-ink mb-1">
              Estudo Ativo Sem Surto
            </h2>
            <p className="text-xs text-y2k-muted mb-3.5">
              Fatiar LFC e Engenharia de Dados antes da prova de 06/10.
            </p>

            <div className="p-4 rounded-2xl bg-gradient-to-r from-y2k-cyanSoft/70 via-white to-y2k-lilacSoft/70 border border-y2k-border text-center mb-3">
              <span className="font-mono text-[10px] text-y2k-muted uppercase block mb-1">
                POMODORO LFC / ENG. DADOS
              </span>
              <div className="font-mono text-4xl font-bold text-y2k-ink tracking-wider mb-3">
                {minutes}:{seconds}
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPomoRunning(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs hover:bg-y2k-ink/90 transition inline-flex items-center gap-1.5"
                >
                  <Play className="w-3 h-3" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPomoRunning(false)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink font-mono text-xs hover:bg-y2k-pinkSoft transition inline-flex items-center gap-1.5"
                >
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoSeconds(30 * 60);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink font-mono text-xs hover:bg-y2k-lilacSoft transition inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white/90 border border-y2k-border text-[11px] text-y2k-muted flex items-center gap-2">
              <Headphones className="w-3.5 h-3.5 text-y2k-ink shrink-0" />
              <span>
                <strong className="text-y2k-ink">Onibus 22h:</strong> Ouvir Audio
                Overview do NotebookLM de LFC.
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex items-center justify-between text-[11px]">
            <span className="text-y2k-muted">Provas: 06/10</span>
            <button
              type="button"
              onClick={onGoAcademic}
              className="font-display font-semibold text-y2k-ink hover:underline inline-flex items-center gap-1"
            >
              <span>Ver Grade e Materias</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Pote 3: Estacionamento */}
        <div className="glass-card rounded-2xl p-5 shadow-retro flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-lilac/80 font-semibold text-y2k-ink">
                <Archive className="w-3 h-3" />
                POTE 3 / ESTACIONAMENTO
              </span>
              <span className="font-mono text-xs text-y2k-muted">
                {pote3.length} itens
              </span>
            </div>
            <h2 className="font-display text-base font-bold text-y2k-ink mb-1">
              Em Espera (Sem Culpa)
            </h2>
            <p className="text-xs text-y2k-muted mb-3.5">
              Ideias e demandas futuras anotadas para nao roubar foco agora.
            </p>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {pote3.map((pk) => (
                <div
                  key={pk.id}
                  className="p-2.5 rounded-xl bg-white/90 border border-y2k-border flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-y2k-ink truncate">
                      {pk.title}
                    </p>
                    <span className="font-mono text-[10px] text-y2k-muted">
                      {pk.category || 'Estacionado'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(pk.id)}
                    title="Remover"
                    className="text-y2k-muted hover:text-rose-600 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-y2k-border flex gap-1.5">
            <input
              type="text"
              value={newPote3}
              onChange={(e) => setNewPote3(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitPote3();
              }}
              placeholder="Adicionar ideia ao estacionamento..."
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
            />
            <button
              type="button"
              onClick={submitPote3}
              className="px-3 py-1.5 rounded-xl bg-y2k-lilacSoft hover:bg-y2k-lilac/40 border border-y2k-lilac text-y2k-ink"
              title="Adicionar ao Estacionamento"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Feed */}
      <div className="glass-card rounded-2xl p-5 shadow-retro">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-y2k-border">
          <div>
            <h3 className="font-display text-base font-bold text-y2k-ink flex items-center gap-2">
              <span>Feed Unificado de Pendencias e Prazos</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border">
                TUDO EM UM
              </span>
            </h3>
            <p className="text-xs text-y2k-muted">
              Demandas urgentes do trabalho, faculdade e pessoal — conclua direto
              daqui.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['Todas', 'Academico', 'Trabalho', 'Pessoal'] as const).map(
              (tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setFeedFilter(tag)}
                  className={`px-3 py-1 rounded-lg text-[11px] transition ${
                    feedFilter === tag
                      ? 'font-semibold bg-y2k-ink text-white'
                      : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                  }`}
                >
                  {tag}
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredFeed.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-white/90 border border-y2k-border flex items-start justify-between gap-2.5 hover:shadow-xs transition"
            >
              <div className="min-w-0">
                <span
                  className={`inline-block font-mono text-[10px] px-2 py-0.5 rounded-full border ${item.badgeStyle} text-y2k-ink mb-1`}
                >
                  {item.tag}
                </span>
                <p
                  className={`text-xs font-semibold leading-snug ${
                    item.done ? 'line-through text-y2k-muted' : 'text-y2k-ink'
                  }`}
                >
                  {item.title}
                </p>
                <span className="font-mono text-[10px] text-y2k-muted block mt-0.5">
                  {item.sub}
                </span>
              </div>
              <input
                type="checkbox"
                className="clean-checkbox mt-1"
                checked={item.done}
                onChange={item.onToggle}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
