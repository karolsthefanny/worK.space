'use client';

import { useMemo, useState } from 'react';
import {
  LayoutGrid,
  GraduationCap,
  Briefcase,
  User,
  Search,
  Plus,
  Upload,
  X,
  Trash2,
  CheckCircle2,
  Sparkles,
  Calendar,
  Kanban,
  Layers,
  BookOpen,
  Shield,
  Compass,
  BarChart3,
  LogOut,
  Loader2,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react';
import { performFastLogout } from '@/lib/logout';
import { deriveTaskView, DOMAIN_META, matchesDomain } from '@/lib/tasks';
import { WorkspaceProvider, useWorkspace, type WorkspaceUser } from './WorkspaceProvider';
import WeeklyCalendar from './WeeklyCalendar';
import KanbanBoard from './KanbanBoard';
import ThreePotsView from './ThreePotsView';
import SubjectsPanel from './SubjectsPanel';
import VaultPanel from './VaultPanel';
import VisionPanel from './VisionPanel';
import ProfilePanel from './ProfilePanel';
import AvatarBadge from './AvatarBadge';
import TaskModal from './TaskModal';
import TaskDetailModal from './TaskDetailModal';
import DayDetailModal from './DayDetailModal';
import AnchorModal from './AnchorModal';
import ImportModal from './ImportModal';
import ReportModal from './ReportModal';
import ViewportModal from './ViewportModal';
import type { BoardDomain, ScheduleAnchor, Task } from '@/types/workspace';

type MainTab = 'hub' | 'academic' | 'work' | 'personal';

interface SubTabDef {
  id: string;
  label: string;
  icon: LucideIcon;
}

const SUBTABS: Record<MainTab, SubTabDef[]> = {
  hub: [
    { id: 'pots', label: 'Foco do Dia', icon: Layers },
    { id: 'calendar', label: 'Calendario Geral', icon: Calendar },
    { id: 'kanban', label: 'Kanban Geral', icon: Kanban },
  ],
  academic: [
    { id: 'pots', label: 'Foco do Dia', icon: Layers },
    { id: 'calendar', label: 'Calendario Academico', icon: Calendar },
    { id: 'kanban', label: 'Kanban Academico', icon: Kanban },
    { id: 'subjects', label: 'Disciplinas', icon: BookOpen },
  ],
  work: [
    { id: 'pots', label: 'Foco do Dia', icon: Layers },
    { id: 'calendar', label: 'Calendario Profissional', icon: Calendar },
    { id: 'kanban', label: 'Kanban Profissional', icon: Kanban },
    { id: 'vault', label: 'Cofre de Clientes', icon: Shield },
  ],
  personal: [
    { id: 'pots', label: 'Foco do Dia', icon: Layers },
    { id: 'calendar', label: 'Calendario Pessoal', icon: Calendar },
    { id: 'kanban', label: 'Kanban Pessoal', icon: Kanban },
    { id: 'vision', label: 'Mapa de Visao 2027', icon: Compass },
  ],
};

function WorkspaceInner() {
  const {
    today,
    loading,
    snapshot,
    toast,
    isEmptyWorkspace,
    deleteTask,
    deleteAnchor,
    deleteSubject,
    deletePillar,
    deleteGoal,
    deleteVaultItem,
    loadStarterTemplate,
  } = useWorkspace();

  const [mainTab, setMainTab] = useState<MainTab>('hub');
  const [subTabs, setSubTabs] = useState<Record<MainTab, string>>({
    hub: 'pots',
    academic: 'pots',
    work: 'calendar',
    personal: 'pots',
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [loadingTpl, setLoadingTpl] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Modals (all rendered via ViewportModal centered on device viewport)
  const [taskModal, setTaskModal] = useState<{ task: Task | null; defaults?: Partial<Task> } | null>(
    null
  );
  const [detailTask, setDetailTask] = useState<{
    taskId: string;
    occurrenceDate: string | null;
  } | null>(null);
  const [detailDay, setDetailDay] = useState<string | null>(null);
  const [anchorModal, setAnchorModal] = useState<{
    anchor: ScheduleAnchor | null;
    weekday?: number;
  } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    desc: string;
    onConfirm: () => void;
  } | null>(null);

  const activeDomain: BoardDomain = mainTab === 'hub' ? 'all' : mainTab;
  const activeSubTab = subTabs[mainTab];

  const stats = useMemo(() => {
    const views = snapshot.tasks
      .filter((t) => matchesDomain(t, activeDomain))
      .map((t) => deriveTaskView(t, today))
      .filter((v) => !v.archived);
    const total = views.length;
    const done = views.filter((v) => v.done).length;
    const overdue = views.filter((v) => v.overdue).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, overdue, pct };
  }, [snapshot.tasks, activeDomain, today]);

  const searchMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      area: string;
      title: string;
      sub: string;
      onSelect: () => void;
    }> = [];

    snapshot.tasks.forEach((t) => {
      const subs = snapshot.subitems.filter((s) => s.task_id === t.id);
      if (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        subs.some((s) => s.text.toLowerCase().includes(q))
      ) {
        results.push({
          id: `task:${t.id}`,
          area: `Tarefa • ${DOMAIN_META[t.domain].label}`,
          title: t.title,
          sub: t.due_date ? `Data: ${t.due_date}` : t.category || 'Sem data',
          onSelect: () => {
            setDetailTask({ taskId: t.id, occurrenceDate: t.due_date });
          },
        });
      }
    });

    snapshot.subjects.forEach((s) => {
      if (s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)) {
        results.push({
          id: `sub:${s.id}`,
          area: 'Disciplina • Academico',
          title: s.name,
          sub: s.code || 'Sem sigla',
          onSelect: () => {
            setProfileOpen(false);
            setMainTab('academic');
            setSubTabs((p) => ({ ...p, academic: 'subjects' }));
            setGlobalQuery('');
          },
        });
      }
    });

    snapshot.vault.forEach((c) => {
      if (c.client_name.toLowerCase().includes(q) || c.cnpj.toLowerCase().includes(q)) {
        results.push({
          id: `vault:${c.id}`,
          area: 'Cofre • Profissional',
          title: c.client_name,
          sub: c.cnpj || c.purpose || 'Credencial protegida',
          onSelect: () => {
            setProfileOpen(false);
            setMainTab('work');
            setSubTabs((p) => ({ ...p, work: 'vault' }));
            setGlobalQuery('');
          },
        });
      }
    });

    snapshot.goals.forEach((g) => {
      if (g.text.toLowerCase().includes(q)) {
        results.push({
          id: `goal:${g.id}`,
          area: 'Visao 2027 • Pessoal',
          title: g.text,
          sub: g.period_key ?? 'Meta de Pilar',
          onSelect: () => {
            setProfileOpen(false);
            setMainTab('personal');
            setSubTabs((p) => ({ ...p, personal: 'vision' }));
            setGlobalQuery('');
          },
        });
      }
    });

    return results.slice(0, 8);
  }, [globalQuery, snapshot.tasks, snapshot.subitems, snapshot.subjects, snapshot.vault, snapshot.goals]);

  function confirmAction(title: string, desc: string, fn: () => void) {
    setConfirmState({
      title,
      desc,
      onConfirm: () => {
        setConfirmState(null);
        fn();
      },
    });
  }

  function selectMainTab(tab: MainTab) {
    setProfileOpen(false);
    setMainTab(tab);
  }

  function selectSubTab(subId: string) {
    setSubTabs((prev) => ({ ...prev, [mainTab]: subId }));
  }

  return (
    <div className="min-h-[100dvh] flex flex-col safe-bottom">
      {/* STICKY HEADER (Responsive for iOS Safari & Desktop) */}
      <header className="sticky top-0 z-30 glass-card border-b border-y2k-border safe-top">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
            {/* Left Group: Brand Logo + Desktop Search aligned left */}
            <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => selectMainTab('hub')}
                className="flex items-center shrink-0 rounded-xl dark:bg-white/95 dark:px-2 dark:py-1 transition hover:opacity-90"
                title="Ir para o Hub Geral"
              >
                <img
                  src="/logo-workspace.png"
                  alt="worK.space"
                  className="h-8 sm:h-10 w-auto object-contain"
                />
              </button>

              {/* Desktop inline search bar (md+) */}
              <div className="relative hidden md:block flex-1 max-w-md">
                <input
                  type="text"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Buscar tarefa, disciplina, cliente ou meta 2027..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/85 border border-y2k-border text-xs text-y2k-ink placeholder:text-y2k-muted/70 focus:outline-none focus:border-y2k-ink/40 focus:bg-white transition"
                />
                <Search className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-2.5" />
                {globalQuery && (
                  <button
                    type="button"
                    onClick={() => setGlobalQuery('')}
                    className="absolute right-2.5 top-2 text-y2k-muted hover:text-y2k-ink"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Mobile Search Toggle (< md) */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((o) => !o)}
                title="Buscar"
                className={`md:hidden p-2 rounded-xl border transition ${
                  mobileSearchOpen || globalQuery
                    ? 'bg-y2k-lilacSoft border-y2k-ink text-y2k-ink'
                    : 'bg-white/90 border-y2k-border text-y2k-ink'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                title="Emitir Relatorio Semanal ou Mensal"
                className="p-2 sm:px-3 sm:py-2 rounded-xl bg-y2k-pinkSoft/80 hover:bg-y2k-pinkSoft border border-y2k-pink/70 text-y2k-ink font-display font-semibold text-xs transition inline-flex items-center gap-1.5"
              >
                <BarChart3 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden md:inline">Relatorio</span>
              </button>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                title="Importar .xlsx, .csv, .txt, .md, .docx ou .pdf"
                className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/90 hover:bg-y2k-cyanSoft border border-y2k-border text-y2k-ink font-display font-semibold text-xs transition inline-flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden md:inline">Importar</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setTaskModal({
                    task: null,
                    defaults: {
                      domain: mainTab === 'hub' ? 'academic' : mainTab,
                    },
                  })
                }
                className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-y2k-ink hover:opacity-90 text-white font-display font-semibold text-xs transition shadow-retro inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="sm:hidden">Nova</span>
                <span className="hidden sm:inline">Nova Tarefa</span>
              </button>

              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                title="Perfil e Preferencias"
                className={`flex items-center gap-2 p-1 lg:pr-2.5 rounded-xl border transition ${
                  profileOpen
                    ? 'border-y2k-ink bg-y2k-lilacSoft shadow-retro'
                    : 'border-y2k-border bg-white/90 hover:bg-y2k-lilacSoft/50'
                }`}
              >
                <AvatarBadge
                  avatar={snapshot.profile.avatar}
                  name={snapshot.profile.full_name || 'K'}
                  size="sm"
                />
                <span className="hidden lg:inline text-xs font-semibold text-y2k-ink max-w-[110px] truncate">
                  {snapshot.profile.full_name || 'Perfil'}
                </span>
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={() => {
                  if (loggingOut) return;
                  setLoggingOut(true);
                  void performFastLogout();
                }}
                title="Sair da conta"
                className="hidden sm:inline-flex px-2.5 py-2 rounded-xl bg-white/90 hover:bg-rose-50 border border-y2k-border text-y2k-muted hover:text-rose-700 text-xs font-display font-semibold items-center gap-1.5 disabled:opacity-60 transition"
              >
                {loggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span className="hidden xl:inline">{loggingOut ? 'Saindo...' : 'Sair'}</span>
              </button>
            </div>
          </div>

          {/* Mobile Expandable Search Bar (< md) */}
          {(mobileSearchOpen || globalQuery) && (
            <div className="md:hidden pb-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Buscar tarefa, disciplina, cliente ou meta..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-y2k-border text-xs text-y2k-ink"
                />
                <Search className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => {
                    setGlobalQuery('');
                    setMobileSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-2.5 text-y2k-muted hover:text-y2k-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* PRIMARY NAVIGATION: 4 MAIN TABS */}
          <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 pt-0.5">
            {(
              [
                { id: 'hub', label: 'Hub Geral', icon: LayoutGrid },
                { id: 'academic', label: 'Academico', icon: GraduationCap },
                { id: 'work', label: 'Profissional', icon: Briefcase },
                { id: 'personal', label: 'Pessoal', icon: User },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = !profileOpen && mainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectMainTab(tab.id)}
                  className={`flex-1 sm:flex-none justify-center px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-display whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                    active
                      ? 'font-semibold bg-y2k-ink text-white shadow-retro'
                      : 'font-medium bg-white/80 hover:bg-white text-y2k-muted hover:text-y2k-ink border border-y2k-border'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex-1 w-full space-y-4 sm:space-y-5">
        {/* Clickable Global Search Results */}
        {globalQuery.trim() && (
          <div className="glass-card rounded-2xl p-4 shadow-retro">
            <div className="flex items-center justify-between mb-3 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-y2k-lilacSoft border border-y2k-border font-semibold text-y2k-ink shrink-0">
                  BUSCA
                </span>
                <span className="text-xs font-semibold text-y2k-ink truncate">
                  Resultados para &ldquo;{globalQuery}&rdquo;
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGlobalQuery('')}
                className="text-xs text-y2k-muted hover:text-y2k-ink underline shrink-0"
              >
                Limpar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {searchMatches.length === 0 ? (
                <p className="text-xs text-y2k-muted col-span-full">Nenhum registro encontrado.</p>
              ) : (
                searchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={m.onSelect}
                    className="p-3 rounded-xl bg-white hover:bg-y2k-lilacSoft/40 border border-y2k-border text-left transition flex items-start justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-y2k-muted block">{m.area}</span>
                      <p className="text-xs font-bold text-y2k-ink truncate group-hover:underline">
                        {m.title}
                      </p>
                      <span className="text-[11px] text-y2k-muted truncate block">{m.sub}</span>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-y2k-muted shrink-0 mt-0.5" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="glass-card rounded-2xl p-12 text-center font-mono text-xs text-y2k-muted">
            Carregando seu worK.space...
          </div>
        ) : profileOpen ? (
          <ProfilePanel
            onBack={() => setProfileOpen(false)}
            onRequestLoadTemplate={() =>
              confirmAction(
                'Carregar template de exemplo?',
                'Isso adicionara tarefas, disciplinas e pilares de exemplo ao seu workspace atual.',
                () => {
                  void loadStarterTemplate();
                }
              )
            }
          />
        ) : (
          <div className="space-y-4 sm:space-y-5 animate-tab">
            {/* Optional Empty State Banner */}
            {isEmptyWorkspace && (
              <div className="glass-card rounded-2xl p-5 sm:p-6 shadow-retro-pink text-center space-y-3">
                <h2 className="font-display text-base sm:text-lg font-bold text-y2k-ink">
                  Seu worK.space comeca limpo e 100% seu!
                </h2>
                <p className="text-xs text-y2k-muted max-w-lg mx-auto">
                  Crie sua primeira tarefa, importe documentos (.docx, .xlsx, .pdf) ou carregue o template inicial opcional.
                </p>
                <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setTaskModal({
                        task: null,
                        defaults: { domain: mainTab === 'hub' ? 'academic' : mainTab },
                      })
                    }
                    className="px-4 py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Criar primeira tarefa</span>
                  </button>
                  <button
                    type="button"
                    disabled={loadingTpl}
                    onClick={async () => {
                      setLoadingTpl(true);
                      await loadStarterTemplate();
                      setLoadingTpl(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-y2k-pinkSoft via-y2k-lilacSoft to-y2k-cyanSoft border border-y2k-border text-y2k-ink font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{loadingTpl ? 'Carregando...' : 'Carregar template inicial'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* CONTEXTUAL SUB-TABS BAR + PROGRESS SUMMARY */}
            <div className="glass-card rounded-2xl p-3 sm:p-3.5 shadow-retro flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {SUBTABS[mainTab].map((sub) => {
                  const Icon = sub.icon;
                  const active = activeSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => selectSubTab(sub.id)}
                      className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-display whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                        active
                          ? 'font-semibold bg-y2k-lilacSoft border border-y2k-lilac text-y2k-ink'
                          : 'font-medium bg-white/80 border border-y2k-border text-y2k-muted hover:text-y2k-ink'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 lg:pt-0 border-t lg:border-t-0 border-y2k-border/60">
                <span className="font-mono text-[11px] text-y2k-muted">
                  {stats.done}/{stats.total} concluidas ({stats.pct}%)
                  {stats.overdue > 0 ? ` • ${stats.overdue} atrasada(s)` : ''}
                </span>
                <div className="w-20 sm:w-24 bg-y2k-lilacSoft h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-y2k-pink via-y2k-lilac to-y2k-cyan h-full transition-all duration-500"
                    style={{ width: `${stats.pct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* CONTEXTUAL VIEW RENDERER */}
            {activeSubTab === 'pots' && (
              <ThreePotsView
                domain={activeDomain}
                onCreateTask={(defaults) => setTaskModal({ task: null, defaults })}
                onOpenTask={(task, occurrenceDate) =>
                  setDetailTask({ taskId: task.id, occurrenceDate })
                }
                onEditTask={(task) => setTaskModal({ task })}
                onDeleteTask={(task) =>
                  confirmAction('Excluir Tarefa?', `Deseja excluir "${task.title}"?`, () => {
                    void deleteTask(task.id);
                  })
                }
              />
            )}

            {activeSubTab === 'calendar' && (
              <WeeklyCalendar
                domain={activeDomain}
                onOpenDay={(dateIso) => setDetailDay(dateIso)}
                onOpenTask={(task, occurrenceDate) =>
                  setDetailTask({ taskId: task.id, occurrenceDate })
                }
                onCreateTask={(defaults) => setTaskModal({ task: null, defaults })}
                onEditTask={(task) => setTaskModal({ task })}
                onDeleteTask={(task) =>
                  confirmAction('Excluir Tarefa?', `Deseja excluir "${task.title}"?`, () => {
                    void deleteTask(task.id);
                  })
                }
                onCreateAnchor={(weekday) => setAnchorModal({ anchor: null, weekday })}
                onEditAnchor={(anchor) => setAnchorModal({ anchor })}
                onDeleteAnchor={(anchor) =>
                  confirmAction('Excluir Atividade?', `Remover "${anchor.title}" da grade?`, () => {
                    void deleteAnchor(anchor.id);
                  })
                }
              />
            )}

            {activeSubTab === 'kanban' && (
              <KanbanBoard
                domain={activeDomain}
                onOpenTask={(task, occurrenceDate) =>
                  setDetailTask({ taskId: task.id, occurrenceDate })
                }
                onCreateTask={(defaults) => setTaskModal({ task: null, defaults })}
                onEditTask={(task) => setTaskModal({ task })}
                onDeleteTask={(task) =>
                  confirmAction('Excluir Tarefa?', `Deseja excluir "${task.title}"?`, () => {
                    void deleteTask(task.id);
                  })
                }
              />
            )}

            {mainTab === 'academic' && activeSubTab === 'subjects' && (
              <SubjectsPanel
                onRequestDelete={(sub) =>
                  confirmAction('Excluir Disciplina?', `Remover "${sub.name}"?`, () => {
                    void deleteSubject(sub.id);
                  })
                }
              />
            )}

            {/* ISOLATION RULE: Vault exclusively inside Profissional */}
            {mainTab === 'work' && activeSubTab === 'vault' && (
              <VaultPanel
                onRequestDelete={(entry) =>
                  confirmAction(
                    'Remover Credencial?',
                    `Excluir "${entry.client_name}" e sua senha criptografada?`,
                    () => {
                      void deleteVaultItem(entry.id);
                    }
                  )
                }
              />
            )}

            {/* ISOLATION RULE: Mapa de Visao 2027 exclusively inside Pessoal */}
            {mainTab === 'personal' && activeSubTab === 'vision' && (
              <VisionPanel
                onRequestDeletePillar={(p) =>
                  confirmAction(
                    'Excluir Pilar?',
                    `Remover "${p.title}" e todas as suas metas vinculadas?`,
                    () => {
                      void deletePillar(p.id);
                    }
                  )
                }
                onRequestDeleteGoal={(g) =>
                  confirmAction('Excluir Meta?', `Remover "${g.text}"?`, () => {
                    void deleteGoal(g.id);
                  })
                }
              />
            )}
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 w-full flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 text-[11px] text-y2k-muted border-t border-y2k-border/60 text-center">
        <div className="flex items-center gap-2 font-mono flex-wrap justify-center">
          <span>
            wor<strong className="text-y2k-ink">K.</strong>space
          </span>
          <span>/</span>
          <span>© 2026 Karol Menezes. Todos os direitos reservados.</span>
        </div>
      </footer>

      {/* MODALS (All centered via ViewportModal Portal) */}
      {detailDay && (
        <DayDetailModal
          dateIso={detailDay}
          domain={activeDomain}
          onClose={() => setDetailDay(null)}
          onOpenTask={(task, occurrenceDate) => {
            setDetailDay(null);
            setDetailTask({ taskId: task.id, occurrenceDate });
          }}
          onCreateTask={(defaults) => {
            setDetailDay(null);
            setTaskModal({ task: null, defaults });
          }}
          onCreateAnchor={(weekday) => {
            setDetailDay(null);
            setAnchorModal({ anchor: null, weekday });
          }}
          onEditAnchor={(anchor) => {
            setDetailDay(null);
            setAnchorModal({ anchor });
          }}
          onDeleteAnchor={(anchor) => {
            setDetailDay(null);
            confirmAction('Excluir Atividade?', `Remover "${anchor.title}" da grade?`, () => {
              void deleteAnchor(anchor.id);
            });
          }}
        />
      )}

      {detailTask && (
        <TaskDetailModal
          taskId={detailTask.taskId}
          occurrenceDate={detailTask.occurrenceDate}
          onClose={() => setDetailTask(null)}
          onEditProperties={(task) => setTaskModal({ task })}
          onDeleteTask={(task) =>
            confirmAction('Excluir Tarefa?', `Deseja excluir "${task.title}"?`, () => {
              void deleteTask(task.id);
            })
          }
        />
      )}

      {taskModal && (
        <TaskModal
          task={taskModal.task}
          defaults={taskModal.defaults}
          onClose={() => setTaskModal(null)}
        />
      )}

      {anchorModal && (
        <AnchorModal
          anchor={anchorModal.anchor}
          defaultWeekday={anchorModal.weekday}
          onClose={() => setAnchorModal(null)}
        />
      )}

      {reportOpen && <ReportModal onClose={() => setReportOpen(false)} />}

      {importOpen && (
        <ImportModal
          defaultDomain={mainTab === 'hub' ? 'work' : mainTab}
          onClose={() => setImportOpen(false)}
        />
      )}

      {confirmState && (
        <ViewportModal
          onClose={() => setConfirmState(null)}
          maxWidthClass="max-w-sm"
          cardClassName="p-6 text-center shadow-retro-pink"
          zIndexClass="z-[110]"
        >
          <div className="w-10 h-10 rounded-full bg-y2k-pinkSoft border border-y2k-pink flex items-center justify-center mx-auto mb-3 text-y2k-ink">
            <Trash2 className="w-4 h-4" />
          </div>
          <h3 className="font-display font-bold text-base text-y2k-ink mb-1">
            {confirmState.title}
          </h3>
          <p className="text-xs text-y2k-muted mb-5">{confirmState.desc}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmState(null)}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-semibold text-y2k-ink hover:bg-slate-200 transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmState.onConfirm}
              className="flex-1 py-2.5 rounded-xl bg-y2k-ink text-white text-xs font-semibold hover:opacity-90 transition"
            >
              Confirmar
            </button>
          </div>
        </ViewportModal>
      )}

      {/* TOAST */}
      {toast && (
        <div
          className="fixed left-4 right-4 sm:left-auto sm:right-5 z-[120] flex justify-center sm:justify-end pointer-events-none"
          style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          <div className="glass-card bg-white/95 px-4 py-2.5 rounded-2xl shadow-retro flex items-center gap-2 text-xs font-medium text-y2k-ink pointer-events-auto">
            <CheckCircle2 className="w-3.5 h-3.5 text-y2k-ink shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkspaceApp({
  user,
}: {
  user: WorkspaceUser;
}) {
  return (
    <WorkspaceProvider user={user}>
      <WorkspaceInner />
    </WorkspaceProvider>
  );
}
