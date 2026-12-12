import * as XLSX from 'xlsx';
import {
  getTodayISO,
  isValidISODate,
  nextMonthDay,
  nextWeekday,
  toISODate,
} from './dates';
import type {
  Domain,
  Pot,
  RecurrenceRule,
  TaskStatus,
  VaultEntry,
} from '@/types/workspace';

export type SmartRecurrenceType = 'none' | 'monthly' | 'weekly' | 'biweekly';

export interface ImportedTaskDraft {
  id: string;
  selected: boolean;
  title: string;
  domain: Domain;
  category: string;
  due_date: string;
  recurrence_rule: RecurrenceRule;
  recurrence_type: SmartRecurrenceType;
  start_day?: number;
  due_day?: number;
  deadline_badge: string;
  status: TaskStatus;
  pot: Pot | '';
  notes: string;
  checklist: string[];
  source: 'table' | 'loose';
}

export interface DetectedVaultClient {
  id: string;
  selected: boolean;
  isDuplicate: boolean;
  client_name: string;
  cnpj: string;
  cpf_login: string;
  access_code: string;
  password: string;
  purpose: string;
}

export interface SmartImportResult {
  tasks: ImportedTaskDraft[];
  vaultClients: DetectedVaultClient[];
  tableCount: number;
}

// Semantic header matchers (case-insensitive)
const DATE_HEADER_RE = /data|prazo|dia|vencimento|per[ií]odo/i;
const ACTIVITY_HEADER_RE = /atividade|tarefa|a[cç][aã]o|descri[cç][aã]o|servi[cç]o|t[ií]tulo|demanda/i;
const SUBITEMS_HEADER_RE = /empresa|cliente|observa|detalhe|quem|cnpj|subitem|checklist/i;
const DOMAIN_HEADER_RE = /linha|vertente|domain|[áa]rea/i;
const CATEGORY_HEADER_RE = /categoria|category|tag|tipo/i;
const STATUS_HEADER_RE = /status|situa[cç][aã]o|estado/i;

// Technical continuation line patterns inside Empresas/Observacoes cell
const CONTINUATION_PREFIX_RE =
  /^(cnpj|cpf|cs|senha|c[óo]d(?:igo)?|processo|proc\.?|login|cep|procura[cç][aã]o|e-?cac|gov)\b/i;
const PURE_DOC_DIGITS_RE =
  /^(?:\d{11}|\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}\.\d{3}\.\d{3}-\d{2})$/;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDomain(raw: string, fallback: Domain): Domain {
  const s = normalizeText(raw);
  if (!s) return fallback;
  if (s.includes('acad') || s.includes('estud') || s.includes('ufs') || s.includes('facul') || s.includes('prova')) {
    return 'academic';
  }
  if (
    s.includes('prof') ||
    s.includes('trab') ||
    s.includes('work') ||
    s.includes('fisc') ||
    s.includes('contab') ||
    s.includes('mei')
  ) {
    return 'work';
  }
  if (s.includes('pess') || s.includes('vida') || s.includes('rotina')) {
    return 'personal';
  }
  return fallback;
}

function parseStatus(raw: string): TaskStatus {
  const s = normalizeText(raw);
  if (s.includes('conc') || s.includes('feit') || s.includes('done') || s.includes('ok')) return 'completed';
  if (s.includes('anda') || s.includes('prog') || s.includes('fazendo')) return 'in-progress';
  return 'pending';
}

interface ParsedDeadline {
  due_date: string;
  recurrence_rule: RecurrenceRule;
  recurrence_type: SmartRecurrenceType;
  start_day?: number;
  due_day?: number;
  deadline_badge: string;
}

/**
 * Smart date & recurrence normalizer:
 * - Single day ("01", "05", "15", "20", "30") -> monthly recurring
 * - Day range ("01-05", "15-20", "01-30") -> start_day & due_day + badge "Dia 01 ao 05"
 * - Textual ("toda segunda", "terca") -> weekly
 * - Textual ("2 vezes", "quinzenal") -> biweekly
 * - Full ISO / BR dates ("2026-10-06", "06/10/2026", "06/10")
 */
function parseSmartDeadline(raw: string, today: string): ParsedDeadline {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return {
      due_date: '',
      recurrence_rule: 'none',
      recurrence_type: 'none',
      deadline_badge: 'Sem prazo',
    };
  }

  const norm = normalizeText(clean);

  // Full ISO date YYYY-MM-DD
  if (isValidISODate(clean)) {
    return {
      due_date: clean,
      recurrence_rule: 'none',
      recurrence_type: 'none',
      deadline_badge: clean,
    };
  }

  // Full BR date DD/MM/YYYY
  const brFull = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (brFull) {
    const iso = `${brFull[3]}-${pad2(Number(brFull[2]))}-${pad2(Number(brFull[1]))}`;
    if (isValidISODate(iso)) {
      return {
        due_date: iso,
        recurrence_rule: 'none',
        recurrence_type: 'none',
        deadline_badge: `${pad2(Number(brFull[1]))}/${pad2(Number(brFull[2]))}/${brFull[3]}`,
      };
    }
  }

  // Short BR date DD/MM
  const brShort = clean.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (brShort) {
    const year = new Date().getFullYear();
    const iso = `${year}-${pad2(Number(brShort[2]))}-${pad2(Number(brShort[1]))}`;
    if (isValidISODate(iso)) {
      return {
        due_date: iso,
        recurrence_rule: 'none',
        recurrence_type: 'none',
        deadline_badge: `${pad2(Number(brShort[1]))}/${pad2(Number(brShort[2]))}`,
      };
    }
  }

  // Range: "01-05", "01 a 05", "Dia 15 - 20"
  const rangeMatch = norm.match(/^(?:dia\s*)?(\d{1,2})\s*(?:-|a|ate|ao)\s*(?:dia\s*)?(\d{1,2})$/);
  if (rangeMatch) {
    const startDay = Math.min(31, Math.max(1, Number(rangeMatch[1])));
    const dueDay = Math.min(31, Math.max(1, Number(rangeMatch[2])));
    return {
      due_date: nextMonthDay(today, dueDay),
      recurrence_rule: 'monthly_day',
      recurrence_type: 'monthly',
      start_day: startDay,
      due_day: dueDay,
      deadline_badge: `Dia ${pad2(startDay)} ao ${pad2(dueDay)}`,
    };
  }

  // Single day number: "01", "5", "Dia 20"
  const singleDay = norm.match(/^(?:dia\s*)?(\d{1,2})$/);
  if (singleDay) {
    const day = Math.min(31, Math.max(1, Number(singleDay[1])));
    return {
      due_date: nextMonthDay(today, day),
      recurrence_rule: 'monthly_day',
      recurrence_type: 'monthly',
      due_day: day,
      deadline_badge: `Todo dia ${pad2(day)}`,
    };
  }

  // Biweekly ("2 vezes", "quinzenal")
  if (norm.includes('2 vezes') || norm.includes('2x') || norm.includes('quinzen')) {
    return {
      due_date: nextMonthDay(today, 15),
      recurrence_rule: 'monthly_day',
      recurrence_type: 'biweekly',
      deadline_badge: 'Quinzenal (2x/mes)',
    };
  }

  // Weekday expressions ("toda segunda", "terca", etc.)
  const weekdayMap: Array<{ key: string; wd: number; label: string }> = [
    { key: 'segunda', wd: 1, label: 'Segunda' },
    { key: 'terca', wd: 2, label: 'Terca' },
    { key: 'quarta', wd: 3, label: 'Quarta' },
    { key: 'quinta', wd: 4, label: 'Quinta' },
    { key: 'sexta', wd: 5, label: 'Sexta' },
    { key: 'sabado', wd: 6, label: 'Sabado' },
    { key: 'domingo', wd: 7, label: 'Domingo' },
  ];
  const hitWeekday = weekdayMap.find((w) => norm.includes(w.key));
  if (hitWeekday) {
    return {
      due_date: nextWeekday(today, hitWeekday.wd),
      recurrence_rule: 'weekly',
      recurrence_type: 'weekly',
      deadline_badge: `Semanal (${hitWeekday.label})`,
    };
  }

  return {
    due_date: '',
    recurrence_rule: 'none',
    recurrence_type: 'none',
    deadline_badge: clean.slice(0, 28),
  };
}

/**
 * Groups sequential lines inside the Empresas/Observacoes cell so technical lines
 * (CNPJ, CPF, CS, SENHA, COD, Processo, Login, CEP, or pure 11/14 digits) attach
 * to the immediately preceding client subitem instead of becoming separate items.
 */
function groupClientLines(rawLines: string[]): string[] {
  const cleaned = rawLines
    .map((l) => l.replace(/^[-*•]\s*/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const grouped: string[] = [];

  for (const line of cleaned) {
    const isContinuation =
      CONTINUATION_PREFIX_RE.test(line) || PURE_DOC_DIGITS_RE.test(line);

    if (isContinuation && grouped.length > 0) {
      const prev = grouped[grouped.length - 1];
      const sep = prev.includes(' | ') ? ' | ' : ' - ';
      grouped[grouped.length - 1] = `${prev}${sep}${line}`;
    } else {
      grouped.push(line);
    }
  }

  return grouped;
}

/**
 * Extracts structured client credentials from a grouped subitem when CNPJ, CPF,
 * SENHA, or CS is present.
 */
function extractVaultCandidate(
  subitem: string,
  purpose: string
): Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'> | null {
  const cnpjMatch =
    subitem.match(/cnpj\s*[:.-]?\s*([\d./-]{14,18})/i) ||
    subitem.match(/\b(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\b/) ||
    subitem.match(/\b(\d{14})\b/);

  const cpfMatch =
    subitem.match(/cpf\s*[:.-]?\s*([\d.-]{11,14})/i) ||
    subitem.match(/\b(\d{3}\.\d{3}\.\d{3}-\d{2})\b/);

  const codeMatch = subitem.match(
    /\b((?:cs|c[óo]d(?:igo)?|proc(?:esso)?|cep)\s*[:.-]?\s*[A-Za-z0-9./-]+)/i
  );

  const passMatch = subitem.match(/senha(?:\s+gov|\s+e-?cac)?\s*[:.-]?\s*([^\s|,;]+)/i);

  const cnpj = cnpjMatch ? cnpjMatch[1].trim() : '';
  const cpf_login = cpfMatch ? cpfMatch[1].trim() : '';
  const access_code = codeMatch ? codeMatch[1].trim() : '';
  const password = passMatch ? passMatch[1].trim() : '';

  if (!cnpj && !cpf_login && !access_code && !password) {
    return null;
  }

  // Derive clean client name from text before first delimiter/keyword
  let namePart = subitem
    .split(/\s*(?:\||-|\(|cnpj|cpf|cs\b|senha|c[óo]d|proc)/i)[0]
    .replace(/[:;,.-]+$/, '')
    .trim();

  if (!namePart || /^\d+$/.test(namePart)) {
    namePart = cnpj || cpf_login || 'Cliente Detectado';
  }

  return {
    client_name: namePart,
    cnpj,
    cpf_login,
    access_code,
    password,
    purpose: purpose.slice(0, 120),
  };
}

function deduplicateVault(
  candidates: Array<Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>>,
  existingVault: VaultEntry[]
): DetectedVaultClient[] {
  const existingCnpjs = new Set(existingVault.map((v) => onlyDigits(v.cnpj)).filter((d) => d.length >= 11));
  const existingCpfs = new Set(existingVault.map((v) => onlyDigits(v.cpf_login)).filter((d) => d.length >= 11));
  const existingNames = new Set(existingVault.map((v) => normalizeText(v.client_name)));

  const merged = new Map<string, Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>>();

  for (const c of candidates) {
    const key =
      onlyDigits(c.cnpj) ||
      onlyDigits(c.cpf_login) ||
      normalizeText(c.client_name);
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, { ...c });
    } else {
      merged.set(key, {
        client_name: prev.client_name.length >= c.client_name.length ? prev.client_name : c.client_name,
        cnpj: prev.cnpj || c.cnpj,
        cpf_login: prev.cpf_login || c.cpf_login,
        access_code: prev.access_code || c.access_code,
        password: prev.password || c.password,
        purpose: prev.purpose || c.purpose,
      });
    }
  }

  const out: DetectedVaultClient[] = [];
  let idx = 0;
  merged.forEach((item) => {
    const cnpjDig = onlyDigits(item.cnpj);
    const cpfDig = onlyDigits(item.cpf_login);
    const isDuplicate =
      (cnpjDig.length >= 11 && existingCnpjs.has(cnpjDig)) ||
      (cpfDig.length >= 11 && existingCpfs.has(cpfDig)) ||
      existingNames.has(normalizeText(item.client_name));

    out.push({
      id: `vault-imp-${idx++}-${Date.now()}`,
      selected: !isDuplicate,
      isDuplicate,
      ...item,
    });
  });

  return out;
}

/**
 * Extracts multi-line text from a table cell (<td>/<th>) preserving <br>, <p>, <li> boundaries.
 */
function extractCellLines(cell: Element): string[] {
  const clone = cell.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('br').forEach((br) => {
    br.replaceWith('\n');
  });
  clone.querySelectorAll('p, li, div').forEach((block) => {
    block.append('\n');
  });
  return (clone.textContent ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Converts a 2D matrix of multi-line cells (from HTML <table> or SheetJS) into
 * Parent Tasks + Grouped Subitems + Detected Vault Credentials.
 */
function matrixToSmartResult(
  matrix: string[][][],
  defaultDomain: Domain,
  today: string,
  seedId: string
): {
  tasks: ImportedTaskDraft[];
  vaultCandidates: Array<Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>>;
} {
  if (!matrix.length) return { tasks: [], vaultCandidates: [] };

  const headerText = matrix[0].map((lines) => lines.join(' ').trim());
  const dateIdx = headerText.findIndex((h) => DATE_HEADER_RE.test(h));
  const actIdx = headerText.findIndex((h) => ACTIVITY_HEADER_RE.test(h));
  const subIdx = headerText.findIndex((h) => SUBITEMS_HEADER_RE.test(h));
  const domIdx = headerText.findIndex((h) => DOMAIN_HEADER_RE.test(h));
  const catIdx = headerText.findIndex((h) => CATEGORY_HEADER_RE.test(h));
  const statusIdx = headerText.findIndex((h) => STATUS_HEADER_RE.test(h));

  const hasHeader = dateIdx >= 0 || actIdx >= 0 || subIdx >= 0;
  const colCount = matrix[0].length;

  // Semantic fallbacks when a 3-column table has no explicit header
  const finalDateIdx = hasHeader ? dateIdx : colCount >= 2 ? 0 : -1;
  const finalActIdx = hasHeader ? (actIdx >= 0 ? actIdx : colCount >= 2 ? 1 : 0) : colCount >= 2 ? 1 : 0;
  const finalSubIdx = hasHeader ? subIdx : colCount >= 3 ? 2 : -1;

  const dataRows = hasHeader ? matrix.slice(1) : matrix;
  const tasks: ImportedTaskDraft[] = [];
  const vaultCandidates: Array<Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>> = [];

  dataRows.forEach((row, rIdx) => {
    const actLines = finalActIdx >= 0 ? row[finalActIdx] ?? [] : [];
    const title = actLines.join(' ').replace(/\s+/g, ' ').trim();
    if (!title) return;

    const dateRaw = finalDateIdx >= 0 ? (row[finalDateIdx] ?? []).join(' ').trim() : '';
    const parsedDate = parseSmartDeadline(dateRaw, today);

    const subRawLines = finalSubIdx >= 0 ? row[finalSubIdx] ?? [] : [];
    const checklist = groupClientLines(subRawLines);

    checklist.forEach((sub) => {
      const candidate = extractVaultCandidate(sub, title);
      if (candidate) vaultCandidates.push(candidate);
    });

    const rawDomain = domIdx >= 0 ? (row[domIdx] ?? []).join(' ').trim() : '';
    const rawCat = catIdx >= 0 ? (row[catIdx] ?? []).join(' ').trim() : '';
    const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? []).join(' ').trim() : '';

    // Also include range note if start_day & due_day were detected
    const rangeNote =
      parsedDate.start_day && parsedDate.due_day
        ? `Janela: Dia ${pad2(parsedDate.start_day)} ao ${pad2(parsedDate.due_day)}`
        : '';

    tasks.push({
      id: `${seedId}-${rIdx}-${Date.now()}`,
      selected: true,
      title,
      domain: parseDomain(rawDomain, defaultDomain),
      category: rawCat,
      due_date: parsedDate.due_date,
      recurrence_rule: parsedDate.recurrence_rule,
      recurrence_type: parsedDate.recurrence_type,
      start_day: parsedDate.start_day,
      due_day: parsedDate.due_day,
      deadline_badge: parsedDate.deadline_badge,
      status: rawStatus ? parseStatus(rawStatus) : 'pending',
      pot: '',
      notes: rangeNote,
      checklist,
      source: 'table',
    });
  });

  return { tasks, vaultCandidates };
}

function parseDocxHtml(
  html: string,
  defaultDomain: Domain,
  today: string,
  existingVault: VaultEntry[]
): SmartImportResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));

  const allTasks: ImportedTaskDraft[] = [];
  const allVaultCandidates: Array<Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>> = [];

  tables.forEach((table, tIdx) => {
    const rows = Array.from(table.querySelectorAll('tr'));
    const matrix: string[][][] = rows.map((tr) => {
      const cells = Array.from(tr.querySelectorAll(':scope > th, :scope > td'));
      return cells.map((cell) => extractCellLines(cell));
    });
    const nonEmpty = matrix.filter((row) => row.some((cell) => cell.length > 0));
    const res = matrixToSmartResult(nonEmpty, defaultDomain, today, `docx-t${tIdx}`);
    allTasks.push(...res.tasks);
    allVaultCandidates.push(...res.vaultCandidates);
  });

  // Loose text outside tables -> pending review items (unchecked by default if tables exist)
  tables.forEach((t) => t.remove());
  const looseBlocks = Array.from(doc.body.querySelectorAll('p, li'))
    .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3);

  const groupedLoose = groupClientLines(looseBlocks);
  groupedLoose.forEach((line, idx) => {
    const candidate = extractVaultCandidate(line, 'Texto complementar do documento');
    if (candidate) allVaultCandidates.push(candidate);

    allTasks.push({
      id: `docx-loose-${idx}-${Date.now()}`,
      selected: tables.length === 0,
      title: line,
      domain: defaultDomain,
      category: tables.length > 0 ? 'Observacao / Fora da Tabela' : '',
      due_date: '',
      recurrence_rule: 'none',
      recurrence_type: 'none',
      deadline_badge: 'Revisar',
      status: 'pending',
      pot: '',
      notes: tables.length > 0 ? 'Texto encontrado fora da tabela principal.' : '',
      checklist: [],
      source: 'loose',
    });
  });

  return {
    tasks: allTasks,
    vaultClients: deduplicateVault(allVaultCandidates, existingVault),
    tableCount: tables.length,
  };
}

function parsePlainOrMarkdown(
  text: string,
  defaultDomain: Domain,
  today: string,
  existingVault: VaultEntry[]
): SmartImportResult {
  const rawLines = text.split(/\r?\n/);
  const tasks: ImportedTaskDraft[] = [];
  const vaultCandidates: Array<Omit<DetectedVaultClient, 'id' | 'selected' | 'isDuplicate'>> = [];
  let currentCategory = '';

  const contentLines: string[] = [];
  rawLines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;
    const heading = line.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      currentCategory = heading[1].trim();
      return;
    }
    contentLines.push(line);
  });

  const grouped = groupClientLines(contentLines);
  grouped.forEach((entry, idx) => {
    let done = false;
    let cleaned = entry;
    const cb = cleaned.match(/^\[([ xX])\]\s+(.+)$/);
    if (cb) {
      done = cb[1].toLowerCase() === 'x';
      cleaned = cb[2].trim();
    }

    let dueStr = '';
    const isoMatch = cleaned.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const brMatch = cleaned.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/);
    if (isoMatch) {
      dueStr = isoMatch[1];
      cleaned = cleaned.replace(isoMatch[0], '').replace(/\(\s*\)/g, '').trim();
    } else if (brMatch) {
      dueStr = brMatch[1];
      cleaned = cleaned.replace(brMatch[0], '').replace(/\(\s*\)/g, '').trim();
    }

    const parsedDate = parseSmartDeadline(dueStr, today);
    const candidate = extractVaultCandidate(entry, cleaned);
    if (candidate) vaultCandidates.push(candidate);

    tasks.push({
      id: `txt-${idx}-${Date.now()}`,
      selected: true,
      title: cleaned,
      domain: defaultDomain,
      category: currentCategory,
      due_date: parsedDate.due_date,
      recurrence_rule: parsedDate.recurrence_rule,
      recurrence_type: parsedDate.recurrence_type,
      start_day: parsedDate.start_day,
      due_day: parsedDate.due_day,
      deadline_badge: parsedDate.deadline_badge,
      status: done ? 'completed' : 'pending',
      pot: '',
      notes: '',
      checklist: [],
      source: 'loose',
    });
  });

  return {
    tasks,
    vaultClients: deduplicateVault(vaultCandidates, existingVault),
    tableCount: 0,
  };
}

export async function parseImportFile(
  file: File,
  defaultDomain: Domain,
  existingVault: VaultEntry[] = []
): Promise<SmartImportResult> {
  const today = getTodayISO();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  // 1. XLSX / CSV via SheetJS (header: 1 matrix)
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { tasks: [], vaultClients: [], tableCount: 0 };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });

    const matrix: string[][][] = rawMatrix
      .map((row) =>
        (Array.isArray(row) ? row : []).map((cell) => {
          if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
            return [toISODate(cell)];
          }
          return String(cell ?? '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
        })
      )
      .filter((row) => row.some((cell) => cell.length > 0));

    const res = matrixToSmartResult(matrix, defaultDomain, today, 'sheet');
    return {
      tasks: res.tasks,
      vaultClients: deduplicateVault(res.vaultCandidates, existingVault),
      tableCount: 1,
    };
  }

  // 2. DOCX via mammoth.convertToHtml + DOMParser
  if (ext === 'docx') {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/import/extract', { method: 'POST', body: form });
    const payload = (await res.json()) as { html?: string; text?: string; error?: string };
    if (!res.ok) throw new Error(payload.error ?? 'Erro ao ler arquivo .docx.');

    if (payload.html && payload.html.includes('<table')) {
      return parseDocxHtml(payload.html, defaultDomain, today, existingVault);
    }
    return parsePlainOrMarkdown(payload.text ?? '', defaultDomain, today, existingVault);
  }

  // 3. PDF via unpdf server extraction
  if (ext === 'pdf') {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/import/extract', { method: 'POST', body: form });
    const payload = (await res.json()) as { text?: string; error?: string };
    if (!res.ok) throw new Error(payload.error ?? 'Erro ao ler arquivo .pdf.');
    return parsePlainOrMarkdown(payload.text ?? '', defaultDomain, today, existingVault);
  }

  // 4. Plain text / Markdown
  if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
    const text = await file.text();
    return parsePlainOrMarkdown(text, defaultDomain, today, existingVault);
  }

  throw new Error(
    'Formato nao suportado. Envie arquivos .docx, .xlsx, .csv, .pdf, .txt ou .md.'
  );
}
