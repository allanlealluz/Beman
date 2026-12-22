import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isDateKey, todayKey } from '../domain/date';
import { sanitizeLinks } from '../domain/links';
import { sessionDateKey } from '../domain/stats';
import { buildTasksForDate } from '../domain/tasks';
import { isExpired, plannedSecondsFor } from '../domain/timer';
import {
  INITIAL_DATA,
  type AppData,
  type ChecklistItem,
  type DailyTask,
  type FocusSession,
  type ResourceLink,
  type RoutineItem,
  type SessionMode,
  type Settings,
  type TaskStatus,
} from '../domain/types';
import { createId } from '../lib/id';

export interface RoutineInput {
  title: string;
  notes?: string;
  weekdays: number[];
  scheduledTime?: string;
  estimatedPomodoros: number;
  links?: ResourceLink[];
}

/** Tarefa avulsa/cronograma com data própria (sem item de rotina). */
export interface DatedTaskInput {
  date: string;
  title: string;
  notes?: string;
  checklist?: ChecklistItem[];
  scheduledTime?: string;
  estimatedPomodoros: number;
  pomodorosDone?: number;
  status?: TaskStatus;
  links?: ResourceLink[];
}

export interface FinishedSessionNotice {
  sessionId: string;
  /** Sessão iniciada automaticamente depois desta conclusão, se houver. */
  startedMode?: SessionMode;
}

export interface FinishSessionResult {
  sessionId: string;
  startedMode?: SessionMode;
}

interface AppStore {
  data: AppData;
  /** Última sessão concluída, usada para o resumo visível na tela de Foco. */
  lastFinished: FinishedSessionNotice | null;
  dismissLastFinished: () => void;
  ensureTasksForDate: (dateKey: string) => void;
  addRoutineItem: (input: RoutineInput) => void;
  updateRoutineItem: (id: string, patch: Partial<RoutineInput>) => void;
  removeRoutineItem: (id: string) => void;
  toggleRoutineActive: (id: string) => void;
  addDatedTask: (input: DatedTaskInput) => DailyTask;
  updateDatedTask: (id: string, patch: Partial<DatedTaskInput>) => void;
  removeDatedTask: (id: string) => void;
  setTaskStatus: (taskId: string, status: TaskStatus) => void;
  toggleTaskChecklistItem: (taskId: string, itemId: string) => void;
  startSession: (mode: SessionMode, taskId?: string) => void;
  pauseSession: () => void;
  resumeSession: () => void;
  finishActiveSession: (
    status: 'completed' | 'abandoned',
  ) => FinishSessionResult | null;
  completeExpiredSessions: (now?: number) => string[];
  updateSettings: (patch: Partial<Settings>) => void;
  updateProfileName: (name: string) => void;
  seedExample: () => void;
  exportData: () => string;
  importData: (raw: string) => void;
  resetData: () => void;
  /** Aplica dados vindos da nuvem preservando o carimbo de tempo remoto. */
  replaceData: (raw: unknown) => void;
  /** Marca o estado local como sincronizado com o horário do servidor. */
  markSynced: (timestamp: number) => void;
}

export function getActiveSession(sessions: FocusSession[]): FocusSession | null {
  return (
    sessions.find(
      (session) => session.status === 'running' || session.status === 'paused',
    ) ?? null
  );
}

function finishSession(
  session: FocusSession,
  status: 'completed' | 'abandoned',
  endedAt: Date,
): FocusSession {
  const endedMs = endedAt.getTime();
  const pausedMs =
    session.pausedSeconds * 1000 +
    (session.pausedAt
      ? Math.max(0, endedMs - new Date(session.pausedAt).getTime())
      : 0);
  const elapsedSeconds = Math.max(
    0,
    Math.round(
      (endedMs - new Date(session.startedAt).getTime() - pausedMs) / 1000,
    ),
  );

  return {
    ...session,
    status,
    endedAt: endedAt.toISOString(),
    pausedAt: undefined,
    pausedSeconds: Math.round(pausedMs / 1000),
    actualSeconds: Math.min(session.plannedSeconds, elapsedSeconds),
  };
}

function expiredEndDate(session: FocusSession): Date {
  const started = new Date(session.startedAt).getTime();
  const paused = session.pausedSeconds * 1000;
  return new Date(started + session.plannedSeconds * 1000 + paused);
}

function incrementTaskPomodoro(tasks: DailyTask[], taskId?: string): DailyTask[] {
  if (!taskId) return tasks;
  return tasks.map((task) =>
    task.id === taskId
      ? { ...task, pomodorosDone: task.pomodorosDone + 1 }
      : task,
  );
}

function createSession(
  mode: SessionMode,
  settings: Settings,
  taskId?: string,
): FocusSession {
  return {
    id: createId(),
    taskId,
    mode,
    plannedSeconds: plannedSecondsFor(mode, settings),
    startedAt: new Date().toISOString(),
    pausedSeconds: 0,
    status: 'running',
  };
}

function completedFocusToday(sessions: FocusSession[]): number {
  const today = todayKey();
  return sessions.filter(
    (session) =>
      session.mode === 'focus' &&
      session.status === 'completed' &&
      sessionDateKey(session) === today,
  ).length;
}

function nextBreakMode(
  sessions: FocusSession[],
  settings: Settings,
): SessionMode {
  const completed = completedFocusToday(sessions);
  return settings.longBreakEvery > 0 &&
    completed % settings.longBreakEvery === 0
    ? 'long_break'
    : 'short_break';
}

/** Carimba a alteração para que a sincronização saiba qual lado é mais novo. */
function touch(data: AppData): AppData {
  return { ...data, updatedAt: new Date().toISOString() };
}

function cleanLinks(links?: ResourceLink[]): ResourceLink[] | undefined {
  const sanitized = sanitizeLinks(links ?? []);
  return sanitized.length ? sanitized : undefined;
}

function cleanChecklist(items?: ChecklistItem[]): ChecklistItem[] | undefined {
  const cleaned = (items ?? [])
    .map((item) => ({
      id: item.id || createId(),
      text: item.text.trim(),
      done: Boolean(item.done),
    }))
    .filter((item) => item.text.length > 0);
  return cleaned.length ? cleaned : undefined;
}

function clampPomodoros(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(99, Math.max(1, Math.round(value)));
}

function clampDone(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(99, Math.max(0, Math.round(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeAppData(
  raw: unknown,
  options: { keepTimestamp?: boolean } = {},
): AppData {
  if (!isRecord(raw)) {
    throw new Error('O arquivo não contém um objeto de dados válido.');
  }

  const candidate = isRecord(raw.data) ? raw.data : raw;

  const hasKnownShape = [
    'routineItems',
    'dailyTasks',
    'sessions',
    'settings',
    'profile',
    'schemaVersion',
  ].some((key) => key in candidate);

  if (!hasKnownShape) {
    throw new Error('Nenhum dado reconhecível no arquivo.');
  }

  const routineItems = Array.isArray(candidate.routineItems)
    ? (candidate.routineItems as RoutineItem[])
    : [];
  const dailyTasks = Array.isArray(candidate.dailyTasks)
    ? (candidate.dailyTasks as DailyTask[])
    : [];
  const sessions = Array.isArray(candidate.sessions)
    ? (candidate.sessions as FocusSession[])
    : [];

  const updatedAt =
    options.keepTimestamp &&
    typeof candidate.updatedAt === 'string' &&
    candidate.updatedAt
      ? candidate.updatedAt
      : new Date().toISOString();

  return {
    ...INITIAL_DATA,
    ...(isRecord(candidate.settings)
      ? { settings: { ...INITIAL_DATA.settings, ...candidate.settings } }
      : {}),
    ...(isRecord(candidate.profile)
      ? { profile: { ...INITIAL_DATA.profile, ...candidate.profile } }
      : {}),
    schemaVersion: 1,
    updatedAt,
    routineItems,
    dailyTasks,
    sessions,
  };
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      data: INITIAL_DATA,
      lastFinished: null,

      dismissLastFinished: () => set({ lastFinished: null }),

      ensureTasksForDate: (dateKey) => {
        const { data } = get();
        const created = buildTasksForDate(
          data.routineItems,
          data.dailyTasks,
          dateKey,
        );
        if (!created.length) return;

        set((state) => ({
          data: touch({
            ...state.data,
            dailyTasks: [...state.data.dailyTasks, ...created],
          }),
        }));
      },

      addRoutineItem: (input) => {
        const item: RoutineItem = {
          id: createId(),
          title: input.title.trim(),
          notes: input.notes?.trim() || undefined,
          weekdays: [...new Set(input.weekdays)].sort((a, b) => a - b),
          scheduledTime: input.scheduledTime || undefined,
          estimatedPomodoros: Math.max(1, input.estimatedPomodoros),
          active: true,
          createdAt: new Date().toISOString(),
          links: cleanLinks(input.links),
        };

        set((state) => ({
          data: touch({
            ...state.data,
            routineItems: [...state.data.routineItems, item],
          }),
        }));
      },

      updateRoutineItem: (id, patch) => {
        set((state) => ({
          data: touch({
            ...state.data,
            routineItems: state.data.routineItems.map((item) =>
              item.id === id
                ? {
                    ...item,
                    ...patch,
                    title:
                      patch.title !== undefined ? patch.title.trim() : item.title,
                    notes:
                      patch.notes !== undefined
                        ? patch.notes.trim() || undefined
                        : item.notes,
                    scheduledTime:
                      patch.scheduledTime !== undefined
                        ? patch.scheduledTime || undefined
                        : item.scheduledTime,
                    weekdays: patch.weekdays
                      ? [...new Set(patch.weekdays)].sort((a, b) => a - b)
                      : item.weekdays,
                    estimatedPomodoros:
                      patch.estimatedPomodoros !== undefined
                        ? Math.max(1, patch.estimatedPomodoros)
                        : item.estimatedPomodoros,
                    links:
                      patch.links !== undefined
                        ? cleanLinks(patch.links)
                        : item.links,
                  }
                : item,
            ),
          }),
        }));
      },

      removeRoutineItem: (id) => {
        const today = todayKey();
        set((state) => ({
          data: touch({
            ...state.data,
            routineItems: state.data.routineItems.filter(
              (item) => item.id !== id,
            ),
            dailyTasks: state.data.dailyTasks.filter(
              (task) =>
                !(
                  task.routineItemId === id &&
                  task.status === 'pending' &&
                  task.date >= today
                ),
            ),
          }),
        }));
      },

      toggleRoutineActive: (id) => {
        set((state) => ({
          data: touch({
            ...state.data,
            routineItems: state.data.routineItems.map((item) =>
              item.id === id ? { ...item, active: !item.active } : item,
            ),
          }),
        }));
      },

      addDatedTask: (input) => {
        const title = input.title.trim();
        if (!title) throw new Error('Dê um nome para a tarefa.');
        if (!isDateKey(input.date)) throw new Error('Escolha uma data válida.');

        const status = input.status ?? 'pending';
        const task: DailyTask = {
          id: createId(),
          date: input.date,
          title,
          notes: input.notes?.trim() || undefined,
          checklist: cleanChecklist(input.checklist),
          status,
          completedAt: status === 'done' ? new Date().toISOString() : undefined,
          pomodorosDone: clampDone(input.pomodorosDone ?? 0),
          estimatedPomodoros: clampPomodoros(input.estimatedPomodoros),
          scheduledTime: input.scheduledTime?.trim() || undefined,
          links: cleanLinks(input.links),
        };

        set((state) => ({
          data: touch({
            ...state.data,
            dailyTasks: [...state.data.dailyTasks, task],
          }),
        }));

        return task;
      },

      updateDatedTask: (id, patch) => {
        if (patch.title !== undefined && !patch.title.trim()) return;
        if (patch.date !== undefined && !isDateKey(patch.date)) return;

        set((state) => {
          const target = state.data.dailyTasks.find((task) => task.id === id);
          if (!target) return state;

          const status = patch.status ?? target.status;
          const updated: DailyTask = {
            ...target,
            date: patch.date ?? target.date,
            title:
              patch.title !== undefined ? patch.title.trim() : target.title,
            notes:
              patch.notes !== undefined
                ? patch.notes.trim() || undefined
                : target.notes,
            checklist:
              patch.checklist !== undefined
                ? cleanChecklist(patch.checklist)
                : target.checklist,
            scheduledTime:
              patch.scheduledTime !== undefined
                ? patch.scheduledTime.trim() || undefined
                : target.scheduledTime,
            pomodorosDone:
              patch.pomodorosDone !== undefined
                ? clampDone(patch.pomodorosDone)
                : target.pomodorosDone,
            estimatedPomodoros:
              patch.estimatedPomodoros !== undefined
                ? clampPomodoros(patch.estimatedPomodoros)
                : target.estimatedPomodoros,
            status,
            completedAt:
              status === 'done'
                ? (target.completedAt ?? new Date().toISOString())
                : undefined,
            links:
              patch.links !== undefined
                ? cleanLinks(patch.links)
                : target.links,
          };

          return {
            data: touch({
              ...state.data,
              dailyTasks: state.data.dailyTasks.map((task) =>
                task.id === id ? updated : task,
              ),
            }),
          };
        });
      },

      removeDatedTask: (id) => {
        set((state) => ({
          data: touch({
            ...state.data,
            dailyTasks: state.data.dailyTasks.filter((task) => task.id !== id),
          }),
        }));
      },

      setTaskStatus: (taskId, status) => {
        set((state) => ({
          data: touch({
            ...state.data,
            dailyTasks: state.data.dailyTasks.map((task) =>
              task.id === taskId
                ? {
                    ...task,
                    status,
                    completedAt:
                      status === 'done' ? new Date().toISOString() : undefined,
                  }
                : task,
            ),
          }),
        }));
      },

      toggleTaskChecklistItem: (taskId, itemId) => {
        set((state) => ({
          data: touch({
            ...state.data,
            dailyTasks: state.data.dailyTasks.map((task) =>
              task.id === taskId && task.checklist?.length
                ? {
                    ...task,
                    checklist: task.checklist.map((item) =>
                      item.id === itemId ? { ...item, done: !item.done } : item,
                    ),
                  }
                : task,
            ),
          }),
        }));
      },

      startSession: (mode, taskId) => {
        const { data } = get();
        if (getActiveSession(data.sessions)) return;

        const session = createSession(mode, data.settings, taskId);

        set((state) => ({
          data: touch({
            ...state.data,
            sessions: [...state.data.sessions, session],
          }),
          lastFinished: null,
        }));
      },

      pauseSession: () => {
        const now = new Date().toISOString();
        set((state) => ({
          data: touch({
            ...state.data,
            sessions: state.data.sessions.map((session) =>
              session.status === 'running'
                ? { ...session, status: 'paused', pausedAt: now }
                : session,
            ),
          }),
        }));
      },

      resumeSession: () => {
        const now = Date.now();
        set((state) => ({
          data: touch({
            ...state.data,
            sessions: state.data.sessions.map((session) =>
              session.status === 'paused'
                ? {
                    ...session,
                    status: 'running',
                    pausedSeconds:
                      session.pausedSeconds +
                      Math.max(
                        0,
                        Math.round(
                          (now - new Date(session.pausedAt ?? now).getTime()) /
                            1000,
                        ),
                      ),
                    pausedAt: undefined,
                  }
                : session,
            ),
          }),
        }));
      },

      finishActiveSession: (status) => {
        const { data } = get();
        const active = getActiveSession(data.sessions);
        if (!active) return null;

        const finished = finishSession(active, status, new Date());
        let sessions = data.sessions.map((session) =>
          session.id === active.id ? finished : session,
        );
        let dailyTasks = data.dailyTasks;

        if (status === 'completed' && active.mode === 'focus') {
          dailyTasks = incrementTaskPomodoro(dailyTasks, active.taskId);
        }

        let startedMode: SessionMode | undefined;

        if (status === 'completed') {
          if (active.mode === 'focus' && data.settings.autoStartBreaks) {
            startedMode = nextBreakMode(sessions, data.settings);
          } else if (
            active.mode !== 'focus' &&
            data.settings.autoStartFocus
          ) {
            startedMode = 'focus';
          }
        }

        if (startedMode) {
          sessions = [
            ...sessions,
            createSession(startedMode, data.settings, active.taskId),
          ];
        }

        set((state) => ({
          data: touch({ ...state.data, sessions, dailyTasks }),
          lastFinished: { sessionId: active.id, startedMode },
        }));

        return { sessionId: active.id, startedMode };
      },

      completeExpiredSessions: (now = Date.now()) => {
        const { data } = get();
        const expired = data.sessions.filter(
          (session) =>
            session.status === 'running' && isExpired(session, now),
        );
        if (!expired.length) return [];

        const expiredIds = new Set(expired.map((session) => session.id));
        let dailyTasks = data.dailyTasks;

        let sessions = data.sessions.map((session) => {
          if (!expiredIds.has(session.id)) return session;
          const finished = finishSession(
            session,
            'completed',
            expiredEndDate(session),
          );
          if (session.mode === 'focus') {
            dailyTasks = incrementTaskPomodoro(dailyTasks, session.taskId);
          }
          return finished;
        });

        const latest = expired.reduce((mostRecent, session) =>
          expiredEndDate(session).getTime() >
          expiredEndDate(mostRecent).getTime()
            ? session
            : mostRecent,
        );
        const justFinished =
          now - expiredEndDate(latest).getTime() < 60_000;

        let startedMode: SessionMode | undefined;

        if (justFinished) {
          if (latest.mode === 'focus' && data.settings.autoStartBreaks) {
            startedMode = nextBreakMode(sessions, data.settings);
          } else if (
            latest.mode !== 'focus' &&
            data.settings.autoStartFocus
          ) {
            startedMode = 'focus';
          }
        }

        if (startedMode) {
          sessions = [
            ...sessions,
            createSession(startedMode, data.settings, latest.taskId),
          ];
        }

        set((state) => ({
          data: touch({ ...state.data, sessions, dailyTasks }),
          ...(justFinished
            ? {
                lastFinished: {
                  sessionId: latest.id,
                  startedMode,
                },
              }
            : {}),
        }));

        return expired.map((session) => session.id);
      },

      updateSettings: (patch) => {
        set((state) => ({
          data: touch({
            ...state.data,
            settings: { ...state.data.settings, ...patch },
          }),
        }));
      },

      updateProfileName: (name) => {
        set((state) => ({
          data: touch({
            ...state.data,
            profile: { ...state.data.profile, name: name.trim() },
          }),
        }));
      },

      seedExample: () => {
        const createdAt = new Date().toISOString();
        const items: RoutineItem[] = [
          {
            id: createId(),
            title: 'Ler 20 páginas',
            notes: 'Um livro de filosofia ou ficção.',
            weekdays: [1, 2, 3, 4, 5],
            scheduledTime: '08:00',
            estimatedPomodoros: 1,
            active: true,
            createdAt,
          },
          {
            id: createId(),
            title: 'Estudar inglês',
            weekdays: [1, 3, 5],
            scheduledTime: '19:00',
            estimatedPomodoros: 2,
            active: true,
            createdAt,
          },
          {
            id: createId(),
            title: 'Treinar',
            weekdays: [2, 4, 6],
            scheduledTime: '07:00',
            estimatedPomodoros: 1,
            active: true,
            createdAt,
          },
        ];

        set((state) => ({
          data: touch({
            ...state.data,
            routineItems: [...state.data.routineItems, ...items],
          }),
        }));

        get().ensureTasksForDate(todayKey());
      },

      exportData: () => JSON.stringify(get().data, null, 2),

      importData: (raw) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          throw new Error('O arquivo não é um JSON válido.');
        }

        const data = normalizeAppData(parsed);
        set({ data, lastFinished: null });
      },

      resetData: () => {
        const { profile } = get().data;
        set({
          data: touch({ ...INITIAL_DATA, profile }),
          lastFinished: null,
        });
      },

      replaceData: (raw) => {
        set({
          data: normalizeAppData(raw, { keepTimestamp: true }),
          lastFinished: null,
        });
      },

      markSynced: (timestamp) => {
        set((state) => {
          const updatedAt = new Date(timestamp).toISOString();
          if (state.data.updatedAt === updatedAt) return state;
          return { data: { ...state.data, updatedAt } };
        });
      },
    }),
    {
      name: 'beman.app.v1',
      version: 1,
      partialize: (state) => ({ data: state.data }),
      merge: (persisted, current) => {
        const stored = (persisted as { data?: Partial<AppData> } | undefined)?.data;

        return {
          ...current,
          data: {
            ...INITIAL_DATA,
            ...stored,
            profile: { ...INITIAL_DATA.profile, ...stored?.profile },
            settings: { ...INITIAL_DATA.settings, ...stored?.settings },
            routineItems: stored?.routineItems ?? [],
            dailyTasks: stored?.dailyTasks ?? [],
            sessions: stored?.sessions ?? [],
          },
        };
      },
    },
  ),
);
