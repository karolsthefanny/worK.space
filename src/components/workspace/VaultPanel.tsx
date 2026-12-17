'use client';

import { useState } from 'react';
import {
  Shield,
  Lock,
  Search,
  Plus,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';
import ViewportModal from './ViewportModal';
import type { VaultEntry } from '@/types/workspace';

export default function VaultPanel({
  onRequestDelete,
}: {
  onRequestDelete: (entry: VaultEntry) => void;
}) {
  const { snapshot, saveVaultItem, revealVaultSecret, copyText, showToast } = useWorkspace();

  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Modal state (centered in device viewport via ViewportModal)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaultEntry | null>(null);
  const [clientName, setClientName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [cpfLogin, setCpfLogin] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [password, setPassword] = useState('');
  const [purpose, setPurpose] = useState('');

  const filtered = snapshot.vault.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.client_name.toLowerCase().includes(q) ||
      c.cnpj.toLowerCase().includes(q) ||
      c.cpf_login.toLowerCase().includes(q) ||
      c.purpose.toLowerCase().includes(q)
    );
  });

  function openNew() {
    setEditing(null);
    setClientName('');
    setCnpj('');
    setCpfLogin('');
    setAccessCode('');
    setPassword('');
    setPurpose('');
    setModalOpen(true);
  }

  function openEdit(c: VaultEntry) {
    setEditing(c);
    setClientName(c.client_name);
    setCnpj(c.cnpj);
    setCpfLogin(c.cpf_login);
    setAccessCode(c.access_code);
    setPassword('');
    setPurpose(c.purpose);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim()) return;
    await saveVaultItem({
      id: editing?.id,
      client_name: clientName,
      cnpj,
      cpf_login: cpfLogin,
      access_code: accessCode,
      password,
      purpose,
    });
    if (editing?.id && password) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[editing.id];
        return next;
      });
    }
    setModalOpen(false);
  }

  async function toggleReveal(id: string) {
    if (revealed[id]) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    setLoadingId(id);
    try {
      const secret = await revealVaultSecret(id);
      setRevealed((prev) => ({ ...prev, [id]: secret }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao revelar senha.');
    } finally {
      setLoadingId(null);
    }
  }

  async function handleCopyPassword(id: string) {
    if (revealed[id]) {
      await copyText(revealed[id], 'Senha copiada.');
      return;
    }
    setLoadingId(id);
    try {
      const secret = await revealVaultSecret(id);
      await copyText(secret, 'Senha descriptografada e copiada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao copiar senha.');
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-retro animate-tab space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <Shield className="w-4 h-4 text-y2k-ink" />
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Cofre de Clientes e Credenciais
            </h3>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-semibold">
              <Lock className="w-2.5 h-2.5" />
              AES-256-GCM
            </span>
          </div>
          <p className="text-xs text-y2k-muted">
            Senhas cifradas antes de salvar e reveladas apenas sob demanda.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar cliente, CNPJ ou CPF..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
            />
            <Search className="w-3.5 h-3.5 text-y2k-muted absolute left-2.5 top-2.5" />
          </div>
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Cliente</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-y2k-border rounded-2xl space-y-2.5">
          <p className="text-xs text-y2k-muted">
            {snapshot.vault.length === 0
              ? 'Nenhuma credencial cadastrada no cofre.'
              : 'Nenhum cliente corresponde ao filtro.'}
          </p>
          {snapshot.vault.length === 0 && (
            <button
              type="button"
              onClick={openNew}
              className="px-4 py-2 rounded-xl bg-y2k-cyanSoft border border-y2k-cyan text-xs font-display font-semibold text-y2k-ink inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar primeira credencial</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Cards (iOS / Android friendly, zero horizontal overflow) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((c) => {
              const isBusy = loadingId === c.id;
              const plain = revealed[c.id];
              return (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-white/95 border border-y2k-border space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-sm text-y2k-ink leading-snug">
                        {c.client_name}
                      </h4>
                      {c.purpose && (
                        <span className="text-[11px] text-y2k-muted block">{c.purpose}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-lg text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(c)}
                        className="p-1.5 rounded-lg text-y2k-muted hover:text-rose-600 hover:bg-rose-50"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    {c.cnpj && (
                      <button
                        type="button"
                        onClick={() => void copyText(c.cnpj, 'CNPJ copiado.')}
                        className="px-2 py-1 rounded-lg bg-y2k-lilacSoft/50 border border-y2k-border inline-flex items-center gap-1 text-y2k-ink"
                      >
                        <span>CNPJ: {c.cnpj}</span>
                        <Copy className="w-3 h-3 text-y2k-muted" />
                      </button>
                    )}
                    {c.cpf_login && (
                      <button
                        type="button"
                        onClick={() => void copyText(c.cpf_login, 'CPF/Login copiado.')}
                        className="px-2 py-1 rounded-lg bg-y2k-lilacSoft/50 border border-y2k-border inline-flex items-center gap-1 text-y2k-ink"
                      >
                        <span>CPF: {c.cpf_login}</span>
                        <Copy className="w-3 h-3 text-y2k-muted" />
                      </button>
                    )}
                    {c.access_code && (
                      <button
                        type="button"
                        onClick={() => void copyText(c.access_code, 'Codigo copiado.')}
                        className="px-2 py-1 rounded-lg bg-y2k-cyanSoft/60 border border-y2k-cyan/70 inline-flex items-center gap-1 text-y2k-ink"
                      >
                        <span>CS: {c.access_code}</span>
                        <Copy className="w-3 h-3 text-y2k-muted" />
                      </button>
                    )}
                  </div>

                  {c.has_password && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-y2k-border/70">
                      <span className="font-mono text-xs font-semibold text-y2k-ink truncate">
                        Senha: {isBusy ? 'Descriptografando...' : plain ?? '••••••••'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void toggleReveal(c.id)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-y2k-border text-xs font-mono text-y2k-ink inline-flex items-center gap-1"
                        >
                          {plain ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{plain ? 'Ocultar' : 'Ver'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCopyPassword(c.id)}
                          className="px-2.5 py-1 rounded-lg bg-y2k-ink text-white text-xs font-mono inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-y2k-border bg-y2k-lilacSoft/70 text-y2k-ink font-display">
                  <th className="py-2.5 px-3 rounded-tl-xl">Cliente / Empresa</th>
                  <th className="py-2.5 px-3">CNPJ</th>
                  <th className="py-2.5 px-3">CPF / Login</th>
                  <th className="py-2.5 px-3">Codigo / CS</th>
                  <th className="py-2.5 px-3">Senha GOV / e-CAC</th>
                  <th className="py-2.5 px-3">Finalidade</th>
                  <th className="py-2.5 px-3 rounded-tr-xl text-right">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-y2k-border/60">
                {filtered.map((c) => {
                  const isBusy = loadingId === c.id;
                  const plain = revealed[c.id];
                  return (
                    <tr key={c.id} className="hover:bg-y2k-lilacSoft/35 transition">
                      <td className="py-3 px-3 font-semibold text-y2k-ink">{c.client_name}</td>
                      <td className="py-3 px-3 font-mono">
                        {c.cnpj ? (
                          <button
                            type="button"
                            onClick={() => void copyText(c.cnpj, 'CNPJ copiado.')}
                            className="px-2 py-0.5 rounded bg-white border border-y2k-border inline-flex items-center gap-1"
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
                            onClick={() => void copyText(c.cpf_login, 'CPF/Login copiado.')}
                            className="px-2 py-0.5 rounded bg-white border border-y2k-border inline-flex items-center gap-1"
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
                            onClick={() => void copyText(c.access_code, 'Codigo copiado.')}
                            className="hover:underline inline-flex items-center gap-1"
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
                            <span className="font-semibold text-y2k-ink">
                              {isBusy ? 'Descriptografando...' : plain ?? '••••••••'}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void toggleReveal(c.id)}
                              className="text-y2k-muted hover:text-y2k-ink p-0.5"
                              title={plain ? 'Ocultar' : 'Revelar'}
                            >
                              {plain ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCopyPassword(c.id)}
                              className="text-y2k-muted hover:text-y2k-ink p-0.5"
                              title="Copiar senha"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-y2k-muted">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-y2k-muted">{c.purpose || '-'}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1 text-y2k-muted hover:text-y2k-ink"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(c)}
                          className="p-1 text-y2k-muted hover:text-rose-600"
                          title="Excluir"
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
        </>
      )}

      {modalOpen && (
        <ViewportModal
          onClose={() => setModalOpen(false)}
          maxWidthClass="max-w-lg"
          cardClassName="p-5 sm:p-6"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
            <h3 className="font-display font-bold text-base text-y2k-ink">
              {editing ? 'Editar Credencial' : 'Novo Cliente no Cofre'}
            </h3>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1.5 rounded-xl text-y2k-muted hover:text-y2k-ink hover:bg-y2k-lilacSoft"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Cliente / Empresa *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex: Maria Joelma MEI"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">CNPJ</label>
                <input
                  type="text"
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0001-00"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">CPF / Login</label>
                <input
                  type="text"
                  value={cpfLogin}
                  onChange={(e) => setCpfLogin(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">Codigo / CS</label>
                <input
                  type="text"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Senha {editing ? '(vazio mantem a atual)' : '(AES-256-GCM)'}
                </label>
                <input
                  type="password"
                  name="vault_client_secret"
                  autoComplete="one-time-code"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">Finalidade</label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Ex: Emissao PGMEI, e-CAC, Prefeitura..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>
            <div className="pt-2.5 flex justify-end gap-2 border-t border-y2k-border">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro"
              >
                Criptografar e Salvar
              </button>
            </div>
          </form>
        </ViewportModal>
      )}
    </div>
  );
}
