import { addDays, getLastNDays, toDateKey, todayKey } from './date';
import type { DailyTask, FocusSession } from './types';

export interface DayStats {
  date: string;
  focusSeconds: number;
  focusSessions: number;
  completedTasks: number;
  totalTasks: number;
  goalPomodoros: number;
}

export function sessionDateKey(session: FocusSession): string {
  return toDateKey(new Date(session.startedAt));
}

export function getDayStats(
  dateKey: string,
  sessions: FocusSession[],
  tasks: DailyTask[],
  goalPomodoros: number,
): DayStats {
  const focusSessions = sessions.filter(
    (session) =>
      session.mode === 'focus' &&
      session.status === 'completed' &&
      sessionDateKey(session) === dateKey,
  );

  const dayTasks = tasks.filter((task) => task.date === dateKey);

  return {
    date: dateKey,
    focusSeconds: focusSessions.reduce(
      (total, session) => total + (session.actualSeconds ?? 0),
      0,
    ),
    focusSessions: focusSessions.length,
    completedTasks: dayTasks.filter((task) => task.status === 'done').length,
    totalTasks: dayTasks.length,
    goalPomodoros,
  };
}

export function getLastNDaysStats(
  count: number,
  sessions: FocusSession[],
  tasks: DailyTask[],
  goalPomodoros: number,
  endKey = todayKey(),
): DayStats[] {
  return getLastNDays(count, endKey).map((date) =>
    getDayStats(date, sessions, tasks, goalPomodoros),
  );
}

export function getStreak(sessions: FocusSession[], endKey = todayKey()): number {
  const daysWithFocus = new Set(
    sessions
      .filter((session) => session.mode === 'focus' && session.status === 'completed')
      .map(sessionDateKey),
  );

  let cursor = endKey;
  if (!daysWithFocus.has(cursor)) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (daysWithFocus.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

export function totalFocusSeconds(sessions: FocusSession[]): number {
  return sessions
    .filter((session) => session.mode === 'focus' && session.status === 'completed')
    .reduce((total, session) => total + (session.actualSeconds ?? 0), 0);
}
