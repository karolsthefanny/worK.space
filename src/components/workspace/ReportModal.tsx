'use client';

import { useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Award,
  Sparkles,
  CheckCircle2,
  Clock,
  TrendingUp,
  Flame,
  CheckSquare,
  Calendar,
} from 'lucide-react';
import {
  addDays,
  daysInMonth,
  formatBR,
  formatWeekRange,
  isoWeekday,
  MONTH_LABELS,
  parseISODate,
  startOfWeek,
  toISODate,
  WEEKDAY_LABELS,
} from '@/lib/dates';
import { DOMAIN_META, DOMAINS, isOccurrenceDone, occurrencesInRange } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Domain } from '@/types/workspace';

type ReportScope = 'weekly' | 'monthly';
type CardTheme = 'pastel' | 'cyber';
type CardFormat = 'story' | 'post';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function ReportModal({ onClose }: { onClose: () => void }) {
  const { snapshot, today, showToast } = useWorkspace();

  const [scope, setScope] = useState<ReportScope>('weekly');
  const [format, setFormat] = useState<CardFormat>('story');
  const [cardTheme, setCardTheme] = useState<CardTheme>(
    snapshot.profile.theme === 'dark' ? 'cyber' : 'pastel'
  );
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));

  const todayDate = parseISODate(today);
  const [monthCursor, setMonthCursor] = useState({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth() + 1,
  });

  const range = useMemo(() => {
    if (scope === 'weekly') {
      return {
        start: weekStart,
        end: addDays(weekStart, 6),
        label: formatWeekRange(weekStart),
        tag: 'RESUMO SEMANAL',
      };
    }
    const { year, month } = monthCursor;
    const padM = String(month).padStart(2, '0');
    const lastDay = String(daysInMonth(year, month)).padStart(2, '0');
    return {
      start: `${year}-${padM}-01`,
      end: `${year}-${padM}-${lastDay}`,
      label: `${MONTH_LABELS[month - 1]} ${year}`,
      tag: 'RESUMO MENSAL',
    };
  }, [scope, weekStart, monthCursor]);

  const metrics = useMemo(() => {
    const perDomain: Record<Domain, { total: number; done: number }> = {
      academic: { total: 0, done: 0 },
      work: { total: 0, done: 0 },
      personal: { total: 0, done: 0 },
    };
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]; // Mon..Sun
    const includedTaskIds = new Set<string>();

    snapshot.tasks.forEach((task) => {
      if (task.due_date) {
        const occs = occurrencesInRange(task, range.start, range.end);
        if (occs.length > 0) includedTaskIds.add(task.id);
        occs.forEach((d) => {
          perDomain[task.domain].total += 1;
          const done = isOccurrenceDone(task, d);
          if (done) {
            perDomain[task.domain].done += 1;
            weekdayCounts[isoWeekday(d) - 1] += 2;
          } else {
            weekdayCounts[isoWeekday(d) - 1] += 1;
          }
        });
      } else {
        const completedIso = task.completed_at
          ? toISODate(new Date(task.completed_at))
          : null;
        const completedInRange =
          task.status === 'completed' &&
          (!completedIso || (completedIso >= range.start && completedIso <= range.end));
        const activeNow = task.status !== 'completed';

        if (completedInRange || activeNow) {
          includedTaskIds.add(task.id);
          perDomain[task.domain].total += 1;
          if (task.status === 'completed') {
            perDomain[task.domain].done += 1;
            if (completedIso) weekdayCounts[isoWeekday(completedIso) - 1] += 2;
          }
        }
      }
    });

    const total =
      perDomain.academic.total + perDomain.work.total + perDomain.personal.total;
    const done =
      perDomain.academic.done + perDomain.work.done + perDomain.personal.done;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    // Top Linha
    let topDomain: Domain | null = null;
    let bestScore = 0;
    for (const d of DOMAINS) {
      const score = perDomain[d].done * 1000 + perDomain[d].total;
      if (score > bestScore) {
        bestScore = score;
        topDomain = d;
      }
    }

    // Subtasks / entregas internas
    const periodSubs = snapshot.subitems.filter((s) => includedTaskIds.has(s.task_id));
    const totalSubs = periodSubs.length;
    const doneSubs = periodSubs.filter((s) => s.done).length;

    // Dia de Pico (Peak weekday)
    let peakIdx = -1;
    let peakVal = 0;
    weekdayCounts.forEach((val, i) => {
      if (val > peakVal) {
        peakVal = val;
        peakIdx = i;
      }
    });
    const peakDay = peakIdx >= 0 ? WEEKDAY_LABELS[peakIdx] : 'Em inicio';

    // Indice de Ritmo
    const paceLabel =
      total === 0
        ? 'Planejando'
        : pct === 100
          ? '100% Impecavel'
          : pct >= 75
            ? 'Ritmo Forte'
            : pct >= 45
              ? 'Consistente'
              : 'Em Evolucao';

    // Metas batidas
    const achievedGoals = snapshot.goals.filter((g) => g.done).map((g) => g.text);
    const dynamicAchievements: string[] = [];
    if (total > 0 && done === total) {
      dynamicAchievements.push('100% das tasks do periodo concluidas');
    }
    const mustDoTasks = snapshot.tasks.filter((t) => t.pot === 'must_do');
    if (mustDoTasks.length > 0 && mustDoTasks.every((t) => t.status === 'completed')) {
      dynamicAchievements.push('Pote must-do-hoje 100% concluido');
    }
    if (doneSubs >= 5 && doneSubs === totalSubs) {
      dynamicAchievements.push(`Todas as ${doneSubs} subtasks concluidas`);
    }

    return {
      total,
      done,
      pct,
      perDomain,
      topDomain,
      totalSubs,
      doneSubs,
      peakDay,
      paceLabel,
      wins: [...dynamicAchievements, ...achievedGoals],
    };
  }, [snapshot.tasks, snapshot.subitems, snapshot.goals, range]);

  function stepPeriod(dir: -1 | 1) {
    if (scope === 'weekly') {
      setWeekStart((w) => addDays(w, dir * 7));
    } else {
      setMonthCursor((curr) => {
        let m = curr.month + dir;
        let y = curr.year;
        if (m < 1) {
          m = 12;
          y -= 1;
        } else if (m > 12) {
          m = 1;
          y += 1;
        }
        return { year: y, month: m };
      });
    }
  }

  async function downloadPng() {
    const isStory = format === 'story';
    const W = 1080;
    const H = isStory ? 1920 : 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logoImg = await loadImage('/logo-horizontal.png');

    const isCyber = cardTheme === 'cyber';
    const ink = isCyber ? '#F4F0FF' : '#2D223C';
    const muted = isCyber ? '#A99EC9' : '#685B7E';
    const cardBg = isCyber ? 'rgba(33, 27, 54, 0.92)' : 'rgba(255, 255, 255, 0.9)';
    const innerBg = isCyber ? '#1B1530' : '#FFFFFF';
    const borderCol = isCyber ? '#382E5C' : '#E5D9F8';

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    if (isCyber) {
      bgGrad.addColorStop(0, '#241A42');
      bgGrad.addColorStop(0.5, '#161224');
      bgGrad.addColorStop(1, '#131B2E');
    } else {
      bgGrad.addColorStop(0, '#FFF5F9');
      bgGrad.addColorStop(0.5, '#F6F2FF');
      bgGrad.addColorStop(1, '#EEFCFF');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Decorative Y2K pastel orbs
    ctx.save();
    ctx.globalAlpha = isCyber ? 0.24 : 0.38;
    ctx.fillStyle = '#FFA6CE';
    ctx.beginPath();
    ctx.arc(150, 180, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7AE2F0';
    ctx.beginPath();
    ctx.arc(W - 140, H - 200, 280, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#CBB2FE';
    ctx.beginPath();
    ctx.arc(W - 180, H * 0.42, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Outer Glass Frame
    const padX = 68;
    const padY = isStory ? 86 : 64;
    roundRect(ctx, padX, padY, W - padX * 2, H - padY * 2, 48);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    const innerX = 120;
    const innerW = W - innerX * 2;
    let curY = padY + 62;

    // Top Badge Pill
    ctx.fillStyle = muted;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(range.tag, innerX, curY);
    curY += 26;

    // Horizontal Brand Logo (logo-horizontal.png: 438x104)
    if (logoImg) {
      const logoH = isStory ? 76 : 64;
      const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
      if (isCyber) {
        roundRect(ctx, innerX, curY, logoW + 36, logoH + 22, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.fill();
        ctx.drawImage(logoImg, innerX + 18, curY + 11, logoW, logoH);
        curY += logoH + 56;
      } else {
        ctx.drawImage(logoImg, innerX, curY + 4, logoW, logoH);
        curY += logoH + 42;
      }
    } else {
      ctx.fillStyle = ink;
      ctx.font = '700 54px "Space Grotesk", sans-serif';
      ctx.fillText('worK.space', innerX, curY + 52);
      curY += 86;
    }

    // Handle + Date Range
    const handle = snapshot.profile.username
      ? `@${snapshot.profile.username}`
      : snapshot.profile.full_name || 'Meu Progresso';
    ctx.fillStyle = muted;
    ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${handle}  |  ${range.label}`, innerX, curY);
    curY += isStory ? 44 : 32;

    // 1. HERO SCORE BOX
    const heroH = isStory ? 260 : 225;
    roundRect(ctx, innerX, curY, innerW, heroH, 34);
    ctx.fillStyle = isCyber ? '#1B1530' : '#FAF7FF';
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('TASKS CONCLUIDAS', innerX + 44, curY + 54);

    ctx.fillStyle = ink;
    ctx.font = `700 ${isStory ? 96 : 82}px "Space Grotesk", sans-serif`;
    ctx.fillText(`${metrics.done}/${metrics.total}`, innerX + 44, curY + (isStory ? 156 : 142));

    ctx.font = '700 48px "JetBrains Mono", monospace';
    ctx.fillStyle = '#C084FC';
    ctx.textAlign = 'right';
    ctx.fillText(`${metrics.pct}%`, innerX + innerW - 44, curY + (isStory ? 148 : 136));
    ctx.textAlign = 'left';

    const barY = curY + heroH - 54;
    const barMaxW = innerW - 88;
    roundRect(ctx, innerX + 44, barY, barMaxW, 22, 11);
    ctx.fillStyle = isCyber ? '#2D244C' : '#EDE5FF';
    ctx.fill();
    if (metrics.pct > 0) {
      roundRect(ctx, innerX + 44, barY, Math.max(24, (barMaxW * metrics.pct) / 100), 22, 11);
      const barGrad = ctx.createLinearGradient(innerX + 44, 0, innerX + innerW - 44, 0);
      barGrad.addColorStop(0, '#FFA6CE');
      barGrad.addColorStop(0.5, '#CBB2FE');
      barGrad.addColorStop(1, '#7AE2F0');
      ctx.fillStyle = barGrad;
      ctx.fill();
    }
    curY += heroH + (isStory ? 34 : 26);

    // 2. MAIOR LINHA DE TASKS BOX
    const lineH = isStory ? 330 : 295;
    roundRect(ctx, innerX, curY, innerW, lineH, 34);
    ctx.fillStyle = innerBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('MAIOR LINHA DE TASKS', innerX + 44, curY + 52);

    const topLabel = metrics.topDomain
      ? `${DOMAIN_META[metrics.topDomain].label} (${metrics.perDomain[metrics.topDomain].done}/${metrics.perDomain[metrics.topDomain].total} concluidas)`
      : 'Sem tasks registradas no periodo';
    ctx.fillStyle = ink;
    ctx.font = '700 38px "Space Grotesk", sans-serif';
    ctx.fillText(topLabel, innerX + 44, curY + 106);

    const domainColors: Record<Domain, string> = {
      academic: '#7AE2F0',
      work: '#CBB2FE',
      personal: '#FFA6CE',
    };

    DOMAINS.forEach((d, idx) => {
      const rowY = curY + 166 + idx * (isStory ? 54 : 46);
      const st = metrics.perDomain[d];
      const dPct = st.total > 0 ? Math.round((st.done / st.total) * 100) : 0;

      ctx.fillStyle = ink;
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(DOMAIN_META[d].label, innerX + 44, rowY);

      ctx.fillStyle = muted;
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${st.done}/${st.total}`, innerX + innerW - 44, rowY);
      ctx.textAlign = 'left';

      const trackX = innerX + 235;
      const trackW = innerW - 395;
      roundRect(ctx, trackX, rowY - 17, trackW, 18, 9);
      ctx.fillStyle = isCyber ? '#2D244C' : '#F3EEFF';
      ctx.fill();
      if (dPct > 0) {
        roundRect(ctx, trackX, rowY - 17, Math.max(18, (trackW * dPct) / 100), 18, 9);
        ctx.fillStyle = domainColors[d];
        ctx.fill();
      }
    });
    curY += lineH + (isStory ? 34 : 26);

    // 3. STORY EXTRA METRICS GRID (3 Mini Cards side by side in Story 9:16!)
    if (isStory) {
      const gap = 22;
      const cardW = Math.floor((innerW - gap * 2) / 3);
      const miniH = 215;

      const totalFocused = snapshot.profile.total_focused_minutes || 0;
      const focusStr =
        totalFocused >= 60
          ? `${Math.floor(totalFocused / 60)}h ${totalFocused % 60}m`
          : `${totalFocused}m`;

      const miniCards = [
        {
          label: 'DIA DE PICO',
          val: metrics.peakDay,
          sub: 'maior tracao',
          accent: '#FFA6CE',
        },
        {
          label: 'SUBTASKS',
          val: `${metrics.doneSubs}/${metrics.totalSubs}`,
          sub: 'itens internos',
          accent: '#7AE2F0',
        },
        {
          label: 'RITMO & FOCO',
          val: focusStr,
          sub: metrics.paceLabel,
          accent: '#CBB2FE',
        },
      ];

      miniCards.forEach((mc, i) => {
        const mx = innerX + i * (cardW + gap);
        roundRect(ctx, mx, curY, cardW, miniH, 28);
        ctx.fillStyle = innerBg;
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.stroke();

        // Top accent bar
        roundRect(ctx, mx + 26, curY + 26, 48, 8, 4);
        ctx.fillStyle = mc.accent;
        ctx.fill();

        ctx.fillStyle = muted;
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.fillText(mc.label, mx + 26, curY + 68);

        ctx.fillStyle = ink;
        ctx.font = '700 36px "Space Grotesk", sans-serif';
        ctx.fillText(mc.val, mx + 26, curY + 126);

        ctx.fillStyle = muted;
        ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(mc.sub, mx + 26, curY + 170);
      });

      curY += miniH + 34;
    }

    // 4. METAS BATIDAS BOX (Fills cleanly down to the footer)
    const footerSpace = isStory ? 115 : 55;
    const goalsH = Math.max(210, H - padY - footerSpace - curY);
    roundRect(ctx, innerX, curY, innerW, goalsH, 34);
    ctx.fillStyle = isCyber ? '#1B1530' : '#FFF7FB';
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('METAS E CONQUISTAS', innerX + 44, curY + 54);

    if (metrics.wins.length > 0) {
      ctx.fillStyle = ink;
      ctx.font = '700 34px "Space Grotesk", sans-serif';
      ctx.fillText(`${metrics.wins.length} meta(s) batida(s)!`, innerX + 44, curY + 106);

      const maxGoals = isStory ? 4 : 3;
      ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
      metrics.wins.slice(0, maxGoals).forEach((w, i) => {
        const clean = w.length > 50 ? `${w.slice(0, 47)}...` : w;
        ctx.fillStyle = ink;
        ctx.fillText(`• ${clean}`, innerX + 44, curY + 158 + i * 44);
      });
    } else {
      ctx.fillStyle = ink;
      ctx.font = '700 32px "Space Grotesk", sans-serif';
      ctx.fillText(`${metrics.paceLabel} no periodo`, innerX + 44, curY + 112);
      ctx.fillStyle = muted;
      ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Construindo consistencia dia apos dia.', innerX + 44, curY + 162);
    }

    // 5. STORY FOOTER SIGNATURE
    if (isStory) {
      const footY = H - padY - 38;
      ctx.fillStyle = muted;
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText('MEU WORKSPACE PESSOAL', innerX, footY);
      ctx.textAlign = 'right';
      ctx.fillText(formatBR(today), innerX + innerW, footY);
      ctx.textAlign = 'left';
    }

    const link = document.createElement('a');
    link.download = `workspace-${format}-${scope}-${today}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(
      isStory
        ? 'Story 9:16 (1080x1920) baixado!'
        : 'Post 4:5 (1080x1350) baixado!'
    );
  }

  const isCyber = cardTheme === 'cyber';
  const isStory = format === 'story';
  const totalFocused = snapshot.profile.total_focused_minutes || 0;
  const focusStr =
    totalFocused >= 60
      ? `${Math.floor(totalFocused / 60)}h ${totalFocused % 60}m`
      : `${totalFocused}m`;

  return (
    <div
      className="fixed inset-0 z-50 bg-y2k-ink/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-card bg-white rounded-3xl w-full max-w-2xl p-5 sm:p-6 shadow-soft-lilac flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-y2k-border">
          <div>
            <h3 className="font-display font-bold text-base text-y2k-ink">
              Relatorio Instagramavel
            </h3>
            <p className="text-xs text-y2k-muted">
              Escolha semanal ou mensal e baixe em formato Story (9:16) ou Post (4:5).
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Weekly / Monthly Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-y2k-lilacSoft border border-y2k-border">
              <button
                type="button"
                onClick={() => setScope('weekly')}
                className={`px-3 py-1 rounded-lg text-xs font-display transition ${
                  scope === 'weekly'
                    ? 'font-semibold bg-y2k-ink text-white'
                    : 'font-medium text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Semanal
              </button>
              <button
                type="button"
                onClick={() => setScope('monthly')}
                className={`px-3 py-1 rounded-lg text-xs font-display transition ${
                  scope === 'monthly'
                    ? 'font-semibold bg-y2k-ink text-white'
                    : 'font-medium text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Mensal
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Period + Format (9:16 vs 4:5) + Theme Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              className="p-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-lilacSoft"
              title="Periodo anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs font-semibold px-3 py-1 rounded-xl bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink">
              {range.label}
            </span>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              className="p-1.5 rounded-xl bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-lilacSoft"
              title="Proximo periodo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {/* Format Switcher: 9:16 Story vs 4:5 Post */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-y2k-lilacSoft/70 border border-y2k-border">
              <button
                type="button"
                onClick={() => setFormat('story')}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition ${
                  format === 'story'
                    ? 'bg-y2k-ink text-white font-bold'
                    : 'text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Story 9:16
              </button>
              <button
                type="button"
                onClick={() => setFormat('post')}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition ${
                  format === 'post'
                    ? 'bg-y2k-ink text-white font-bold'
                    : 'text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                Post 4:5
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCardTheme(cardTheme === 'pastel' ? 'cyber' : 'pastel')}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border ${
                isCyber
                  ? 'border-[#7AE2F0] font-bold bg-[#161224] text-[#F4F0FF]'
                  : 'border-y2k-border font-bold bg-[#FFF5F9] text-[#2D223C]'
              }`}
            >
              {isCyber ? 'Tema: Cyber' : 'Tema: Pastel'}
            </button>
          </div>
        </div>

        {/* LIVE INSTAGRAM STORY (9:16) / POST (4:5) PREVIEW */}
        <div className="flex-1 overflow-y-auto py-2">
          <div
            className={`mx-auto w-full ${
              isStory ? 'max-w-[370px] min-h-[640px]' : 'max-w-[420px]'
            } rounded-[30px] p-5 border shadow-soft-lilac flex flex-col justify-between gap-3.5 transition ${
              isCyber
                ? 'bg-gradient-to-br from-[#241A42] via-[#161224] to-[#131B2E] border-[#382E5C] text-[#F4F0FF]'
                : 'bg-gradient-to-br from-[#FFF5F9] via-[#F6F2FF] to-[#EEFCFF] border-[#E5D9F8] text-[#2D223C]'
            }`}
          >
            <div className="space-y-3.5">
              {/* Card Header with Horizontal Logo */}
              <div className="space-y-1.5">
                <span
                  className={`font-mono text-[10px] font-bold tracking-wider block ${
                    isCyber ? 'text-[#7AE2F0]' : 'text-[#685B7E]'
                  }`}
                >
                  {range.tag}
                </span>

                <div
                  className={`inline-flex items-center ${
                    isCyber ? 'bg-white/95 px-3 py-1.5 rounded-xl' : ''
                  }`}
                >
                  <img
                    src="/logo-horizontal.png"
                    alt="worK.space"
                    className="h-7 w-auto object-contain"
                  />
                </div>

                <span
                  className={`font-mono text-[11px] block ${
                    isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                  }`}
                >
                  {snapshot.profile.username
                    ? `@${snapshot.profile.username}`
                    : snapshot.profile.full_name}{' '}
                  / {range.label}
                </span>
              </div>

              {/* 1. Hero X/Y Completed */}
              <div
                className={`p-4 rounded-2xl border space-y-2 ${
                  isCyber
                    ? 'bg-[#211B36]/90 border-[#382E5C]'
                    : 'bg-white/90 border-[#E5D9F8]'
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <div>
                    <span
                      className={`font-mono text-[10px] uppercase block ${
                        isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                      }`}
                    >
                      Tasks Concluidas
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="font-display text-3xl font-bold">
                        {metrics.done}/{metrics.total}
                      </span>
                      <span
                        className={`text-[11px] ${
                          isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                        }`}
                      >
                        concluidas
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-2xl font-bold brand-k">
                    {metrics.pct}%
                  </span>
                </div>

                <div
                  className={`w-full h-2 rounded-full overflow-hidden ${
                    isCyber ? 'bg-[#161224]' : 'bg-[#F5F0FF]'
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFA6CE] via-[#CBB2FE] to-[#7AE2F0] transition-all duration-500"
                    style={{ width: `${metrics.pct}%` }}
                  />
                </div>
              </div>

              {/* 2. Maior Linha de Tasks */}
              <div
                className={`p-4 rounded-2xl border space-y-2.5 ${
                  isCyber
                    ? 'bg-[#211B36]/90 border-[#382E5C]'
                    : 'bg-white/90 border-[#E5D9F8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span
                      className={`font-mono text-[10px] uppercase block ${
                        isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                      }`}
                    >
                      Maior Linha de Tasks
                    </span>
                    <div className="font-display font-bold text-sm flex items-center gap-1.5 mt-0.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#C084FC]" />
                      <span>
                        {metrics.topDomain
                          ? DOMAIN_META[metrics.topDomain].label
                          : 'Sem registros'}
                      </span>
                    </div>
                  </div>
                  {metrics.topDomain && (
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded-md border ${
                        isCyber
                          ? 'bg-[#161224] border-[#382E5C] text-[#7AE2F0]'
                          : 'bg-[#F5F0FF] border-[#E5D9F8] text-[#2D223C]'
                      }`}
                    >
                      {metrics.perDomain[metrics.topDomain].done}/
                      {metrics.perDomain[metrics.topDomain].total}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {DOMAINS.map((d) => {
                    const st = metrics.perDomain[d];
                    const dPct = st.total > 0 ? Math.round((st.done / st.total) * 100) : 0;
                    const barColor =
                      d === 'academic'
                        ? 'bg-[#7AE2F0]'
                        : d === 'work'
                          ? 'bg-[#CBB2FE]'
                          : 'bg-[#FFA6CE]';
                    return (
                      <div key={d} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium">{DOMAIN_META[d].label}</span>
                          <span
                            className={`font-mono text-[10px] ${
                              isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                            }`}
                          >
                            {st.done}/{st.total} ({dPct}%)
                          </span>
                        </div>
                        <div
                          className={`w-full h-1.5 rounded-full overflow-hidden ${
                            isCyber ? 'bg-[#161224]' : 'bg-[#F5F0FF]'
                          }`}
                        >
                          <div
                            className={`h-full rounded-full ${barColor} transition-all`}
                            style={{ width: `${dPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Extra 3-Card Story Metrics Grid (Dia de Pico | Subtasks | Ritmo & Foco) */}
              {isStory && (
                <div className="grid grid-cols-3 gap-2">
                  <div
                    className={`p-2.5 rounded-2xl border space-y-1 ${
                      isCyber
                        ? 'bg-[#211B36]/90 border-[#382E5C]'
                        : 'bg-white/90 border-[#E5D9F8]'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#F472B6]" />
                    <span
                      className={`font-mono text-[9px] uppercase block ${
                        isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                      }`}
                    >
                      Dia de Pico
                    </span>
                    <p className="font-display font-bold text-xs truncate">
                      {metrics.peakDay}
                    </p>
                  </div>

                  <div
                    className={`p-2.5 rounded-2xl border space-y-1 ${
                      isCyber
                        ? 'bg-[#211B36]/90 border-[#382E5C]'
                        : 'bg-white/90 border-[#E5D9F8]'
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span
                      className={`font-mono text-[9px] uppercase block ${
                        isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                      }`}
                    >
                      Subtasks
                    </span>
                    <p className="font-display font-bold text-xs">
                      {metrics.doneSubs}/{metrics.totalSubs}
                    </p>
                  </div>

                  <div
                    className={`p-2.5 rounded-2xl border space-y-1 ${
                      isCyber
                        ? 'bg-[#211B36]/90 border-[#382E5C]'
                        : 'bg-white/90 border-[#E5D9F8]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-[#C084FC]" />
                    <span
                      className={`font-mono text-[9px] uppercase block ${
                        isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                      }`}
                    >
                      Foco ({focusStr})
                    </span>
                    <p className="font-display font-bold text-[11px] truncate">
                      {metrics.paceLabel}
                    </p>
                  </div>
                </div>
              )}

              {/* 4. Metas Batidas */}
              <div
                className={`p-3.5 rounded-2xl border space-y-1.5 ${
                  isCyber
                    ? 'bg-[#211B36]/90 border-[#382E5C]'
                    : 'bg-white/90 border-[#E5D9F8]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#F472B6]" />
                    <span className="font-display font-bold text-xs">
                      {metrics.wins.length > 0
                        ? `Metas Batidas (${metrics.wins.length})`
                        : 'Metas e Conquistas'}
                    </span>
                  </div>
                  {!isStory && totalFocused > 0 && (
                    <span className="font-mono text-[10px] inline-flex items-center gap-1 opacity-80">
                      <Clock className="w-2.5 h-2.5" />
                      {focusStr}
                    </span>
                  )}
                </div>

                {metrics.wins.length > 0 ? (
                  <ul className="space-y-1">
                    {metrics.wins.slice(0, isStory ? 4 : 3).map((win, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-1.5 text-[11px] leading-snug"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{win}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p
                    className={`text-[11px] flex items-center gap-1.5 ${
                      isCyber ? 'text-[#A99EC9]' : 'text-[#685B7E]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>{metrics.paceLabel} — construindo consistencia dia a dia.</span>
                  </p>
                )}
              </div>
            </div>

            {/* 5. Story Signature Footer */}
            {isStory && (
              <div
                className={`pt-2 border-t flex items-center justify-between font-mono text-[9px] ${
                  isCyber
                    ? 'border-[#382E5C] text-[#A99EC9]'
                    : 'border-[#E5D9F8] text-[#685B7E]'
                }`}
              >
                <span>MEU WORKSPACE PESSOAL</span>
                <span>{formatBR(today)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3.5 mt-2 border-t border-y2k-border flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => void downloadPng()}
            className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-2 hover:opacity-90 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {isStory
                ? 'Baixar Story 9:16 (PNG)'
                : 'Baixar Post 4:5 (PNG)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
