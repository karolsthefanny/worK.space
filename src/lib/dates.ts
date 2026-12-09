/**
 * Motor de datas do worK.space. Trabalha sempre com datas locais ISO
 * (YYYY-MM-DD), sem fuso, para que "hoje" seja o dia do relógio do usuário.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export const WEEKDAY_LABELS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const MONTH_LABELS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toISODate(parseISODate(value)) === value;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, amount: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + amount);
  return toISODate(d);
}

/** Diferença em dias (a - b). */
export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000);
}

/** 1 = segunda ... 7 = domingo */
export function isoWeekday(iso: string): number {
  const js = parseISODate(iso).getDay();
  return js === 0 ? 7 : js;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, 1 - isoWeekday(iso));
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

export function monthDayDate(year: number, month1: number, day: number): string {
  return `${year}-${pad(month1)}-${pad(Math.min(day, daysInMonth(year, month1)))}`;
}

/** Próxima data (>= from) com o dia do mês informado. */
export function nextMonthDay(fromIso: string, day: number): string {
  const d = parseISODate(fromIso);
  let year = d.getFullYear();
  let month = d.getMonth() + 1;
  let candidate = monthDayDate(year, month, day);
  if (candidate < fromIso) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    candidate = monthDayDate(year, month, day);
  }
  return candidate;
}

/** Próxima data (>= from) no dia da semana informado (1-7). */
export function nextWeekday(fromIso: string, weekday: number): string {
  return addDays(fromIso, (weekday - isoWeekday(fromIso) + 7) % 7);
}

export function formatDayMonth(iso: string): string {
  const d = parseISODate(iso);
  return `${pad(d.getDate())} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatBR(iso: string): string {
  const d = parseISODate(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatWeekRange(weekStart: string): string {
  const end = addDays(weekStart, 6);
  return `${formatDayMonth(weekStart)} – ${formatDayMonth(end)} ${parseISODate(end).getFullYear()}`;
}

export type DueTone = 'today' | 'soon' | 'future' | 'overdue';

export function relativeDue(date: string, today: string): { label: string; tone: DueTone } {
  const diff = diffDays(date, today);
  if (diff === 0) return { label: 'Hoje', tone: 'today' };
  if (diff === 1) return { label: 'Amanhã', tone: 'soon' };
  if (diff > 1) return { label: `Faltam ${diff} dias`, tone: diff <= 3 ? 'soon' : 'future' };
  if (diff === -1) return { label: 'Atrasada há 1 dia', tone: 'overdue' };
  return { label: `Atrasada há ${-diff} dias`, tone: 'overdue' };
}

/**
 * Calcula a data da Pascoa (algoritmo de Meeus/Jones/Butcher) para derivar
 * feriados moveis nacionais (Carnaval, Sexta-Feira Santa, Corpus Christi).
 */
function easterDate(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Retorna o nome do feriado nacional brasileiro caso a data seja feriado. */
export function getBrazilianHolidayName(iso: string): string | null {
  const year = Number(iso.slice(0, 4));
  const mmdd = iso.slice(5, 10);

  const fixed: Record<string, string> = {
    '01-01': 'Confraternizacao Universal',
    '04-21': 'Tiradentes',
    '05-01': 'Dia do Trabalho',
    '09-07': 'Independencia do Brasil',
    '10-12': 'Nossa Senhora Aparecida',
    '11-02': 'Finados',
    '11-15': 'Proclamacao da Republica',
    '11-20': 'Dia da Consciencia Negra',
    '12-25': 'Natal',
  };
  if (fixed[mmdd]) return fixed[mmdd];

  const easter = easterDate(year);
  if (iso === addDays(easter, -48) || iso === addDays(easter, -47)) return 'Carnaval';
  if (iso === addDays(easter, -2)) return 'Sexta-Feira Santa';
  if (iso === addDays(easter, 60)) return 'Corpus Christi';

  return null;
}

export interface AdjustedWorkDate {
  effectiveDate: string;
  originalDate: string;
  pulledForward: boolean;
  reason: string | null;
}

/**
 * Regra da vertente Trabalho: se a data cair em sabado, domingo, feriado nacional
 * ou dia marcado pelo usuario como folga ("sem trabalho"), antecipa automaticamente
 * para o dia util imediatamente anterior.
 */
export function adjustWorkDate(iso: string, offDays: Set<string>): AdjustedWorkDate {
  let cursor = iso;
  let firstReason: string | null = null;

  for (let guard = 0; guard < 15; guard += 1) {
    const wd = isoWeekday(cursor);
    const holiday = getBrazilianHolidayName(cursor);
    const isOff = offDays.has(cursor);

    if (wd === 6) {
      firstReason = firstReason ?? 'Sabado';
      cursor = addDays(cursor, -1);
      continue;
    }
    if (wd === 7) {
      firstReason = firstReason ?? 'Domingo';
      cursor = addDays(cursor, -1);
      continue;
    }
    if (holiday) {
      firstReason = firstReason ?? `Feriado (${holiday})`;
      cursor = addDays(cursor, -1);
      continue;
    }
    if (isOff) {
      firstReason = firstReason ?? 'Dia de folga';
      cursor = addDays(cursor, -1);
      continue;
    }
    break;
  }

  return {
    effectiveDate: cursor,
    originalDate: iso,
    pulledForward: cursor !== iso,
    reason: firstReason,
  };
}
