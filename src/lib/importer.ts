import { readSheet } from 'read-excel-file/browser';
import { isValidISODate, toISODate } from './dates';
import type { Domain, Pot, RecurrenceRule, TaskStatus } from '@/types/workspace';

export interface ImportedTaskDraft {
  id: string;
  selected: boolean;
  title: string;
  domain: Domain;
  category: string;
  due_date: string;
  recurrence_rule: RecurrenceRule;
  status: TaskStatus;
  pot: Pot | '';
  notes: string;
  checklist: string[];
}

function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseDomain(raw: string): Domain {
  const s = normalizeHeader(raw);
  if (s.includes('acad') || s.includes('estud') || s.includes('ufs') || s.includes('facul') || s.includes('prova')) {
    return 'academic';
  }
  if (s.includes('trab') || s.includes('work') || s.includes('fisc') || s.includes('contab') || s.includes('mei')) {
    return 'work';
  }
  return 'personal';
}

function parseStatus(raw: string): TaskStatus {
  const s = normalizeHeader(raw);
  if (s.includes('conc') || s.includes('feit') || s.includes('done') || s.includes('ok')) return 'completed';
  if (s.includes('anda') || s.includes('prog') || s.includes('fazendo')) return 'in-progress';
  return 'pending';
}

function parseRecurrence(raw: string): RecurrenceRule {
  const s = normalizeHeader(raw);
  if (s.includes('seman') || s.includes('week')) return 'weekly';
  if (s.includes('mens') || s.includes('month')) return 'monthly_day';
  return 'none';
}

function parseDateCell(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return toISODate(val);
  }
  const str = String(val).trim();
  if (isValidISODate(str)) return str;

  // dd/mm/yyyy or dd-mm-yyyy
  const br = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (br) {
    const iso = `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
    if (isValidISODate(iso)) return iso;
  }

  // dd/mm (assume current year)
  const shortBr = str.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (shortBr) {
    const year = new Date().getFullYear();
    const iso = `${year}-${shortBr[2].padStart(2, '0')}-${shortBr[1].padStart(2, '0')}`;
    if (isValidISODate(iso)) return iso;
  }

  return '';
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function rowsToDrafts(rows: unknown[][], defaultDomain: Domain): ImportedTaskDraft[] {
  if (!rows.length) return [];

  const firstRow = rows[0].map((c) => normalizeHeader(String(c ?? '')));
  const hasHeader = firstRow.some((h) =>
    ['titulo', 'title', 'tarefa', 'demanda', 'nome', 'item', 'descricao'].some((k) => h.includes(k))
  );

  const findCol = (keywords: string[], fallback: number) => {
    if (!hasHeader) return fallback;
    const idx = firstRow.findIndex((h) => keywords.some((k) => h.includes(k)));
    return idx >= 0 ? idx : -1;
  };

  const titleCol = findCol(['titulo', 'title', 'tarefa', 'demanda', 'nome', 'item'], 0);
  const domainCol = findCol(['vertente', 'domain', 'area'], -1);
  const catCol = findCol(['categoria', 'category', 'tag', 'tipo'], -1);
  const dateCol = findCol(['data', 'prazo', 'due', 'vencimento'], 1);
  const recCol = findCol(['recorrencia', 'recurrence', 'repetir'], -1);
  const statusCol = findCol(['status', 'situacao', 'estado'], -1);
  const notesCol = findCol(['nota', 'obs', 'notes', 'detalhe', 'descricao'], 2);
  const checkCol = findCol(['subitem', 'checklist', 'empresas', 'itens'], -1);

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const drafts: ImportedTaskDraft[] = [];

  dataRows.forEach((row, idx) => {
    const rawTitle = titleCol >= 0 ? String(row[titleCol] ?? '').trim() : '';
    if (!rawTitle) return;

    const rawDomain = domainCol >= 0 ? String(row[domainCol] ?? '') : '';
    const rawCat = catCol >= 0 ? String(row[catCol] ?? '').trim() : '';
    const dueDate = dateCol >= 0 ? parseDateCell(row[dateCol]) : '';
    const rec = recCol >= 0 ? parseRecurrence(String(row[recCol] ?? '')) : 'none';
    const status = statusCol >= 0 ? parseStatus(String(row[statusCol] ?? '')) : 'pending';
    const notes = notesCol >= 0 ? String(row[notesCol] ?? '').trim() : '';
    const rawCheck = checkCol >= 0 ? String(row[checkCol] ?? '').trim() : '';
    const checklist = rawCheck
      ? rawCheck.split(/[;|]/).map((s) => s.trim()).filter(Boolean)
      : [];

    drafts.push({
      id: `imp-${idx}-${Date.now()}`,
      selected: true,
      title: rawTitle,
      domain: rawDomain ? parseDomain(rawDomain) : defaultDomain,
      category: rawCat,
      due_date: dueDate,
      recurrence_rule: dueDate ? rec : 'none',
      status,
      pot: '',
      notes,
      checklist,
    });
  });

  return drafts;
}

function parsePlainOrMarkdown(text: string, defaultDomain: Domain): ImportedTaskDraft[] {
  const lines = text.split(/\r?\n/);
  const drafts: ImportedTaskDraft[] = [];
  let currentCategory = '';

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return;

    // Heading sets category
    const heading = line.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      currentCategory = heading[1].trim();
      return;
    }

    // Markdown checkbox or bullet or numbered item or plain line
    let done = false;
    let cleaned = line;
    const cb = cleaned.match(/^[-*]\s*\[([ xX])\]\s+(.+)$/);
    if (cb) {
      done = cb[1].toLowerCase() === 'x';
      cleaned = cb[2].trim();
    } else {
      cleaned = cleaned.replace(/^([-*+]|\d+[.)])\s+/, '').trim();
    }

    if (!cleaned) return;

    // Extract inline date (YYYY-MM-DD or DD/MM/YYYY)
    let dueDate = '';
    const isoMatch = cleaned.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const brMatch = cleaned.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/);
    if (isoMatch) {
      dueDate = parseDateCell(isoMatch[1]);
      cleaned = cleaned.replace(isoMatch[0], '').replace(/\(\s*\)/g, '').trim();
    } else if (brMatch) {
      dueDate = parseDateCell(brMatch[1]);
      cleaned = cleaned.replace(brMatch[0], '').replace(/\(\s*\)/g, '').trim();
    }

    drafts.push({
      id: `txt-${idx}-${Date.now()}`,
      selected: true,
      title: cleaned,
      domain: defaultDomain,
      category: currentCategory,
      due_date: dueDate,
      recurrence_rule: 'none',
      status: done ? 'completed' : 'pending',
      pot: '',
      notes: '',
      checklist: [],
    });
  });

  return drafts;
}

export async function parseImportFile(
  file: File,
  defaultDomain: Domain
): Promise<ImportedTaskDraft[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'xlsx') {
    const rows = await readSheet(file);
    return rowsToDrafts(rows, defaultDomain);
  }

  const text = await file.text();

  if (ext === 'csv') {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (!lines.length) return [];
    const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    const rows = lines.map((l) => splitCsvLine(l, delimiter));
    return rowsToDrafts(rows, defaultDomain);
  }

  if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
    return parsePlainOrMarkdown(text, defaultDomain);
  }

  throw new Error('Formato nao suportado. Envie arquivos .xlsx, .csv, .txt ou .md.');
}
