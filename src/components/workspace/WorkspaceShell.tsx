'use client';

import { useCallback, useState, useTransition } from 'react';
import {
  LayoutGrid,
  GraduationCap,
  Briefcase,
  Compass,
  Search,
  Plus,
  LogOut,
  X,
  RotateCcw,
  Trash2,
  Shield,
  CheckCircle2,
} from 'lucide-react';
import type {
  TaskArea,
  TaskItem,
  TaskStatus,
  TaskSubitem,
  VisionItem,
  VisionKind,
  WorkspaceData,
} from '@/types/workspace';
import { signOut } from '@/app/actions/auth';
import {
  createTaskAction,
  deleteTaskAction,
  resetRitualAction,
  resetWorkspaceDataAction,
  toggleSubitemAction,
  updateTaskStatusAction,
  updateWorkTaskAction,
} from '@/app/actions/tasks';
import { createVaultEntry, deleteVaultEntry } from '@/app/actions/vault';
import {
  createVisionItemAction,
  toggleVisionItemAction,
} from '@/app/actions/vision';
import HubTab from './HubTab';
import AcademicTab from './AcademicTab';
import WorkTab from './WorkTab';
import VisionTab from './VisionTab';

interface WorkspaceShellProps {
  initialData: WorkspaceData;
}

export default function WorkspaceShell({ initialData }: WorkspaceShellProps) {
  const [data, setData] = useState<WorkspaceData>(initialData);
  const [activeTab, setActiveTab] = useState<
    'hub' | 'academic' | 'work' | 'vision2027'
  >('hub');
  const [globalQuery, setGlobalQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Demand Modal State
  const [demandModalOpen, setDemandModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [demandArea, setDemandArea] = useState<'Trabalho' | 'Academico' | 'Pessoal'>('Trabalho');
  const [demandTitle, setDemandTitle] = useState('');
  const [demandDeadline, setDemandDeadline] = useState('');
  const [demandCategory, setDemandCategory] = useState('');
  const [demandSubitems, setDemandSubitems] = useState('');
  const [demandNotes, setDemandNotes] = useState('');

  // Vault Modal State
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vClientName, setVClientName] = useState('');
  const [vCnpj, setVCnpj] = useState('');
  const [vCpfLogin, setVCpfLogin] = useState('');
  const [vAccessCode, setVAccessCode] = useState('');
  const [vPassword, setVPassword] = useState('');
  const [vPurpose, setVPurpose] = useState('');

  // Confirm Modal State
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    desc: string;
    variant: 'delete' | 'reset';
    onConfirm: () => void;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const copyText = useCallback(
    async (text: string, msg: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg || 'Copiado.');
      } catch {
        showToast('Nao foi possivel copiar para a area de transferencia.');
      }
    },
    [showToast]
  );

  // ==================== TASK HANDLERS ====================
  function updateTaskInState(updated: TaskItem) {
    setData((prev) => {
      const replaceList = (list: TaskItem[]) =>
        list.map((t) => (t.id === updated.id ? updated : t));
      return {
        ...prev,
        pote1: replaceList(prev.pote1),
        pote3: replaceList(prev.pote3),
        academico: replaceList(prev.academico),
        ritual: replaceList(prev.ritual),
        trabalho: replaceList(prev.trabalho),
      };
    });
  }

  function removeTaskFromState(taskId: string) {
    setData((prev) => ({
      ...prev,
      pote1: prev.pote1.filter((t) => t.id !== taskId),
      pote3: prev.pote3.filter((t) => t.id !== taskId),
      academico: prev.academico.filter((t) => t.id !== taskId),
      ritual: prev.ritual.filter((t) => t.id !== taskId),
      trabalho: prev.trabalho.filter((t) => t.id !== taskId),
    }));
  }

  function handleToggleSimpleTask(task: TaskItem) {
    const nextStatus: TaskStatus =
      task.status === 'completed' ? 'pending' : 'completed';
    updateTaskInState({ ...task, status: nextStatus });

    startTransition(async () => {
      const res = await updateTaskStatusAction(task.id, nextStatus, false);
      if (res.error) {
        updateTaskInState(task);
        showToast(res.error);
      }
    });
  }

  function handleQuickCompleteWorkTask(task: TaskItem) {
    const targetCompleted = task.status !== 'completed';
    const nextStatus: TaskStatus = targetCompleted ? 'completed' : 'pending';
    const nextSubs = task.subitems.map((s) => ({
      ...s,
      done: targetCompleted,
    }));
    updateTaskInState({ ...task, status: nextStatus, subitems: nextSubs });

    startTransition(async () => {
      const res = await updateTaskStatusAction(task.id, nextStatus, true);
      if (res.error) {
        updateTaskInState(task);
        showToast(res.error);
      } else {
        showToast(
          targetCompleted
            ? `Tarefa "${task.title}" concluida.`
            : 'Tarefa reaberta.'
        );
      }
    });
  }

  function handleToggleSubitem(task: TaskItem, sub: TaskSubitem) {
    const nextDone = !sub.done;
    const nextSubs = task.subitems.map((s) =>
      s.id === sub.id ? { ...s, done: nextDone } : s
    );
    const allDone = nextSubs.length > 0 && nextSubs.every((s) => s.done);
    const someDone = nextSubs.some((s) => s.done);
    const nextStatus: TaskStatus = allDone
      ? 'completed'
      : someDone
        ? 'in-progress'
        : 'pending';

    updateTaskInState({ ...task, status: nextStatus, subitems: nextSubs });

    startTransition(async () => {
      const res = await toggleSubitemAction(sub.id, task.id, nextDone);
      if (res.error) {
        updateTaskInState(task);
        showToast(res.error);
      }
    });
  }

  function handleMoveKanban(task: TaskItem, nextStatus: TaskStatus) {
    const syncSubs = nextStatus === 'completed';
    const nextSubs = syncSubs
      ? task.subitems.map((s) => ({ ...s, done: true }))
      : task.subitems;
    updateTaskInState({ ...task, status: nextStatus, subitems: nextSubs });

    startTransition(async () => {
      const res = await updateTaskStatusAction(task.id, nextStatus, syncSubs);
      if (res.error) {
        updateTaskInState(task);
        showToast(res.error);
      }
    });
  }

  async function handleAddPote1(title: string) {
    if (data.pote1.length >= 3) {
      showToast(
        'Regra do Pote 1: maximo 3 acoes ativas. Conclua ou remova antes.'
      );
      return;
    }

    const res = await createTaskAction({
      area: 'pote1',
      title,
      deadline: 'Hoje',
      category: 'Pote 1',
      notes: '',
      meta: 'Adicionado hoje',
    });

    if (res.error || !res.data) {
      showToast(res.error ?? 'Erro ao adicionar ao Pote 1.');
      return;
    }

    setData((prev) => ({ ...prev, pote1: [...prev.pote1, res.data!] }));
    showToast('Adicionado ao Pote 1.');
  }

  async function handleAddPote3(title: string) {
    const res = await createTaskAction({
      area: 'pote3',
      title,
      deadline: '',
      category: 'Estacionado',
      notes: '',
    });

    if (res.error || !res.data) {
      showToast(res.error ?? 'Erro ao adicionar ao Estacionamento.');
      return;
    }

    setData((prev) => ({ ...prev, pote3: [...prev.pote3, res.data!] }));
    showToast('Ideia adicionada ao Estacionamento.');
  }

  function handleDeleteTask(taskId: string) {
    removeTaskFromState(taskId);
    startTransition(async () => {
      const res = await deleteTaskAction(taskId);
      if (res.error) {
        showToast(res.error);
      } else {
        showToast('Item removido.');
      }
    });
  }

  function handleResetRitual() {
    setData((prev) => ({
      ...prev,
      ritual: prev.ritual.map((r) => ({ ...r, status: 'pending' })),
    }));
    startTransition(async () => {
      const res = await resetRitualAction();
      if (res.error) showToast(res.error);
      else showToast('Ritual semanal pronto para a proxima semana.');
    });
  }

  // ==================== DEMAND MODAL ====================
  function openNewDemandModal() {
    setEditingTask(null);
    setDemandArea('Trabalho');
    setDemandTitle('');
    setDemandDeadline('');
    setDemandCategory('');
    setDemandSubitems('');
    setDemandNotes('');
    setDemandModalOpen(true);
  }

  function openEditWorkTask(task: TaskItem) {
    setEditingTask(task);
    setDemandTitle(task.title);
    setDemandDeadline(task.deadline);
    setDemandCategory(task.category);
    setDemandSubitems(task.subitems.map((s) => s.text).join('\n'));
    setDemandNotes(task.notes);
    setDemandModalOpen(true);
  }

  async function handleSaveDemand(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = demandTitle.trim();
    const cleanDeadline = demandDeadline.trim();
    if (!cleanTitle) return;

    const rawSubs = demandSubitems
      .split('\n')
      .map((l) => l.trim().replace(/^[-*]\s*/, ''))
      .filter(Boolean);

    if (editingTask) {
      const res = await updateWorkTaskAction({
        id: editingTask.id,
        area: 'trabalho',
        title: cleanTitle,
        deadline: cleanDeadline,
        category: demandCategory.trim() || 'Trabalho',
        notes: demandNotes.trim(),
        subitems: rawSubs,
      });

      if (res.error || !res.data) {
        showToast(res.error ?? 'Erro ao atualizar tarefa.');
        return;
      }

      updateTaskInState(res.data);
      setDemandModalOpen(false);
      showToast('Tarefa atualizada.');
      return;
    }

    let targetArea: TaskArea = 'trabalho';
    if (demandArea === 'Academico') {
      targetArea = data.pote1.length < 3 ? 'pote1' : 'pote3';
    } else if (demandArea === 'Pessoal') {
      targetArea = 'pote3';
    }

    const res = await createTaskAction({
      area: targetArea,
      title:
        targetArea === 'pote3' && cleanDeadline
          ? `${cleanTitle} (${cleanDeadline})`
          : cleanTitle,
      deadline: cleanDeadline,
      category: demandCategory.trim() || demandArea,
      notes: demandNotes.trim(),
      meta: `${cleanDeadline} | ${demandCategory.trim() || demandArea}`,
      subitems: rawSubs,
    });

    if (res.error || !res.data) {
      showToast(res.error ?? 'Erro ao salvar demanda.');
      return;
    }

    setData((prev) => {
      if (targetArea === 'trabalho') {
        return { ...prev, trabalho: [res.data!, ...prev.trabalho] };
      }
      if (targetArea === 'pote1') {
        return { ...prev, pote1: [...prev.pote1, res.data!] };
      }
      return { ...prev, pote3: [res.data!, ...prev.pote3] };
    });

    setDemandModalOpen(false);
    showToast(`Demanda adicionada em ${demandArea}.`);
  }

  // ==================== VAULT HANDLERS ====================
  async function handleSaveVaultClient(e: React.FormEvent) {
    e.preventDefault();
    if (!vClientName.trim()) return;

    const res = await createVaultEntry({
      client_name: vClientName,
      cnpj: vCnpj,
      cpf_login: vCpfLogin,
      access_code: vAccessCode,
      password: vPassword,
      purpose: vPurpose,
    });

    if (res.error || !res.data) {
      showToast(res.error ?? 'Erro ao salvar cliente no cofre.');
      return;
    }

    setData((prev) => ({
      ...prev,
      vault: [...prev.vault, res.data!].sort((a, b) =>
        a.client_name.localeCompare(b.client_name)
      ),
    }));
    setVClientName('');
    setVCnpj('');
    setVCpfLogin('');
    setVAccessCode('');
    setVPassword('');
    setVPurpose('');
    setVaultModalOpen(false);
    showToast('Credencial criptografada (AES-256-GCM) e salva no cofre.');
  }

  function handleDeleteVaultItem(entryId: string) {
    setConfirmState({
      open: true,
      title: 'Remover Credencial?',
      desc: 'Este cliente e sua senha criptografada serao removidos permanentemente do cofre.',
      variant: 'delete',
      onConfirm: () => {
        setConfirmState(null);
        setData((prev) => ({
          ...prev,
          vault: prev.vault.filter((v) => v.id !== entryId),
        }));
        startTransition(async () => {
          const res = await deleteVaultEntry(entryId);
          if (res.error) showToast(res.error);
          else showToast('Credencial removida do cofre.');
        });
      },
    });
  }

  // ==================== VISION HANDLERS ====================
  function handleToggleVision(item: VisionItem) {
    const nextDone = !item.done;
    setData((prev) => ({
      ...prev,
      vision: prev.vision.map((v) =>
        v.id === item.id ? { ...v, done: nextDone } : v
      ),
    }));

    startTransition(async () => {
      const res = await toggleVisionItemAction(item.id, nextDone);
      if (res.error) {
        setData((prev) => ({
          ...prev,
          vision: prev.vision.map((v) =>
            v.id === item.id ? { ...v, done: item.done } : v
          ),
        }));
        showToast(res.error);
      }
    });
  }

  async function handleAddVision(input: {
    kind: VisionKind;
    group_key: string;
    group_title: string;
    group_badge: string;
    group_color: string;
    text: string;
  }) {
    const res = await createVisionItemAction(input);
    if (res.error || !res.data) {
      showToast(res.error ?? 'Erro ao adicionar meta.');
      return;
    }
    setData((prev) => ({ ...prev, vision: [...prev.vision, res.data!] }));
    showToast('Meta adicionada ao Mapa de Visao 2027.');
  }

  // ==================== GLOBAL SEARCH ====================
  const searchMatches = (() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const out: { area: string; title: string; sub: string }[] = [];

    data.pote1.forEach((p) => {
      if (p.title.toLowerCase().includes(q)) {
        out.push({ area: 'Pote 1', title: p.title, sub: p.meta });
      }
    });
    data.academico.forEach((s) => {
      if (s.title.toLowerCase().includes(q)) {
        out.push({ area: 'Academico', title: s.title, sub: s.deadline });
      }
    });
    data.trabalho.forEach((w) => {
      const hitSub = w.subitems.some((s) => s.text.toLowerCase().includes(q));
      if (
        w.title.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        hitSub
      ) {
        out.push({
          area: `Fiscal | Dia ${w.deadline}`,
          title: w.title,
          sub: w.notes,
        });
      }
    });
    data.vault.forEach((c) => {
      if (
        c.client_name.toLowerCase().includes(q) ||
        c.cnpj.toLowerCase().includes(q)
      ) {
        out.push({
          area: 'Cofre Cliente',
          title: c.client_name,
          sub: `${c.cnpj || '-'} | ${c.purpose}`,
        });
      }
    });
    data.vision.forEach((v) => {
      if (v.text.toLowerCase().includes(q)) {
        out.push({
          area: `Visao 2027 | ${v.group_title}`,
          title: v.text,
          sub: v.group_badge,
        });
      }
    });

    return out.slice(0, 6);
  })();

  return (
    <div className="min-h-screen flex flex-col">
      {/* STICKY HEADER */}
      <header className="sticky top-0 z-30 glass-card border-b border-y2k-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3">
            {/* Brand Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-y2k-pinkSoft via-y2k-lilacSoft to-y2k-cyanSoft flex items-center justify-center border border-y2k-border shadow-retro">
                <span className="font-display font-bold text-base brand-k">
                  K
                </span>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-y2k-ink">
                    wor<span className="brand-k">K</span>.space
                  </span>
                  <span className="hidden sm:inline-block font-mono text-[10px] text-y2k-muted">
                    /workaspace/
                  </span>
                </div>
                <p className="text-[11px] text-y2k-muted hidden md:block">
                  Academico / Fiscal / Visao 2027
                </p>
              </div>
            </div>

            {/* Global Search */}
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Buscar demanda, disciplina, cliente, CNPJ ou meta 2027..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/85 border border-y2k-border text-xs text-y2k-ink placeholder:text-y2k-muted/70 focus:outline-none focus:border-y2k-ink/40 focus:bg-white transition"
              />
              <Search className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-2.5" />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  className="absolute right-2.5 top-2 text-y2k-muted hover:text-y2k-ink"
                  title="Limpar busca"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={openNewDemandModal}
                className="px-3.5 py-2 rounded-xl bg-y2k-ink hover:bg-y2k-ink/90 text-white font-display font-semibold text-xs transition shadow-retro flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nova Demanda</span>
                <span className="sm:hidden">Nova</span>
              </button>

              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 border border-y2k-border">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs font-semibold text-y2k-ink">
                  {data.profile.full_name}
                </span>
              </div>

              <button
                type="button"
                onClick={() => startTransition(() => signOut())}
                title="Sair do worK.space"
                className="px-3 py-2 rounded-xl bg-white/85 hover:bg-y2k-pinkSoft border border-y2k-border text-y2k-ink font-display font-semibold text-xs transition inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>

          {/* 4 MAIN NAVIGATION TABS */}
          <nav className="flex items-center gap-1.5 overflow-x-auto pb-2.5 pt-0.5">
            {(
              [
                { id: 'hub', label: 'Hub Central', icon: LayoutGrid },
                {
                  id: 'academic',
                  label: 'Vertente Academica e Rotina',
                  icon: GraduationCap,
                },
                {
                  id: 'work',
                  label: 'Vertente Trabalho (Contabil e Fiscal)',
                  icon: Briefcase,
                },
                {
                  id: 'vision2027',
                  label: 'Mapa de Visao 2027',
                  icon: Compass,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-display whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                    active
                      ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                      : 'font-medium bg-white/75 hover:bg-white text-y2k-muted hover:text-y2k-ink border border-y2k-border'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full">
        {/* Global Search Results Banner */}
        {globalQuery.trim() && (
          <div className="mb-6 glass-card rounded-2xl p-4 shadow-retro">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-lilacSoft border border-y2k-border text-y2k-ink font-semibold">
                  BUSCA GLOBAL
                </span>
                <span className="text-xs font-semibold text-y2k-ink">
                  Resultados para &ldquo;{globalQuery}&rdquo;
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGlobalQuery('')}
                className="text-xs text-y2k-muted hover:text-y2k-ink underline"
              >
                Limpar
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchMatches.length === 0 ? (
                <p className="text-xs text-y2k-muted col-span-full">
                  Nenhum registro encontrado para &ldquo;{globalQuery}&rdquo;.
                </p>
              ) : (
                searchMatches.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white border border-y2k-border"
                  >
                    <span className="font-mono text-[10px] text-y2k-muted block">
                      {m.area}
                    </span>
                    <p className="text-xs font-bold text-y2k-ink truncate">
                      {m.title}
                    </p>
                    <span className="text-[11px] text-y2k-muted truncate block">
                      {m.sub}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'hub' && (
          <HubTab
            pote1={data.pote1}
            pote3={data.pote3}
            academico={data.academico}
            trabalho={data.trabalho}
            onToggleSimpleTask={handleToggleSimpleTask}
            onQuickCompleteWorkTask={handleQuickCompleteWorkTask}
            onAddPote1={handleAddPote1}
            onAddPote3={handleAddPote3}
            onDeleteTask={handleDeleteTask}
            onGoAcademic={() => setActiveTab('academic')}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'academic' && (
          <AcademicTab
            schedule={data.profile.weekly_schedule}
            subjects={data.academico}
            ritual={data.ritual}
            onToggleSimpleTask={handleToggleSimpleTask}
            onResetRitual={handleResetRitual}
          />
        )}

        {activeTab === 'work' && (
          <WorkTab
            workTasks={data.trabalho}
            vault={data.vault}
            onToggleSubitem={handleToggleSubitem}
            onQuickCompleteWorkTask={handleQuickCompleteWorkTask}
            onMoveKanban={handleMoveKanban}
            onEditWorkTask={openEditWorkTask}
            onPromptDeleteWorkTask={(task) =>
              setConfirmState({
                open: true,
                title: 'Excluir Tarefa?',
                desc: 'Esta tarefa fiscal sera removida permanentemente do banco de dados.',
                variant: 'delete',
                onConfirm: () => {
                  setConfirmState(null);
                  handleDeleteTask(task.id);
                },
              })
            }
            onOpenNewVaultModal={() => setVaultModalOpen(true)}
            onDeleteVaultItem={handleDeleteVaultItem}
            onCopyText={copyText}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'vision2027' && (
          <VisionTab
            vision={data.vision}
            onToggleVision={handleToggleVision}
            onAddVision={handleAddVision}
          />
        )}
      </main>

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 w-full flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-y2k-muted border-t border-y2k-border/60">
        <div className="flex items-center gap-2 font-mono">
          <span>
            KarolOS // wor<strong className="text-y2k-ink">K</strong>.space
          </span>
          <span>/</span>
          <span>PostgreSQL + RLS + AES-256-GCM</span>
        </div>
        <button
          type="button"
          onClick={() =>
            setConfirmState({
              open: true,
              title: 'Restaurar Dados Iniciais?',
              desc: 'Isso substituira suas tarefas e metas atuais pelo template inicial do KarolOS no Supabase.',
              variant: 'reset',
              onConfirm: () => {
                setConfirmState(null);
                startTransition(async () => {
                  const res = await resetWorkspaceDataAction();
                  if (res.error) showToast(res.error);
                  else window.location.reload();
                });
              },
            })
          }
          className="font-mono text-[11px] px-3 py-1 rounded-lg bg-white/80 hover:bg-y2k-pinkSoft border border-y2k-border text-y2k-muted hover:text-y2k-ink transition inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Restaurar Dados Iniciais</span>
        </button>
      </footer>

      {/* MODAL: CREATE / EDIT DEMAND */}
      {demandModalOpen && (
        <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card bg-white rounded-3xl w-full max-w-lg p-6 shadow-retro">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-pinkSoft border border-y2k-pink/60 font-bold">
                  worK.space
                </span>
                <h3 className="font-display font-bold text-base text-y2k-ink">
                  {editingTask ? 'Editar Tarefa Fiscal' : 'Nova Demanda'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDemandModalOpen(false)}
                className="text-y2k-muted hover:text-y2k-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDemand}
              className="space-y-3.5 max-h-[78vh] overflow-y-auto pr-1"
            >
              {!editingTask && (
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Vertente / Destino *
                  </label>
                  <select
                    value={demandArea}
                    onChange={(e) =>
                      setDemandArea(
                        e.target.value as 'Trabalho' | 'Academico' | 'Pessoal'
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-medium focus:outline-none focus:border-y2k-ink/40"
                  >
                    <option value="Trabalho">
                      Vertente Trabalho (Contabil e Fiscal)
                    </option>
                    <option value="Academico">
                      Vertente Academica (Pote 1 / Estudo)
                    </option>
                    <option value="Pessoal">
                      Pessoal e Estacionamento (Pote 3)
                    </option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Titulo da Tarefa / Demanda *
                </label>
                <input
                  type="text"
                  required
                  value={demandTitle}
                  onChange={(e) => setDemandTitle(e.target.value)}
                  placeholder="Ex: Emissao de Certidoes / Estudar Automatos..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Prazo / Data *
                  </label>
                  <input
                    type="text"
                    required
                    value={demandDeadline}
                    onChange={(e) => setDemandDeadline(e.target.value)}
                    placeholder="Ex: 01, 01-05, 20, Hoje..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={demandCategory}
                    onChange={(e) => setDemandCategory(e.target.value)}
                    placeholder="Ex: Certidoes, Notas Fiscais, LFC..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Sub-itens / Empresas (um por linha)
                </label>
                <textarea
                  rows={4}
                  value={demandSubitems}
                  onChange={(e) => setDemandSubitems(e.target.value)}
                  placeholder={'Empresa A\nEmpresa B (CNPJ: 00.000.000/0001-00)'}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Observacoes
                </label>
                <input
                  type="text"
                  value={demandNotes}
                  onChange={(e) => setDemandNotes(e.target.value)}
                  placeholder="Instrucoes ou detalhes adicionais..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-y2k-border">
                <button
                  type="button"
                  onClick={() => setDemandModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:bg-y2k-ink/90 transition"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NEW VAULT CLIENT */}
      {vaultModalOpen && (
        <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card bg-white rounded-3xl w-full max-w-lg p-6 shadow-retro">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-y2k-border">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-cyanSoft border border-y2k-cyan/70 font-bold">
                  <Shield className="w-3 h-3" />
                  AES-256-GCM
                </span>
                <h3 className="font-display font-bold text-base text-y2k-ink">
                  Nova Credencial no Cofre
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVaultModalOpen(false)}
                className="text-y2k-muted hover:text-y2k-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVaultClient} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Cliente / Empresa *
                </label>
                <input
                  type="text"
                  required
                  value={vClientName}
                  onChange={(e) => setVClientName(e.target.value)}
                  placeholder="Nome do cliente ou razao social"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    value={vCnpj}
                    onChange={(e) => setVCnpj(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    CPF / Login
                  </label>
                  <input
                    type="text"
                    value={vCpfLogin}
                    onChange={(e) => setVCpfLogin(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Codigo / CS
                  </label>
                  <input
                    type="text"
                    value={vAccessCode}
                    onChange={(e) => setVAccessCode(e.target.value)}
                    placeholder="CS: 000000000"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-y2k-ink mb-1">
                    Senha GOV / e-CAC
                  </label>
                  <input
                    type="password"
                    value={vPassword}
                    onChange={(e) => setVPassword(e.target.value)}
                    placeholder="Criptografada antes de salvar"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-y2k-ink mb-1">
                  Finalidade
                </label>
                <input
                  type="text"
                  value={vPurpose}
                  onChange={(e) => setVPurpose(e.target.value)}
                  placeholder="Ex: Parcelamento MEI / Procuracao e-CAC"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs focus:outline-none focus:border-y2k-ink/40"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-y2k-border">
                <button
                  type="button"
                  onClick={() => setVaultModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-y2k-muted hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:bg-y2k-ink/90 transition"
                >
                  Criptografar e Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM DELETE / RESET */}
      {confirmState?.open && (
        <div className="fixed inset-0 z-50 bg-y2k-ink/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card bg-white rounded-3xl w-full max-w-sm p-6 text-center shadow-retro-pink">
            <div className="w-10 h-10 rounded-full bg-y2k-pinkSoft border border-y2k-pink flex items-center justify-center mx-auto mb-3 text-y2k-ink">
              {confirmState.variant === 'delete' ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
            </div>
            <h3 className="font-display font-bold text-base text-y2k-ink mb-1">
              {confirmState.title}
            </h3>
            <p className="text-xs text-y2k-muted mb-5">{confirmState.desc}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="flex-1 py-2 rounded-xl bg-slate-100 text-xs font-semibold text-y2k-ink hover:bg-slate-200 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmState.onConfirm}
                className="flex-1 py-2 rounded-xl bg-y2k-ink text-white text-xs font-semibold hover:bg-y2k-ink/90 transition"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 transition-all duration-300">
          <div className="glass-card bg-white/95 px-4 py-2.5 rounded-2xl shadow-retro flex items-center gap-2 text-xs font-medium text-y2k-ink">
            <CheckCircle2 className="w-3.5 h-3.5 text-y2k-ink shrink-0" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  );
}
