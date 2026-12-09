'use client';

import { useState } from 'react';
import {
  Calendar,
  Kanban,
  Shield,
  Search,
  Copy,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Check,
  ArrowLeft,
  ArrowRight,
  Plus,
  Lock,
} from 'lucide-react';
import type {
  ClientVaultSafeItem,
  TaskItem,
  TaskStatus,
  TaskSubitem,
} from '@/types/workspace';
import { revealVaultPassword } from '@/app/actions/vault';

interface WorkTabProps {
  workTasks: TaskItem[];
  vault: ClientVaultSafeItem[];
  onToggleSubitem: (task: TaskItem, sub: TaskSubitem) => void;
  onQuickCompleteWorkTask: (task: TaskItem) => void;
  onMoveKanban: (task: TaskItem, nextStatus: TaskStatus) => void;
  onEditWorkTask: (task: TaskItem) => void;
  onPromptDeleteWorkTask: (task: TaskItem) => void;
  onOpenNewVaultModal: () => void;
  onDeleteVaultItem: (entryId: string) => void;
  onCopyText: (text: string, msg: string) => void;
  onShowToast: (msg: string) => void;
}

const DATE_PILLS = [
  { key: 'all', label: 'Todos' },
  { key: '01', label: 'Dia 01' },
  { key: '01-05', label: '01-05' },
  { key: '03', label: 'Dia 03' },
  { key: '05', label: 'Dia 05' },
  { key: '10', label: 'Dia 10' },
  { key: '15', label: 'Dia 15' },
  { key: '20', label: 'Dia 20' },
  { key: '25', label: 'Dia 25' },
  { key: '30', label: 'Dia 30' },
  { key: 'recorrente', label: 'Recorrentes' },
];

export default function WorkTab({
  workTasks,
  vault,
  onToggleSubitem,
  onQuickCompleteWorkTask,
  onMoveKanban,
  onEditWorkTask,
  onPromptDeleteWorkTask,
  onOpenNewVaultModal,
  onDeleteVaultItem,
  onCopyText,
  onShowToast,
}: WorkTabProps) {
  const [subtab, setSubtab] = useState<'schedule' | 'kanban' | 'vault'>(
    'schedule'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [vaultQuery, setVaultQuery] = useState('');

  // On-demand decrypted passwords held only in client memory when explicitly revealed
  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [loadingRevealId, setLoadingRevealId] = useState<string | null>(null);

  const filteredTasks = workTasks.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (
      dateFilter !== 'all' &&
      !t.deadline.toLowerCase().includes(dateFilter.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const filteredVault = vault.filter((c) => {
    const q = vaultQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.client_name.toLowerCase().includes(q) ||
      c.cnpj.toLowerCase().includes(q) ||
      c.cpf_login.toLowerCase().includes(q) ||
      c.purpose.toLowerCase().includes(q)
    );
  });

  async function handleToggleReveal(entryId: string) {
    if (revealedMap[entryId]) {
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[entryId];
        return next;
      });
      return;
    }

    setLoadingRevealId(entryId);
    const res = await revealVaultPassword(entryId);
    setLoadingRevealId(null);

    if (res.error || !res.password) {
      onShowToast(res.error ?? 'Erro ao revelar senha.');
      return;
    }

    setRevealedMap((prev) => ({ ...prev, [entryId]: res.password! }));
  }

  async function handleCopySecret(entryId: string) {
    if (revealedMap[entryId]) {
      onCopyText(revealedMap[entryId], 'Senha copiada.');
      return;
    }

    setLoadingRevealId(entryId);
    const res = await revealVaultPassword(entryId);
    setLoadingRevealId(null);

    if (res.error || !res.password) {
      onShowToast(res.error ?? 'Erro ao descriptografar senha.');
      return;
    }

    onCopyText(res.password, 'Senha descriptografada e copiada.');
  }

  function renderSubitemText(text: string) {
    const regex = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/g;
    const parts = text.split(regex);
    return parts.map((part, idx) => {
      if (regex.test(part)) {
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCopyText(part, `CNPJ ${part} copiado.`);
            }}
            className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-y2k-lilacSoft hover:bg-y2k-lilac/50 border border-y2k-border text-y2k-ink inline-flex items-center gap-1 mx-0.5"
            title="Copiar CNPJ"
          >
            <span>{part}</span>
            <Copy className="w-2.5 h-2.5" />
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  }

  return (
    <section className="animate-tab space-y-5">
      {/* Sub-navigation & Status Filters */}
      <div className="glass-card rounded-2xl p-4 shadow-retro flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSubtab('schedule')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-display transition inline-flex items-center gap-1.5 ${
              subtab === 'schedule'
                ? 'font-semibold bg-y2k-ink text-white'
                : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Cronograma por Prazo</span>
          </button>
          <button
            type="button"
            onClick={() => setSubtab('kanban')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-display transition inline-flex items-center gap-1.5 ${
              subtab === 'kanban'
                ? 'font-semibold bg-y2k-ink text-white'
                : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Quadro Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setSubtab('vault')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-display transition inline-flex items-center gap-1.5 ${
              subtab === 'vault'
                ? 'font-semibold bg-y2k-ink text-white'
                : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Cofre de Clientes e Acessos</span>
          </button>
        </div>

        {subtab !== 'vault' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: 'all', label: 'Todas' },
                { key: 'pending', label: 'Pendentes' },
                { key: 'in-progress', label: 'Em Andamento' },
                { key: 'completed', label: 'Concluidas' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition ${
                  statusFilter === pill.key
                    ? 'font-semibold bg-y2k-lilacSoft border border-y2k-lilac text-y2k-ink'
                    : 'font-medium bg-white border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SUBTAB A: CRONOGRAMA POR PRAZO */}
      {subtab === 'schedule' && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-3 flex items-center gap-1.5 overflow-x-auto">
            <span className="font-mono text-[10px] text-y2k-muted px-2 shrink-0">
              DATAS:
            </span>
            {DATE_PILLS.map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setDateFilter(pill.key)}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs shrink-0 transition ${
                  dateFilter === pill.key
                    ? 'font-semibold bg-y2k-ink text-white'
                    : 'bg-white border border-y2k-border text-y2k-ink hover:bg-y2k-lilacSoft'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {filteredTasks.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-xs text-y2k-muted">
              Nenhuma tarefa contabil encontrada para esse filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTasks.map((task) => {
                const totalSubs = task.subitems.length;
                const doneSubs = task.subitems.filter((s) => s.done).length;
                const pct =
                  totalSubs > 0 ? Math.round((doneSubs / totalSubs) * 100) : 0;

                return (
                  <div
                    key={task.id}
                    className="glass-card rounded-2xl p-4 shadow-retro flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-y2k-ink text-white">
                            Prazo: {task.deadline}
                          </span>
                          <span className="font-mono text-[10px] text-y2k-muted">
                            {task.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditWorkTask(task)}
                            title="Editar"
                            className="p-1 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPromptDeleteWorkTask(task)}
                            title="Excluir"
                            className="p-1 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <h4 className="font-display font-bold text-sm text-y2k-ink mb-1">
                        {task.title}
                      </h4>
                      {task.notes && (
                        <p className="text-[11px] text-y2k-muted mb-3">
                          {task.notes}
                        </p>
                      )}

                      <div className="mb-3">
                        <div className="flex justify-between font-mono text-[10px] text-y2k-muted mb-1">
                          <span>Progresso empresas</span>
                          <span>
                            {doneSubs}/{totalSubs} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-y2k-lilacSoft rounded-full overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-y2k-lilac to-y2k-cyan h-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 border-t border-y2k-border pt-2.5 mb-3">
                        {task.subitems.map((sub) => (
                          <label
                            key={sub.id}
                            className="flex items-start gap-2 p-1 rounded-lg hover:bg-y2k-lilacSoft/40 cursor-pointer text-xs"
                          >
                            <input
                              type="checkbox"
                              className="clean-checkbox mt-0.5"
                              checked={sub.done}
                              onChange={() => onToggleSubitem(task, sub)}
                            />
                            <span
                              className={`leading-snug ${
                                sub.done
                                  ? 'line-through text-y2k-muted'
                                  : 'text-y2k-ink'
                              }`}
                            >
                              {renderSubitemText(sub.text)}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-y2k-border flex items-center justify-between">
                      {task.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
                          <Check className="w-3 h-3" />
                          CONCLUIDA
                        </span>
                      ) : task.status === 'in-progress' ? (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan text-y2k-ink">
                          EM ANDAMENTO
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-pinkSoft border border-y2k-pink/60 text-y2k-ink">
                          PENDENTE
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onQuickCompleteWorkTask(task)}
                        className="font-display font-semibold text-[11px] px-2.5 py-1 rounded-lg bg-y2k-lilacSoft hover:bg-y2k-lilac/40 border border-y2k-border text-y2k-ink transition"
                      >
                        {task.status === 'completed'
                          ? 'Reabrir'
                          : 'Concluir Tudo'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB B: KANBAN */}
      {subtab === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(
            [
              {
                status: 'pending' as TaskStatus,
                title: 'A Fazer / Pendente',
                dot: 'bg-y2k-pink',
                shadow: 'shadow-retro-pink',
                badge: 'bg-y2k-pinkSoft border-y2k-pink/60',
              },
              {
                status: 'in-progress' as TaskStatus,
                title: 'Em Andamento',
                dot: 'bg-y2k-cyan',
                shadow: 'shadow-retro-cyan',
                badge: 'bg-y2k-cyanSoft border-y2k-cyan/60',
              },
              {
                status: 'completed' as TaskStatus,
                title: 'Concluido',
                dot: 'bg-emerald-400',
                shadow: 'shadow-retro',
                badge: 'bg-emerald-50 border-emerald-200 text-emerald-700',
              },
            ] as const
          ).map((col) => {
            const colItems = workTasks.filter(
              (t) =>
                t.status === col.status &&
                (statusFilter === 'all' || t.status === statusFilter)
            );
            return (
              <div
                key={col.status}
                className={`glass-card rounded-2xl p-4 ${col.shadow} flex flex-col min-h-[520px]`}
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-y2k-border">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                    <h3 className="font-display font-bold text-sm text-y2k-ink">
                      {col.title}
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded-full border ${col.badge}`}
                  >
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto pr-1">
                  {colItems.length === 0 ? (
                    <div className="p-6 text-center font-mono text-[11px] text-y2k-muted border border-dashed border-y2k-border rounded-xl">
                      Vazio
                    </div>
                  ) : (
                    colItems.map((task) => {
                      const doneSubs = task.subitems.filter((s) => s.done).length;
                      return (
                        <div
                          key={task.id}
                          className="p-3.5 rounded-xl bg-white/95 border border-y2k-border shadow-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-lilacSoft text-y2k-ink font-semibold">
                              Prazo: {task.deadline}
                            </span>
                            <span className="font-mono text-[10px] text-y2k-muted">
                              {doneSubs}/{task.subitems.length}
                            </span>
                          </div>
                          <h4 className="font-display font-bold text-xs text-y2k-ink">
                            {task.title}
                          </h4>
                          <p className="text-[11px] text-y2k-muted line-clamp-1">
                            {task.notes}
                          </p>
                          <div className="pt-2 border-t border-y2k-border flex items-center justify-between gap-1">
                            {col.status !== 'pending' ? (
                              <button
                                type="button"
                                onClick={() => onMoveKanban(task, 'pending')}
                                className="font-mono text-[10px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-y2k-ink inline-flex items-center gap-1"
                              >
                                <ArrowLeft className="w-2.5 h-2.5" />
                                <span>Pendente</span>
                              </button>
                            ) : (
                              <span />
                            )}
                            {col.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => onMoveKanban(task, 'in-progress')}
                                className="font-mono text-[10px] px-2 py-1 rounded bg-y2k-cyanSoft hover:bg-y2k-cyan/40 border border-y2k-cyan text-y2k-ink inline-flex items-center gap-1"
                              >
                                <span>Iniciar</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            )}
                            {col.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={() => onMoveKanban(task, 'completed')}
                                className="font-mono text-[10px] px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 inline-flex items-center gap-1"
                              >
                                <span>Concluir</span>
                                <Check className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUBTAB C: COFRE DE CLIENTES (AES-256-GCM) */}
      {subtab === 'vault' && (
        <div className="glass-card rounded-2xl p-5 shadow-retro">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h3 className="font-display text-base font-bold text-y2k-ink">
                  Cofre de Clientes e Credenciais Fiscais
                </h3>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-semibold">
                  <Lock className="w-2.5 h-2.5" />
                  AES-256-GCM
                </span>
              </div>
              <p className="text-xs text-y2k-muted">
                Senhas criptografadas no servidor antes do PostgreSQL.
                Descriptografia sob demanda ao revelar ou copiar.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-60">
                <input
                  type="text"
                  value={vaultQuery}
                  onChange={(e) => setVaultQuery(e.target.value)}
                  placeholder="Filtrar cliente, CNPJ ou CPF..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                />
                <Search className="w-3.5 h-3.5 text-y2k-muted absolute left-2.5 top-2" />
              </div>

              <button
                type="button"
                onClick={onOpenNewVaultModal}
                className="px-3 py-1.5 rounded-xl bg-y2k-ink hover:bg-y2k-ink/90 text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo Cliente</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-y2k-border bg-y2k-lilacSoft/70 text-y2k-ink font-display">
                  <th className="py-2.5 px-3 rounded-tl-xl">
                    Cliente / Empresa
                  </th>
                  <th className="py-2.5 px-3">CNPJ</th>
                  <th className="py-2.5 px-3">CPF / Login</th>
                  <th className="py-2.5 px-3">Codigo / CS</th>
                  <th className="py-2.5 px-3">Senha GOV / e-CAC</th>
                  <th className="py-2.5 px-3">Finalidade</th>
                  <th className="py-2.5 px-3 rounded-tr-xl text-right">Acao</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-y2k-border/60">
                {filteredVault.map((c) => {
                  const revealed = revealedMap[c.id];
                  const isLoading = loadingRevealId === c.id;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-y2k-lilacSoft/35 transition"
                    >
                      <td className="py-3 px-3 font-semibold text-y2k-ink">
                        {c.client_name}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {c.cnpj ? (
                          <button
                            type="button"
                            onClick={() => onCopyText(c.cnpj, 'CNPJ copiado.')}
                            className="px-2 py-0.5 rounded bg-white border border-y2k-border hover:border-y2k-ink/40 text-y2k-ink inline-flex items-center gap-1"
                          >
                            <span>{c.cnpj}</span>
                            <Copy className="w-3 h-3 text-y2k-muted" />
                          </button>
                        ) : (
                          <span className="text-y2k-muted">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {c.cpf_login ? (
                          <button
                            type="button"
                            onClick={() =>
                              onCopyText(c.cpf_login, 'CPF/Login copiado.')
                            }
                            className="px-2 py-0.5 rounded bg-white border border-y2k-border hover:border-y2k-ink/40 text-y2k-ink inline-flex items-center gap-1"
                          >
                            <span>{c.cpf_login}</span>
                            <Copy className="w-3 h-3 text-y2k-muted" />
                          </button>
                        ) : (
                          <span className="text-y2k-muted">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {c.access_code ? (
                          <button
                            type="button"
                            onClick={() =>
                              onCopyText(c.access_code, 'Codigo copiado.')
                            }
                            className="hover:underline text-y2k-ink inline-flex items-center gap-1"
                          >
                            <span>{c.access_code}</span>
                            <Copy className="w-3 h-3 text-y2k-muted" />
                          </button>
                        ) : (
                          <span className="text-y2k-muted">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {c.has_password ? (
                          <div className="inline-flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-y2k-border">
                            <span className="text-y2k-ink font-semibold">
                              {isLoading
                                ? 'Descriptografando...'
                                : revealed
                                  ? revealed
                                  : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleReveal(c.id)}
                              disabled={isLoading}
                              title={revealed ? 'Ocultar senha' : 'Revelar senha'}
                              className="text-y2k-muted hover:text-y2k-ink p-0.5"
                            >
                              {revealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopySecret(c.id)}
                              disabled={isLoading}
                              title="Copiar senha"
                              className="text-y2k-muted hover:text-y2k-ink p-0.5"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-y2k-muted">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-y2k-muted">
                        {c.purpose || '-'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteVaultItem(c.id)}
                          title="Remover cliente"
                          className="p-1 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
