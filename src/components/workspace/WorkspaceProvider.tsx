'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { adjustWorkDate, getTodayISO } from '@/lib/dates';
import { newId } from '@/lib/id';
import { createSupabaseRepository } from '@/lib/repository/supabase';
import type { WorkspaceRepository } from '@/lib/repository/types';
import { isRecurring, withOccurrenceDone } from '@/lib/tasks';
import { resolveTemplate, type WorkspaceTemplate } from '@/lib/template';
import type {
  ScheduleAnchor,
  Subject,
  Task,
  TaskStatus,
  TaskSubitem,
  ThemeMode,
  UserProfile,
  VaultEntry,
  VaultInput,
  VisionGoal,
  VisionPillar,
  WorkspaceSnapshot,
} from '@/types/workspace';

export interface WorkspaceUser {
  name: string;
  email: string;
}

interface WorkspaceContextValue {
  user: WorkspaceUser;
  today: string;
  loading: boolean;
  snapshot: WorkspaceSnapshot;
  toast: string | null;
  showToast: (msg: string) => void;
  copyText: (text: string, msg?: string) => Promise<void>;
  // Tasks & Subitems
  saveTask: (task: Task, checklistTexts?: string[]) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTaskDone: (task: Task, occurrenceDate: string | null) => Promise<void>;
  reorderKanban: (updatedTasks: Task[]) => Promise<void>;
  toggleSubitem: (sub: TaskSubitem) => Promise<void>;
  updateSubitemText: (sub: TaskSubitem, text: string) => Promise<void>;
  addSubitem: (taskId: string, text: string) => Promise<void>;
  deleteSubitem: (subId: string) => Promise<void>;
  // Off-days (dias sem trabalho / folga para antecipacao automatica)
  offDays: string[];
  toggleOffDay: (dateIso: string) => void;
  importTasksBatch: (
    items: Array<{ task: Task; checklist: string[] }>
  ) => Promise<{ ok: boolean; error?: string }>;
  // Anchors
  saveAnchor: (anchor: ScheduleAnchor) => Promise<void>;
  deleteAnchor: (id: string) => Promise<void>;
  // Subjects
  saveSubject: (subject: Subject) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  // Vision
  savePillar: (pillar: VisionPillar) => Promise<void>;
  deletePillar: (id: string) => Promise<void>;
  saveGoal: (goal: VisionGoal) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  // Vault
  saveVaultItem: (input: VaultInput) => Promise<void>;
  deleteVaultItem: (id: string) => Promise<void>;
  revealVaultSecret: (id: string) => Promise<string>;
  // Profile & Preferences
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  recordFocusSession: (minutes: number) => Promise<void>;
  exportBackupJson: () => void;
  clearLocalData: () => Promise<void>;
  // Optional starter template
  loadStarterTemplate: () => Promise<void>;
  isEmptyWorkspace: boolean;
}

const DEFAULT_PROFILE: UserProfile = {
  full_name: '',
  email: '',
  username: '',
  avatar: 'initials',
  theme: 'light',
  default_focus_minutes: 30,
  total_focused_minutes: 0,
};

const EMPTY_SNAPSHOT: WorkspaceSnapshot = {
  profile: DEFAULT_PROFILE,
  tasks: [],
  subitems: [],
  anchors: [],
  subjects: [],
  pillars: [],
  goals: [],
  vault: [],
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  user,
  children,
}: {
  user: WorkspaceUser;
  children: ReactNode;
}) {
  const repo: WorkspaceRepository = useMemo(() => createSupabaseRepository(), []);

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState(() => getTodayISO());
  const [toast, setToast] = useState<string | null>(null);
  const [offDays, setOffDays] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('worKspace:offDays');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const toggleOffDay = useCallback((dateIso: string) => {
    setOffDays((prev) => {
      const exists = prev.includes(dateIso);
      const next = exists ? prev.filter((d) => d !== dateIso) : [...prev, dateIso].sort();
      try {
        localStorage.setItem('worKspace:offDays', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const copyText = useCallback(
    async (text: string, msg = 'Copiado.') => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg);
      } catch {
        showToast('Nao foi possivel copiar.');
      }
    },
    [showToast]
  );

  // Refresh clock automatically when midnight passes or tab regains focus
  useEffect(() => {
    const syncToday = () => {
      const nowIso = getTodayISO();
      setToday((prev) => (prev === nowIso ? prev : nowIso));
    };
    const interval = setInterval(syncToday, 60_000);
    window.addEventListener('focus', syncToday);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncToday);
    };
  }, []);

  // Load initial data
  useEffect(() => {
    let active = true;
    setLoading(true);
    repo
      .loadAll(user)
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err) => {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Erro ao carregar workspace.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repo, showToast, user]);

  const promotedIdsRef = useRef<Set<string>>(new Set());

  // Automatically promote tasks scheduled for today into must-do-hoje when their day arrives
  useEffect(() => {
    if (loading) return;
    const offDaySet = new Set(offDays);
    const toPromote = snapshot.tasks.filter((t) => {
      if (isRecurring(t) || t.status === 'completed' || t.pot === 'must_do' || !t.due_date) {
        return false;
      }
      if (promotedIdsRef.current.has(`${today}:${t.id}`)) return false;
      const effDate =
        t.domain === 'work'
          ? adjustWorkDate(t.due_date, offDaySet).effectiveDate
          : t.due_date;
      return effDate === today;
    });

    if (toPromote.length === 0) return;

    const updated = toPromote.map((t) => {
      promotedIdsRef.current.add(`${today}:${t.id}`);
      return { ...t, pot: 'must_do' as const };
    });
    const byId = new Map(updated.map((u) => [u.id, u]));

    setSnapshot((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) => byId.get(t.id) ?? t),
    }));

    void repo.upsert('tasks', updated).catch(() => {
      // silent best-effort sync; ThreePotsView also computes effective pot dynamically
    });
  }, [loading, today, offDays, snapshot.tasks, repo]);

  // Apply theme to <html> immediately whenever profile.theme changes
  useEffect(() => {
    const theme: ThemeMode = snapshot.profile.theme === 'dark' ? 'dark' : 'light';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('worKspace:theme', theme);
    } catch {
      // ignore
    }
  }, [snapshot.profile.theme]);

  const isEmptyWorkspace =
    !loading &&
    snapshot.tasks.length === 0 &&
    snapshot.anchors.length === 0 &&
    snapshot.subjects.length === 0 &&
    snapshot.pillars.length === 0 &&
    snapshot.goals.length === 0 &&
    snapshot.vault.length === 0;

  // ==================== TASKS & SUBITEMS ====================
  const saveTask = useCallback(
    async (task: Task, checklistTexts?: string[]) => {
      const prev = snapshot;
      const existingSubs = prev.subitems.filter((s) => s.task_id === task.id);

      let nextSubsForTask = existingSubs;
      let removedSubIds: string[] = [];

      if (checklistTexts !== undefined) {
        const doneByText = new Map(existingSubs.map((s) => [s.text, s.done]));
        const idByText = new Map(existingSubs.map((s) => [s.text, s.id]));
        const cleanLines = checklistTexts.map((l) => l.trim()).filter(Boolean);
        nextSubsForTask = cleanLines.map((text, idx) => ({
          id: idByText.get(text) ?? newId(),
          task_id: task.id,
          text,
          done: doneByText.get(text) ?? false,
          order_index: idx,
        }));
        const keepIds = new Set(nextSubsForTask.map((s) => s.id));
        removedSubIds = existingSubs.filter((s) => !keepIds.has(s.id)).map((s) => s.id);
      }

      setSnapshot((curr) => ({
        ...curr,
        tasks: curr.tasks.some((t) => t.id === task.id)
          ? curr.tasks.map((t) => (t.id === task.id ? task : t))
          : [...curr.tasks, task],
        subitems:
          checklistTexts !== undefined
            ? [...curr.subitems.filter((s) => s.task_id !== task.id), ...nextSubsForTask]
            : curr.subitems,
      }));

      try {
        await repo.upsert('tasks', [task]);
        if (removedSubIds.length) await repo.remove('task_subitems', removedSubIds);
        if (checklistTexts !== undefined && nextSubsForTask.length) {
          await repo.upsert('task_subitems', nextSubsForTask);
        }
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao salvar tarefa.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        tasks: curr.tasks.filter((t) => t.id !== taskId),
        subitems: curr.subitems.filter((s) => s.task_id !== taskId),
      }));
      try {
        await repo.remove('tasks', [taskId]);
        showToast('Tarefa excluida.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao excluir tarefa.');
      }
    },
    [repo, showToast, snapshot]
  );

  const toggleTaskDone = useCallback(
    async (task: Task, occurrenceDate: string | null) => {
      const prev = snapshot;
      const currentlyDone = isRecurring(task) && occurrenceDate
        ? task.completed_occurrences.includes(occurrenceDate)
        : task.status === 'completed';
      const updated = withOccurrenceDone(task, occurrenceDate, !currentlyDone);

      // Sync subitems for non-recurring tasks
      let updatedSubs: TaskSubitem[] = [];
      if (!isRecurring(task)) {
        updatedSubs = prev.subitems
          .filter((s) => s.task_id === task.id)
          .map((s) => ({ ...s, done: !currentlyDone }));
      }

      setSnapshot((curr) => ({
        ...curr,
        tasks: curr.tasks.map((t) => (t.id === task.id ? updated : t)),
        subitems: updatedSubs.length
          ? curr.subitems.map((s) => updatedSubs.find((u) => u.id === s.id) ?? s)
          : curr.subitems,
      }));

      try {
        await repo.upsert('tasks', [updated]);
        if (updatedSubs.length) await repo.upsert('task_subitems', updatedSubs);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao atualizar tarefa.');
      }
    },
    [repo, showToast, snapshot]
  );

  const reorderKanban = useCallback(
    async (updatedTasks: Task[]) => {
      if (!updatedTasks.length) return;
      const prev = snapshot;
      const byId = new Map(updatedTasks.map((t) => [t.id, t]));
      setSnapshot((curr) => ({
        ...curr,
        tasks: curr.tasks.map((t) => byId.get(t.id) ?? t),
      }));
      try {
        await repo.upsert('tasks', updatedTasks);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao mover card.');
      }
    },
    [repo, showToast, snapshot]
  );

  const toggleSubitem = useCallback(
    async (sub: TaskSubitem) => {
      const prev = snapshot;
      const nextSub = { ...sub, done: !sub.done };
      const siblings = prev.subitems
        .filter((s) => s.task_id === sub.task_id)
        .map((s) => (s.id === sub.id ? nextSub : s));

      const parent = prev.tasks.find((t) => t.id === sub.task_id);
      let nextParent: Task | null = null;
      if (parent && !isRecurring(parent)) {
        const allDone = siblings.length > 0 && siblings.every((s) => s.done);
        const someDone = siblings.some((s) => s.done);
        const nextStatus: TaskStatus = allDone ? 'completed' : someDone ? 'in-progress' : 'pending';
        if (nextStatus !== parent.status) {
          nextParent = {
            ...parent,
            status: nextStatus,
            completed_at: nextStatus === 'completed' ? new Date().toISOString() : null,
          };
        }
      }

      setSnapshot((curr) => ({
        ...curr,
        subitems: curr.subitems.map((s) => (s.id === sub.id ? nextSub : s)),
        tasks: nextParent
          ? curr.tasks.map((t) => (t.id === nextParent!.id ? nextParent! : t))
          : curr.tasks,
      }));

      try {
        await repo.upsert('task_subitems', [nextSub]);
        if (nextParent) await repo.upsert('tasks', [nextParent]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao atualizar subitem.');
      }
    },
    [repo, showToast, snapshot]
  );

  const updateSubitemText = useCallback(
    async (sub: TaskSubitem, text: string) => {
      const clean = text.trim();
      if (!clean || clean === sub.text) return;
      const prev = snapshot;
      const nextSub = { ...sub, text: clean };
      setSnapshot((curr) => ({
        ...curr,
        subitems: curr.subitems.map((s) => (s.id === sub.id ? nextSub : s)),
      }));
      try {
        await repo.upsert('task_subitems', [nextSub]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao editar subitem.');
      }
    },
    [repo, showToast, snapshot]
  );

  const addSubitem = useCallback(
    async (taskId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const prev = snapshot;
      const count = prev.subitems.filter((s) => s.task_id === taskId).length;
      const item: TaskSubitem = { id: newId(), task_id: taskId, text: clean, done: false, order_index: count };
      setSnapshot((curr) => ({ ...curr, subitems: [...curr.subitems, item] }));
      try {
        await repo.upsert('task_subitems', [item]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao adicionar subitem.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deleteSubitem = useCallback(
    async (subId: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        subitems: curr.subitems.filter((s) => s.id !== subId),
      }));
      try {
        await repo.remove('task_subitems', [subId]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover subitem.');
      }
    },
    [repo, showToast, snapshot]
  );

  const importTasksBatch = useCallback(
    async (
      items: Array<{ task: Task; checklist: string[] }>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!items.length) return { ok: true };
      const prev = snapshot;
      const newTasks = items.map((i) => ({
        ...i.task,
        title: i.task.title.slice(0, 1000),
      }));
      const newSubs: TaskSubitem[] = [];
      items.forEach(({ task, checklist }) => {
        checklist.forEach((text, idx) => {
          newSubs.push({
            id: newId(),
            task_id: task.id,
            text: text.slice(0, 1000),
            done: false,
            order_index: idx,
          });
        });
      });

      setSnapshot((curr) => ({
        ...curr,
        tasks: [...curr.tasks, ...newTasks],
        subitems: [...curr.subitems, ...newSubs],
      }));

      try {
        await repo.upsert('tasks', newTasks);
        if (newSubs.length) await repo.upsert('task_subitems', newSubs);
        showToast(`${newTasks.length} tarefas importadas com sucesso.`);
        return { ok: true };
      } catch (err) {
        setSnapshot(prev);
        const message = err instanceof Error ? err.message : 'Erro ao importar tarefas.';
        showToast(message);
        return { ok: false, error: message };
      }
    },
    [repo, showToast, snapshot]
  );

  // ==================== ANCHORS ====================
  const saveAnchor = useCallback(
    async (anchor: ScheduleAnchor) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        anchors: curr.anchors.some((a) => a.id === anchor.id)
          ? curr.anchors.map((a) => (a.id === anchor.id ? anchor : a))
          : [...curr.anchors, anchor],
      }));
      try {
        await repo.upsert('schedule_anchors', [anchor]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao salvar compromisso.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deleteAnchor = useCallback(
    async (id: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({ ...curr, anchors: curr.anchors.filter((a) => a.id !== id) }));
      try {
        await repo.remove('schedule_anchors', [id]);
        showToast('Compromisso removido.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover compromisso.');
      }
    },
    [repo, showToast, snapshot]
  );

  // ==================== SUBJECTS ====================
  const saveSubject = useCallback(
    async (subject: Subject) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        subjects: curr.subjects.some((s) => s.id === subject.id)
          ? curr.subjects.map((s) => (s.id === subject.id ? subject : s))
          : [...curr.subjects, subject],
      }));
      try {
        await repo.upsert('subjects', [subject]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao salvar disciplina.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        subjects: curr.subjects.filter((s) => s.id !== id),
        tasks: curr.tasks.map((t) => (t.subject_id === id ? { ...t, subject_id: null } : t)),
      }));
      try {
        await repo.remove('subjects', [id]);
        showToast('Disciplina removida.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover disciplina.');
      }
    },
    [repo, showToast, snapshot]
  );

  // ==================== VISION ====================
  const savePillar = useCallback(
    async (pillar: VisionPillar) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        pillars: curr.pillars.some((p) => p.id === pillar.id)
          ? curr.pillars.map((p) => (p.id === pillar.id ? pillar : p))
          : [...curr.pillars, pillar],
      }));
      try {
        await repo.upsert('vision_pillars', [pillar]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao salvar pilar.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deletePillar = useCallback(
    async (id: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        pillars: curr.pillars.filter((p) => p.id !== id),
        goals: curr.goals.filter((g) => g.pillar_id !== id),
      }));
      try {
        await repo.remove('vision_pillars', [id]);
        showToast('Pilar removido.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover pilar.');
      }
    },
    [repo, showToast, snapshot]
  );

  const saveGoal = useCallback(
    async (goal: VisionGoal) => {
      const prev = snapshot;
      setSnapshot((curr) => ({
        ...curr,
        goals: curr.goals.some((g) => g.id === goal.id)
          ? curr.goals.map((g) => (g.id === goal.id ? goal : g))
          : [...curr.goals, goal],
      }));
      try {
        await repo.upsert('vision_goals', [goal]);
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao salvar meta.');
      }
    },
    [repo, showToast, snapshot]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({ ...curr, goals: curr.goals.filter((g) => g.id !== id) }));
      try {
        await repo.remove('vision_goals', [id]);
        showToast('Meta removida.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover meta.');
      }
    },
    [repo, showToast, snapshot]
  );

  // ==================== VAULT ====================
  const saveVaultItem = useCallback(
    async (input: VaultInput) => {
      try {
        const [saved] = await repo.saveVault([input]);
        setSnapshot((curr) => ({
          ...curr,
          vault: (curr.vault.some((v) => v.id === saved.id)
            ? curr.vault.map((v) => (v.id === saved.id ? saved : v))
            : [...curr.vault, saved]
          ).sort((a, b) => a.client_name.localeCompare(b.client_name)),
        }));
        showToast('Credencial salva com criptografia AES-256-GCM.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar no cofre.');
      }
    },
    [repo, showToast]
  );

  const deleteVaultItem = useCallback(
    async (id: string) => {
      const prev = snapshot;
      setSnapshot((curr) => ({ ...curr, vault: curr.vault.filter((v) => v.id !== id) }));
      try {
        await repo.deleteVault(id);
        showToast('Credencial removida do cofre.');
      } catch (err) {
        setSnapshot(prev);
        showToast(err instanceof Error ? err.message : 'Erro ao remover do cofre.');
      }
    },
    [repo, showToast, snapshot]
  );

  const revealVaultSecret = useCallback(
    async (id: string) => {
      return repo.revealVault(id);
    },
    [repo]
  );

  // ==================== OPTIONAL STARTER TEMPLATE ====================
  const loadStarterTemplate = useCallback(async () => {
    try {
      const res = await fetch('/templates/workspace-template.json');
      if (!res.ok) throw new Error('Nao foi possivel carregar o template inicial.');
      const raw = (await res.json()) as WorkspaceTemplate;
      const resolved = resolveTemplate(raw, today, snapshot.tasks.length);

      await repo.upsert('subjects', resolved.subjects);
      await repo.upsert('schedule_anchors', resolved.anchors);
      await repo.upsert('tasks', resolved.tasks);
      await repo.upsert('task_subitems', resolved.subitems);
      await repo.upsert('vision_pillars', resolved.pillars);
      await repo.upsert('vision_goals', resolved.goals);
      const savedVault: VaultEntry[] = resolved.vault.length
        ? await repo.saveVault(resolved.vault)
        : [];

      setSnapshot((curr) => ({
        profile: curr.profile,
        tasks: [...curr.tasks, ...resolved.tasks],
        subitems: [...curr.subitems, ...resolved.subitems],
        anchors: [...curr.anchors, ...resolved.anchors],
        subjects: [...curr.subjects, ...resolved.subjects],
        pillars: [...curr.pillars, ...resolved.pillars],
        goals: [...curr.goals, ...resolved.goals],
        vault: [...curr.vault, ...savedVault].sort((a, b) =>
          a.client_name.localeCompare(b.client_name)
        ),
      }));
      showToast('Template inicial carregado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar template.');
    }
  }, [repo, showToast, snapshot.tasks.length, today]);

  // ==================== PROFILE & PREFERENCES ====================
  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const prev = snapshot.profile;
      const next: UserProfile = {
        ...prev,
        ...patch,
        username:
          patch.username !== undefined
            ? patch.username.trim().replace(/^@+/, '')
            : prev.username,
      };
      setSnapshot((curr) => ({ ...curr, profile: next }));
      try {
        await repo.saveProfile(patch);
        showToast('Preferencias salvas.');
      } catch (err) {
        setSnapshot((curr) => ({ ...curr, profile: prev }));
        showToast(err instanceof Error ? err.message : 'Erro ao salvar perfil.');
      }
    },
    [repo, showToast, snapshot.profile]
  );

  const recordFocusSession = useCallback(
    async (minutes: number) => {
      const add = Math.max(1, Math.round(minutes));
      const nextTotal = (snapshot.profile.total_focused_minutes ?? 0) + add;
      setSnapshot((curr) => ({
        ...curr,
        profile: { ...curr.profile, total_focused_minutes: nextTotal },
      }));
      try {
        await repo.saveProfile({ total_focused_minutes: nextTotal });
        showToast(`Sessao de ${add} min registrada no seu historico.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao registrar sessao.');
      }
    },
    [repo, showToast, snapshot.profile.total_focused_minutes]
  );

  const exportBackupJson = useCallback(() => {
    const payload = {
      exported_at: new Date().toISOString(),
      app: 'worK.space',
      data: snapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `work-space-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado.');
  }, [showToast, snapshot, today]);

  const clearLocalData = useCallback(async () => {
    await repo.clearAllLocal();
    showToast('Cache local limpo.');
  }, [repo, showToast]);

  const value: WorkspaceContextValue = {
    user,
    today,
    loading,
    snapshot,
    toast,
    showToast,
    copyText,
    saveTask,
    deleteTask,
    toggleTaskDone,
    reorderKanban,
    toggleSubitem,
    updateSubitemText,
    addSubitem,
    deleteSubitem,
    offDays,
    toggleOffDay,
    importTasksBatch,
    saveAnchor,
    deleteAnchor,
    saveSubject,
    deleteSubject,
    savePillar,
    deletePillar,
    saveGoal,
    deleteGoal,
    saveVaultItem,
    deleteVaultItem,
    revealVaultSecret,
    updateProfile,
    recordFocusSession,
    exportBackupJson,
    clearLocalData,
    loadStarterTemplate,
    isEmptyWorkspace,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace precisa estar dentro de WorkspaceProvider.');
  return ctx;
}
