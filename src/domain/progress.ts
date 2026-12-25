import type { DailyTask, FocusSession } from './types';

/**
 * Métricas de trabalho efetivamente concluído.
 *
 * São usadas para impedir que um aparelho desatualizado sobrescreva na nuvem
 * um progresso maior só porque o carimbo local ficou mais novo (por exemplo,
 * ao gerar tarefas do dia ou por diferença de relógio).
 */
export interface SyncProgress {
  completedSessions: number;
  completedFocusSessions: number;
  completedTasks: number;
  pomodorosDone: number;
  checklistDone: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

function normalizeSessions(raw: unknown): FocusSession[] {
  return Array.isArray(raw)
    ? (raw.filter(isRecord) as unknown as FocusSession[])
    : [];
}

function normalizeTasks(raw: unknown): DailyTask[] {
  return Array.isArray(raw) ? (raw.filter(isRecord) as unknown as DailyTask[]) : [];
}

export function measureProgress(data: unknown): SyncProgress {
  const source = isRecord(data) ? data : {};
  const sessions = normalizeSessions(source.sessions);
  const tasks = normalizeTasks(source.dailyTasks);

  return {
    completedSessions: sessions.filter((session) => session.status === 'completed')
      .length,
    completedFocusSessions: sessions.filter(
      (session) =>
        session.mode === 'focus' && session.status === 'completed',
    ).length,
    completedTasks: tasks.filter((task) => task.status === 'done').length,
    pomodorosDone: tasks.reduce(
      (total, task) => total + toCount(task.pomodorosDone),
      0,
    ),
    checklistDone: tasks.reduce(
      (total, task) =>
        total +
        (Array.isArray(task.checklist)
          ? task.checklist.filter((item) => item?.done === true).length
          : 0),
      0,
    ),
  };
}

/**
 * `true` quando `remote` tem pelo menos todo o progresso de `local` e algo a
 * mais. Assim um aparelho atrasado nunca vence um aparelho que já avançou.
 */
export function remoteHasMoreProgress(
  local: unknown,
  remote: unknown,
): boolean {
  const localProgress = measureProgress(local);
  const remoteProgress = measureProgress(remote);

  const keys: Array<keyof SyncProgress> = [
    'completedSessions',
    'completedFocusSessions',
    'completedTasks',
    'pomodorosDone',
    'checklistDone',
  ];

  let remoteIsGreater = false;
  for (const key of keys) {
    if (remoteProgress[key] < localProgress[key]) return false;
    if (remoteProgress[key] > localProgress[key]) remoteIsGreater = true;
  }

  return remoteIsGreater;
}
