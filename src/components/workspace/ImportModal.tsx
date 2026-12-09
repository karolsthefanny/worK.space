'use client';

import { useState } from 'react';
import {
  Upload,
  Loader2,
  X,
  Trash2,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Shield,
  ListChecks,
  Repeat,
  AlertTriangle,
} from 'lucide-react';
import {
  parseImportFile,
  type DetectedVaultClient,
  type ImportedTaskDraft,
} from '@/lib/importer';
import { createEmptyTask, DOMAIN_META, DOMAINS } from '@/lib/tasks';
import { useWorkspace } from './WorkspaceProvider';
import type { Domain } from '@/types/workspace';

export default function ImportModal({
  defaultDomain = 'work',
  onClose,
}: {
  defaultDomain?: Domain;
  onClose: () => void;
}) {
  const { snapshot, importTasksBatch, saveVaultItem, showToast } = useWorkspace();

  const [domainFallback, setDomainFallback] = useState<Domain>(defaultDomain);
  const [drafts, setDrafts] = useState<ImportedTaskDraft[]>([]);
  const [vaultClients, setVaultClients] = useState<DetectedVaultClient[]>([]);
  const [tableCount, setTableCount] = useState(0);
  const [activeStageTab, setActiveStageTab] = useState<'tasks' | 'vault'>('tasks');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [newSubDraft, setNewSubDraft] = useState<Record<string, string>>({});

  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setEmptyNotice(null);
    setFileName(file.name);
    setParsing(true);
    try {
      const result = await parseImportFile(file, domainFallback, snapshot.vault);
      if (result.tasks.length === 0 && result.vaultClients.length === 0) {
        const notice = `Nenhuma tarefa ou credencial foi encontrada no arquivo "${file.name}". Verifique se o documento possui texto selecionavel (PDFs escaneados como imagem nao tem texto) ou colunas validas.`;
        setEmptyNotice(notice);
        showToast('Nenhum dado encontrado neste arquivo.');
        setDrafts([]);
        setVaultClients([]);
        return;
      }
      setDrafts(result.tasks);
      setVaultClients(result.vaultClients);
      setTableCount(result.tableCount);
      setActiveStageTab('tasks');
      // Auto-expand first task with subitems for visibility
      const firstWithSubs = result.tasks.find((t) => t.checklist.length > 0);
      setExpandedIds(firstWithSubs ? { [firstWithSubs.id]: true } : {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler arquivo.');
      setDrafts([]);
      setVaultClients([]);
    } finally {
      setParsing(false);
    }
  }

  function updateDraft(id: string, patch: Partial<ImportedTaskDraft>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  }

  function updateSubitem(taskId: string, subIdx: number, value: string) {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === taskId
          ? { ...d, checklist: d.checklist.map((c, i) => (i === subIdx ? value : c)) }
          : d
      )
    );
  }

  function removeSubitem(taskId: string, subIdx: number) {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === taskId
          ? { ...d, checklist: d.checklist.filter((_, i) => i !== subIdx) }
          : d
      )
    );
  }

  function addSubitem(taskId: string) {
    const val = (newSubDraft[taskId] ?? '').trim();
    if (!val) return;
    setDrafts((prev) =>
      prev.map((d) => (d.id === taskId ? { ...d, checklist: [...d.checklist, val] } : d))
    );
    setNewSubDraft((prev) => ({ ...prev, [taskId]: '' }));
  }

  function updateVaultDraft(id: string, patch: Partial<DetectedVaultClient>) {
    setVaultClients((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }

  function removeVaultDraft(id: string) {
    setVaultClients((prev) => prev.filter((v) => v.id !== id));
  }

  async function handleConfirmImport() {
    const chosenTasks = drafts.filter((d) => d.selected && d.title.trim());
    const chosenVault = vaultClients.filter((v) => v.selected && v.client_name.trim());

    if (chosenTasks.length === 0 && chosenVault.length === 0) {
      showToast('Selecione ao menos uma tarefa ou credencial para importar.');
      return;
    }

    setSaving(true);
    setError(null);
    const now = new Date().toISOString();
    const baseOrder = snapshot.tasks.length;

    if (chosenTasks.length > 0) {
      const batch = chosenTasks.map((d, idx) => ({
        task: createEmptyTask(
          {
            title: d.title.trim(),
            domain: d.domain,
            category: d.category.trim(),
            due_date: d.due_date || null,
            recurrence_rule: d.due_date ? d.recurrence_rule : 'none',
            status:
              d.due_date && d.recurrence_rule !== 'none' && d.status === 'completed'
                ? 'pending'
                : d.status,
            pot: d.pot || null,
            notes: d.notes.trim(),
            completed_at: d.status === 'completed' ? now : null,
          },
          baseOrder + idx
        ),
        checklist: d.checklist.map((c) => c.trim()).filter(Boolean),
      }));
      const res = await importTasksBatch(batch);
      if (!res.ok) {
        setSaving(false);
        setError(
          res.error?.includes('permission denied')
            ? `Permissao negada no Supabase (${res.error}). Execute os comandos GRANT do arquivo supabase/schema.sql no SQL Editor do Supabase.`
            : res.error ?? 'Erro ao salvar tarefas importadas.'
        );
        return;
      }
    }

    if (chosenVault.length > 0) {
      for (const v of chosenVault) {
        await saveVaultItem({
          client_name: v.client_name,
          cnpj: v.cnpj,
          cpf_login: v.cpf_login,
          access_code: v.access_code,
          password: v.password,
          purpose: v.purpose,
        });
      }
      showToast(`${chosenVault.length} credencial(is) sincronizada(s) com o Cofre (AES-256-GCM).`);
    }

    setSaving(false);
    onClose();
  }

  const selectedTasksCount = drafts.filter((d) => d.selected).length;
  const selectedVaultCount = vaultClients.filter((v) => v.selected).length;

  return (
    <div className="fixed inset-0 z-50 bg-y2k-ink/35 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-card bg-white rounded-3xl w-full max-w-5xl p-6 shadow-retro flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-cyanSoft border border-y2k-cyan/70 font-bold text-y2k-ink">
              SMART IMPORTER
            </span>
            <h3 className="font-display font-bold text-base text-y2k-ink">
              Parser Estrutural de Tabelas (.docx, .xlsx, .csv, .pdf, .txt, .md)
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-y2k-muted hover:text-y2k-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="flex-1 space-y-2">
            <label
              className={`w-full flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed transition ${
                parsing
                  ? 'border-y2k-lilac bg-y2k-lilac/25 opacity-75 cursor-not-allowed pointer-events-none'
                  : 'border-y2k-border hover:border-y2k-ink/40 bg-y2k-lilacSoft/30 cursor-pointer'
              }`}
            >
              {parsing ? (
                <Loader2 className="w-4 h-4 text-y2k-ink animate-spin" />
              ) : (
                <Upload className="w-4 h-4 text-y2k-ink" />
              )}
              <span className="text-xs font-medium text-y2k-ink">
                {parsing
                  ? `Analisando estrutura de ${fileName}...`
                  : fileName
                    ? `Arquivo: ${fileName} (clique para trocar)`
                    : 'Selecionar arquivo .docx, .xlsx, .csv, .pdf, .txt ou .md'}
              </span>
              <input
                type="file"
                disabled={parsing}
                accept=".docx,.xlsx,.xls,.csv,.pdf,.txt,.md,.markdown"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {parsing && (
              <div className="w-full h-1.5 rounded-full bg-y2k-lilacSoft overflow-hidden border border-y2k-lilac/40">
                <div className="h-full rounded-full bg-gradient-to-r from-[#CBB2FE] via-[#A78BFA] to-[#CBB2FE] animate-lilac-bar" />
              </div>
            )}
          </div>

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

        {emptyNotice && (
          <div className="mb-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-display">Nenhum item encontrado no arquivo</strong>
              <span>{emptyNotice}</span>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Staging Tabs: Tarefas vs Clientes & Credenciais */}
        {(drafts.length > 0 || vaultClients.length > 0) && (
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveStageTab('tasks')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-display inline-flex items-center gap-1.5 transition ${
                  activeStageTab === 'tasks'
                    ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                    : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Tarefas Pai ({drafts.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStageTab('vault')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-display inline-flex items-center gap-1.5 transition ${
                  activeStageTab === 'vault'
                    ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                    : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Clientes e Credenciais Detectados ({vaultClients.length})</span>
              </button>
            </div>

            {tableCount > 0 && (
              <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-y2k-lilacSoft border border-y2k-border text-y2k-ink">
                {tableCount} tabela(s) estruturada(s) detectada(s)
              </span>
            )}
          </div>
        )}

        {/* Staging Content */}
        <div className="flex-1 overflow-auto border border-y2k-border rounded-2xl p-3 space-y-2.5">
          {drafts.length === 0 && vaultClients.length === 0 ? (
            <div className="p-10 text-center text-xs text-y2k-muted space-y-1.5">
              <p className="font-semibold text-y2k-ink">
                Envie um documento ou planilha para revisao estruturada
              </p>
              <p>
                Em arquivos .docx com tabelas (Data | Atividade | Empresas/Observacoes), cada linha gera 1 Tarefa Pai com todos os clientes e credenciais agrupados em subitens.
              </p>
            </div>
          ) : activeStageTab === 'tasks' ? (
            drafts.map((d) => {
              const isExpanded = Boolean(expandedIds[d.id]);
              return (
                <div
                  key={d.id}
                  className={`rounded-2xl border p-3 transition ${
                    d.selected
                      ? 'bg-white/95 border-y2k-border'
                      : 'bg-slate-50/70 border-y2k-border/60 opacity-65'
                  }`}
                >
                  {/* Parent Task Row */}
                  <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        className="clean-checkbox"
                        checked={d.selected}
                        onChange={(e) => updateDraft(d.id, { selected: e.target.checked })}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({ ...prev, [d.id]: !prev[d.id] }))
                        }
                        className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
                        title="Expandir subitens"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>

                      <input
                        type="text"
                        value={d.title}
                        onChange={(e) => updateDraft(d.id, { title: e.target.value })}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-xs font-semibold text-y2k-ink"
                      />
                    </div>

                    <div className="flex items-center gap-2 flex-wrap pl-8 lg:pl-0">
                      {/* Deadline / Recurrence Badge */}
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2.5 py-1 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-semibold">
                        {d.recurrence_type !== 'none' && <Repeat className="w-2.5 h-2.5" />}
                        <span>{d.deadline_badge}</span>
                      </span>

                      <input
                        type="date"
                        value={d.due_date}
                        onChange={(e) => updateDraft(d.id, { due_date: e.target.value })}
                        className="px-2 py-1 rounded-lg bg-white border border-y2k-border text-[11px] font-mono"
                      />

                      <select
                        value={d.domain}
                        onChange={(e) => updateDraft(d.id, { domain: e.target.value as Domain })}
                        className="px-2 py-1 rounded-lg bg-white border border-y2k-border text-[11px]"
                      >
                        {DOMAINS.map((dom) => (
                          <option key={dom} value={dom}>
                            {DOMAIN_META[dom].label}
                          </option>
                        ))}
                      </select>

                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink">
                        {d.checklist.length} subitem(ns)
                      </span>

                      <button
                        type="button"
                        onClick={() => removeDraft(d.id)}
                        className="p-1 text-y2k-muted hover:text-rose-600"
                        title="Remover tarefa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expandable Subitems Accordion */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-y2k-border/70 pl-8 space-y-2">
                      {d.notes && (
                        <p className="font-mono text-[10px] text-y2k-muted">{d.notes}</p>
                      )}

                      {d.checklist.length === 0 ? (
                        <p className="text-[11px] text-y2k-muted">
                          Nenhum subitem/empresa agrupado nesta tarefa.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {d.checklist.map((sub, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-y2k-muted w-5 text-right">
                                {sIdx + 1}.
                              </span>
                              <input
                                type="text"
                                value={sub}
                                onChange={(e) => updateSubitem(d.id, sIdx, e.target.value)}
                                className="flex-1 px-2.5 py-1 rounded-lg bg-y2k-lilacSoft/30 border border-y2k-border text-xs font-mono text-y2k-ink"
                              />
                              <button
                                type="button"
                                onClick={() => removeSubitem(d.id, sIdx)}
                                className="p-1 text-y2k-muted hover:text-rose-600"
                                title="Remover subitem"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add Subitem Inline */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={newSubDraft[d.id] ?? ''}
                          onChange={(e) =>
                            setNewSubDraft((prev) => ({ ...prev, [d.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addSubitem(d.id);
                            }
                          }}
                          placeholder="Adicionar empresa ou subitem..."
                          className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => addSubitem(d.id)}
                          className="px-2.5 py-1 rounded-lg bg-y2k-lilacSoft border border-y2k-border text-y2k-ink text-xs inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Adicionar</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          ) : vaultClients.length === 0 ? (
            <div className="p-8 text-center text-xs text-y2k-muted">
              Nenhuma credencial (CNPJ, CPF, CS ou Senha) foi detectada neste arquivo.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-y2k-border bg-y2k-lilacSoft/70 text-y2k-ink font-display">
                    <th className="py-2 px-2 w-8">Ok</th>
                    <th className="py-2 px-2">Cliente</th>
                    <th className="py-2 px-2">CNPJ</th>
                    <th className="py-2 px-2">CPF / Login</th>
                    <th className="py-2 px-2">Codigo / CS</th>
                    <th className="py-2 px-2">Senha (AES-256-GCM)</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-y2k-border/60">
                  {vaultClients.map((v) => (
                    <tr key={v.id} className="hover:bg-y2k-lilacSoft/20">
                      <td className="py-2 px-2">
                        <input
                          type="checkbox"
                          className="clean-checkbox"
                          checked={v.selected}
                          onChange={(e) => updateVaultDraft(v.id, { selected: e.target.checked })}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.client_name}
                          onChange={(e) => updateVaultDraft(v.id, { client_name: e.target.value })}
                          className="w-full px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-semibold"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.cnpj}
                          onChange={(e) => updateVaultDraft(v.id, { cnpj: e.target.value })}
                          className="w-36 px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.cpf_login}
                          onChange={(e) => updateVaultDraft(v.id, { cpf_login: e.target.value })}
                          className="w-32 px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.access_code}
                          onChange={(e) => updateVaultDraft(v.id, { access_code: e.target.value })}
                          className="w-32 px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={v.password}
                          onChange={(e) => updateVaultDraft(v.id, { password: e.target.value })}
                          placeholder="-"
                          className="w-28 px-2 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-2">
                        {v.isDuplicate ? (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 whitespace-nowrap">
                            Ja no Cofre
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 whitespace-nowrap">
                            Novo
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeVaultDraft(v.id)}
                          className="p-1 text-y2k-muted hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-y2k-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="font-mono text-xs text-y2k-muted">
            {selectedTasksCount} tarefa(s) e {selectedVaultCount} credencial(is) selecionada(s)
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
              disabled={saving || (selectedTasksCount === 0 && selectedVaultCount === 0)}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'Importando...'
                  : `Confirmar Importacao (${selectedTasksCount + selectedVaultCount})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
