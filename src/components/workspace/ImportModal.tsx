'use client';

import { useState } from 'react';
import { Upload, X, Trash2, Check } from 'lucide-react';
import { parseImportFile, type ImportedTaskDraft } from '@/lib/importer';
import { createEmptyTask, DOMAIN_META, DOMAINS, RECURRENCE_LABELS } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Domain, RecurrenceRule } from '@/types/workspace';

export default function ImportModal({
  defaultDomain = 'work',
  onClose,
}: {
  defaultDomain?: Domain;
  onClose: () => void;
}) {
  const { snapshot, importTasksBatch, showToast } = useWorkspace();
  const [domainFallback, setDomainFallback] = useState<Domain>(defaultDomain);
  const [drafts, setDrafts] = useState<ImportedTaskDraft[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const parsed = await parseImportFile(file, domainFallback);
      if (parsed.length === 0) {
        setError('Nenhum item valido foi encontrado neste arquivo.');
        setDrafts([]);
        return;
      }
      setDrafts(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler arquivo.');
      setDrafts([]);
    }
  }

  function updateDraft(id: string, patch: Partial<ImportedTaskDraft>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  }

  async function handleConfirmImport() {
    const chosen = drafts.filter((d) => d.selected && d.title.trim());
    if (!chosen.length) {
      showToast('Selecione ao menos um item para importar.');
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const baseOrder = snapshot.tasks.length;
    const batch = chosen.map((d, idx) => ({
      task: createEmptyTask(
        {
          title: d.title.trim(),
          domain: d.domain,
          category: d.category.trim(),
          due_date: d.due_date || null,
          recurrence_rule: d.due_date ? d.recurrence_rule : 'none',
          status: d.due_date && d.recurrence_rule !== 'none' && d.status === 'completed' ? 'pending' : d.status,
          pot: d.pot || null,
          notes: d.notes.trim(),
          completed_at: d.status === 'completed' ? now : null,
        },
        baseOrder + idx
      ),
      checklist: d.checklist,
    }));

    await importTasksBatch(batch);
    setSaving(false);
    onClose();
  }

  const selectedCount = drafts.filter((d) => d.selected).length;

  return (
    <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-card bg-white rounded-3xl w-full max-w-4xl p-6 shadow-retro flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-cyanSoft border border-y2k-cyan/70 font-bold">
              IMPORTACAO INTELIGENTE
            </span>
            <h3 className="font-display font-bold text-base text-y2k-ink">
              Importar Planilhas, CSV, TXT ou Markdown
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-y2k-muted hover:text-y2k-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <label className="flex-1 flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-y2k-border hover:border-y2k-ink/40 bg-y2k-lilacSoft/30 cursor-pointer transition">
            <Upload className="w-4 h-4 text-y2k-ink" />
            <span className="text-xs font-medium text-y2k-ink">
              {fileName ? `Arquivo: ${fileName} (clique para trocar)` : 'Selecionar arquivo .xlsx, .csv, .txt ou .md'}
            </span>
            <input
              type="file"
              accept=".xlsx,.csv,.txt,.md,.markdown"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div className="sm:w-48">
            <label className="block text-[11px] font-semibold text-y2k-ink mb-1">
              Vertente padrao
            </label>
            <select
              value={domainFallback}
              onChange={(e) => setDomainFallback(e.target.value as Domain)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            >
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {DOMAIN_META[d].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Editable Preview Table */}
        <div className="flex-1 overflow-auto border border-y2k-border rounded-2xl">
          {drafts.length === 0 ? (
            <div className="p-10 text-center text-xs text-y2k-muted">
              Envie um arquivo para revisar e editar os itens antes de gravar no banco.
              Colunas suportadas: Titulo, Vertente, Categoria, Data (YYYY-MM-DD ou DD/MM/AAAA), Recorrencia, Status, Notas.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-y2k-lilacSoft text-y2k-ink font-display">
                <tr>
                  <th className="py-2 px-2.5 w-8">Ok</th>
                  <th className="py-2 px-2.5">Titulo</th>
                  <th className="py-2 px-2.5 w-32">Vertente</th>
                  <th className="py-2 px-2.5 w-36">Data</th>
                  <th className="py-2 px-2.5 w-36">Recorrencia</th>
                  <th className="py-2 px-2.5 w-32">Categoria</th>
                  <th className="py-2 px-2.5 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-y2k-border/60">
                {drafts.map((d) => (
                  <tr key={d.id} className="hover:bg-y2k-lilacSoft/20">
                    <td className="py-2 px-2.5">
                      <input
                        type="checkbox"
                        className="clean-checkbox"
                        checked={d.selected}
                        onChange={(e) => updateDraft(d.id, { selected: e.target.checked })}
                      />
                    </td>
                    <td className="py-2 px-2.5">
                      <input
                        type="text"
                        value={d.title}
                        onChange={(e) => updateDraft(d.id, { title: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs"
                      />
                    </td>
                    <td className="py-2 px-2.5">
                      <select
                        value={d.domain}
                        onChange={(e) => updateDraft(d.id, { domain: e.target.value as Domain })}
                        className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs"
                      >
                        {DOMAINS.map((dom) => (
                          <option key={dom} value={dom}>
                            {DOMAIN_META[dom].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-2.5">
                      <input
                        type="date"
                        value={d.due_date}
                        onChange={(e) => updateDraft(d.id, { due_date: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono"
                      />
                    </td>
                    <td className="py-2 px-2.5">
                      <select
                        value={d.recurrence_rule}
                        onChange={(e) =>
                          updateDraft(d.id, { recurrence_rule: e.target.value as RecurrenceRule })
                        }
                        className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs"
                      >
                        {(['none', 'weekly', 'monthly_day'] as const).map((r) => (
                          <option key={r} value={r}>
                            {RECURRENCE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-2.5">
                      <input
                        type="text"
                        value={d.category}
                        onChange={(e) => updateDraft(d.id, { category: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs"
                      />
                    </td>
                    <td className="py-2 px-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeDraft(d.id)}
                        className="p-1 text-y2k-muted hover:text-rose-600"
                        title="Remover linha"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-y2k-border flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-y2k-muted">
            {selectedCount} de {drafts.length} selecionado(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving || selectedCount === 0}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Importando...' : `Importar ${selectedCount} item(ns)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
