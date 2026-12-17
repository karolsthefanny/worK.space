'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Check,
  X,
  AlertCircle,
} from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';
import ViewportModal from './ViewportModal';

// Limites explicitos de escopo do Timer de Foco
const MIN_FOCUS_SECONDS = 15 * 60; // minimo de 15 minutos
const MAX_FOCUS_SECONDS = 2 * 60 * 60; // maximo de 2 horas
const TIMER_STORAGE_KEY = 'worKspace:focusTimer';

interface PersistedTimer {
  sessionSeconds: number;
  remaining: number;
  running: boolean;
  endTimestamp: number | null;
}

function readPersistedTimer(): PersistedTimer | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimer>;
    if (
      typeof parsed.sessionSeconds === 'number' &&
      typeof parsed.remaining === 'number' &&
      typeof parsed.running === 'boolean'
    ) {
      return {
        sessionSeconds: Math.min(MAX_FOCUS_SECONDS, Math.max(MIN_FOCUS_SECONDS, parsed.sessionSeconds)),
        remaining: Math.max(0, parsed.remaining),
        running: parsed.running,
        endTimestamp: typeof parsed.endTimestamp === 'number' ? parsed.endTimestamp : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writePersistedTimer(state: PersistedTimer) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

const PRESETS: Array<{ label: string; seconds: number }> = [
  { label: '15m', seconds: 15 * 60 },
  { label: '20m', seconds: 20 * 60 },
  { label: '25m', seconds: 25 * 60 },
  { label: '30m', seconds: 30 * 60 },
  { label: '45m', seconds: 45 * 60 },
  { label: '1h', seconds: 60 * 60 },
  { label: '1h30', seconds: 90 * 60 },
  { label: '2h', seconds: 120 * 60 },
];

const HOURS_LIST = [0, 1, 2];
const SIXTY_LIST = Array.from({ length: 60 }, (_, i) => i);

const pad2 = (n: number) => String(n).padStart(2, '0');

function splitHMS(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return { h, m, s };
}

function formatHMS(totalSeconds: number): string {
  const { h, m, s } = splitHMS(totalSeconds);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function formatHumanDuration(totalSeconds: number): string {
  const { h, m, s } = splitHMS(totalSeconds);
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 && h === 0) parts.push(`${s}s`);
  return parts.join(' ') || '0m';
}

function WheelColumn({
  label,
  values,
  selected,
  onSelect,
}: {
  label: string;
  values: number[];
  selected: number;
  onSelect: (v: number) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const item = el.querySelector<HTMLButtonElement>(`[data-val="${selected}"]`);
    if (item) {
      el.scrollTo({
        top: item.offsetTop - el.clientHeight / 2 + item.clientHeight / 2,
        behavior: 'smooth',
      });
    }
  }, [selected]);

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const idx = values.indexOf(selected);
    const nextIdx =
      e.deltaY > 0
        ? Math.min(values.length - 1, idx + 1)
        : Math.max(0, idx - 1);
    onSelect(values[nextIdx]);
  }

  return (
    <div className="flex flex-col items-center">
      <span className="font-mono text-[10px] text-y2k-muted uppercase mb-1">
        {label}
      </span>
      <div
        ref={listRef}
        onWheel={handleWheel}
        className="h-32 w-16 overflow-y-auto snap-y snap-mandatory rounded-xl bg-y2k-lilacSoft/50 border border-y2k-border py-10 space-y-1"
      >
        {values.map((v) => {
          const active = v === selected;
          return (
            <button
              key={v}
              type="button"
              data-val={v}
              onClick={() => onSelect(v)}
              className={`w-full py-1 text-center font-mono text-sm snap-center transition ${active
                  ? 'font-bold text-y2k-ink bg-white rounded-lg shadow-xs'
                  : 'text-y2k-muted hover:text-y2k-ink'
                }`}
            >
              {pad2(v)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CustomFocusTimer() {
  const { snapshot, recordFocusSession } = useWorkspace();

  const defaultSeconds = Math.min(
    MAX_FOCUS_SECONDS,
    Math.max(MIN_FOCUS_SECONDS, (snapshot.profile.default_focus_minutes || 30) * 60)
  );

  const [sessionSeconds, setSessionSeconds] = useState(defaultSeconds);
  const [remaining, setRemaining] = useState(defaultSeconds);
  const [running, setRunning] = useState(false);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Popover state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickH, setPickH] = useState(() => splitHMS(defaultSeconds).h);
  const [pickM, setPickM] = useState(() => splitHMS(defaultSeconds).m);
  const [pickS, setPickS] = useState(() => splitHMS(defaultSeconds).s);
  const [directMinutes, setDirectMinutes] = useState('');
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  // Silent completion visual alert
  const [completedModal, setCompletedModal] = useState<{
    focusedSeconds: number;
  } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastDefaultRef = useRef(defaultSeconds);

  // Restore timer state across page reloads
  useEffect(() => {
    const saved = readPersistedTimer();
    if (saved) {
      setSessionSeconds(saved.sessionSeconds);
      if (saved.running && saved.endTimestamp) {
        const left = Math.max(0, Math.ceil((saved.endTimestamp - Date.now()) / 1000));
        if (left > 0) {
          setRemaining(left);
          setEndTimestamp(saved.endTimestamp);
          setRunning(true);
        } else {
          setRemaining(0);
          setEndTimestamp(null);
          setRunning(false);
          setCompletedModal({ focusedSeconds: saved.sessionSeconds });
        }
      } else {
        setRemaining(saved.remaining);
        setEndTimestamp(null);
        setRunning(false);
      }
    }
    setHydrated(true);
  }, []);

  // Persist timer state whenever it changes
  useEffect(() => {
    if (!hydrated) return;
    writePersistedTimer({ sessionSeconds, remaining, running, endTimestamp });
  }, [hydrated, sessionSeconds, remaining, running, endTimestamp]);

  // Sync default focus duration when profile changes and timer is idle at full duration
  useEffect(() => {
    if (!hydrated) return;
    if (lastDefaultRef.current !== defaultSeconds) {
      lastDefaultRef.current = defaultSeconds;
      if (!running && remaining === sessionSeconds) {
        setSessionSeconds(defaultSeconds);
        setRemaining(defaultSeconds);
        setEndTimestamp(null);
      }
    }
  }, [defaultSeconds, hydrated, running, remaining, sessionSeconds]);

  // Wall-clock accurate countdown (survives background tab throttling & reloads)
  useEffect(() => {
    if (!running || !endTimestamp) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
      if (left <= 0) {
        setRunning(false);
        setEndTimestamp(null);
        setRemaining(0);
        setCompletedModal({ focusedSeconds: sessionSeconds });
      } else {
        setRemaining(left);
      }
    };
    tick();
    timerRef.current = setInterval(tick, 500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running, endTimestamp, sessionSeconds]);

  function startTimer(customRemaining?: number) {
    const base = customRemaining ?? (remaining === 0 ? sessionSeconds : remaining);
    setRemaining(base);
    setEndTimestamp(Date.now() + base * 1000);
    setRunning(true);
  }

  function pauseTimer() {
    if (endTimestamp) {
      const left = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
      setRemaining(left);
    }
    setRunning(false);
    setEndTimestamp(null);
  }

  function resetTimer() {
    setRunning(false);
    setEndTimestamp(null);
    setRemaining(sessionSeconds);
  }

  function applyDuration(rawSeconds: number) {
    let clamped = rawSeconds;
    if (rawSeconds < MIN_FOCUS_SECONDS || rawSeconds > MAX_FOCUS_SECONDS) {
      clamped = Math.min(MAX_FOCUS_SECONDS, Math.max(MIN_FOCUS_SECONDS, rawSeconds));
      setLimitNotice('Sessoes de foco devem ter entre 15 min e 2h');
    } else {
      setLimitNotice(null);
    }

    const { h, m, s } = splitHMS(clamped);
    setPickH(h);
    setPickM(m);
    setPickS(s);
    setRunning(false);
    setEndTimestamp(null);
    setSessionSeconds(clamped);
    setRemaining(clamped);
  }

  function openPicker() {
    const { h, m, s } = splitHMS(sessionSeconds);
    setPickH(h);
    setPickM(m);
    setPickS(s);
    setDirectMinutes(String(Math.round(sessionSeconds / 60)));
    setLimitNotice(null);
    setPickerOpen((o) => !o);
  }

  function handleDirectMinutesChange(val: string) {
    setDirectMinutes(val);
    const num = Number(val);
    if (!Number.isFinite(num) || val.trim() === '') return;
    const totalSec = Math.round(num * 60);
    const { h, m, s } = splitHMS(Math.max(0, totalSec));
    setPickH(Math.min(2, h));
    setPickM(h > 2 ? 0 : m);
    setPickS(s);
  }

  function confirmPicker() {
    const typedMin = Number(directMinutes);
    const fromWheels = pickH * 3600 + pickM * 60 + pickS;
    const raw =
      directMinutes.trim() !== '' &&
        Number.isFinite(typedMin) &&
        Math.round(typedMin * 60) !== fromWheels &&
        Math.abs(Math.round(typedMin * 60) - fromWheels) >= 60
        ? Math.round(typedMin * 60)
        : fromWheels;

    applyDuration(raw);
    setPickerOpen(false);
  }

  const progressPct =
    sessionSeconds > 0
      ? Math.min(100, Math.round(((sessionSeconds - remaining) / sessionSeconds) * 100))
      : 0;

  return (
    <div className="relative">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-y2k-cyanSoft/70 via-white to-y2k-lilacSoft/70 border border-y2k-border text-center space-y-3">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-y2k-muted uppercase">
            TIMER DE FOCO
          </span>
          <button
            type="button"
            onClick={openPicker}
            className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-lg bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-lilacSoft transition"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Personalizar</span>
          </button>
        </div>

        {/* Clickable Clock */}
        <button
          type="button"
          onClick={openPicker}
          title="Clique para personalizar duracao"
          className="font-mono text-3xl sm:text-4xl font-bold text-y2k-ink tracking-wider hover:opacity-80 transition block mx-auto"
        >
          {formatHMS(remaining)}
        </button>

        {/* Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden border border-y2k-border/60">
          <div
            className="h-full bg-gradient-to-r from-y2k-pink via-y2k-lilac to-y2k-cyan transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-1.5">
          {!running ? (
            <button
              type="button"
              onClick={() => startTimer()}
              className="px-3.5 py-1.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs inline-flex items-center gap-1 shadow-retro"
            >
              <Play className="w-3 h-3" />
              <span>Play</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={pauseTimer}
              className="px-3.5 py-1.5 rounded-xl bg-y2k-pinkSoft border border-y2k-pink text-y2k-ink font-display font-semibold text-xs inline-flex items-center gap-1"
            >
              <Pause className="w-3 h-3" />
              <span>Pausar</span>
            </button>
          )}
          <button
            type="button"
            onClick={resetTimer}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink font-mono text-xs inline-flex items-center gap-1 hover:bg-y2k-lilacSoft transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Quick Preset Chips ("Horarios Quebrados") */}
        <div className="flex flex-wrap items-center justify-center gap-1 pt-1">
          {PRESETS.map((p) => {
            const active = sessionSeconds === p.seconds;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => applyDuration(p.seconds)}
                className={`font-mono text-[10px] px-2 py-0.5 rounded-full border transition ${active
                    ? 'bg-y2k-ink text-white border-y2k-ink font-bold'
                    : 'bg-white border-y2k-border text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft'
                  }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {limitNotice && (
          <div className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{limitNotice}</span>
          </div>
        )}
      </div>

      {/* Custom Scroll Picker Modal — centered in device viewport */}
      {pickerOpen && (
        <ViewportModal
          onClose={() => setPickerOpen(false)}
          maxWidthClass="max-w-sm"
          cardClassName="p-5 space-y-4"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-y2k-border">
            <span className="font-display font-bold text-sm text-y2k-ink">
              Personalizar Tempo (15m a 2h)
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Scrollable Columns (HH : MM : SS) */}
          <div className="flex items-center justify-center gap-2.5">
            <WheelColumn
              label="Horas"
              values={HOURS_LIST}
              selected={pickH}
              onSelect={(v) => {
                setPickH(v);
                setDirectMinutes(String(v * 60 + pickM));
              }}
            />
            <span className="font-mono font-bold text-y2k-muted pt-4">:</span>
            <WheelColumn
              label="Min"
              values={SIXTY_LIST}
              selected={pickM}
              onSelect={(v) => {
                setPickM(v);
                setDirectMinutes(String(pickH * 60 + v));
              }}
            />
            <span className="font-mono font-bold text-y2k-muted pt-4">:</span>
            <WheelColumn
              label="Seg"
              values={SIXTY_LIST}
              selected={pickS}
              onSelect={setPickS}
            />
          </div>

          {/* Direct Minutes Input */}
          <div className="flex items-center gap-2 pt-2 border-t border-y2k-border">
            <label className="font-mono text-[11px] text-y2k-muted whitespace-nowrap">
              Ou digite min:
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={directMinutes}
              onChange={(e) => handleDirectMinutesChange(e.target.value)}
              placeholder="Ex: 45"
              className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
            />
            <button
              type="button"
              onClick={confirmPicker}
              className="px-4 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs inline-flex items-center gap-1 shrink-0 shadow-retro"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aplicar</span>
            </button>
          </div>
        </ViewportModal>
      )}

      {/* Silent Visual Completion Alert Modal (No Audio) — centered in device viewport */}
      {completedModal && (
        <ViewportModal
          onClose={() => setCompletedModal(null)}
          maxWidthClass="max-w-sm"
          cardClassName="p-6 text-center animate-glow-pulse border-2 border-y2k-cyan space-y-4"
        >
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-3 py-1 rounded-full bg-gradient-to-r from-y2k-pinkSoft via-y2k-lilacSoft to-y2k-cyanSoft border border-y2k-border text-y2k-ink">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sessao Concluida!</span>
          </div>

          <div>
            <h3 className="font-display text-2xl font-bold text-y2k-ink">
              {formatHumanDuration(completedModal.focusedSeconds)} de foco
            </h3>
            <p className="text-xs text-y2k-muted mt-1">
              Registre este bloco no seu historico de foco.
            </p>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={async () => {
                const mins = Math.max(1, Math.round(completedModal.focusedSeconds / 60));
                setCompletedModal(null);
                resetTimer();
                await recordFocusSession(mins);
              }}
              className="flex-1 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:opacity-90 transition"
            >
              Registrar e Fechar
            </button>
            <button
              type="button"
              onClick={async () => {
                const mins = Math.max(1, Math.round(completedModal.focusedSeconds / 60));
                setCompletedModal(null);
                await recordFocusSession(mins);
                startTimer(sessionSeconds);
              }}
              className="flex-1 py-2.5 rounded-xl bg-y2k-cyanSoft border border-y2k-cyan text-y2k-ink font-display font-semibold text-xs hover:brightness-95 transition"
            >
              Nova Sessao
            </button>
          </div>
        </ViewportModal>
      )}
    </div>
  );
}
