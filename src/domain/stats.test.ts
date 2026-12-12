import { describe, expect, it } from 'vitest';
import {
  getDayStats,
  getLastNDaysStats,
  getStreak,
  sessionDateKey,
  totalFocusSeconds,
} from './stats';
import type { DailyTask, FocusSession } from './types';

function isoAt(day: number, hour = 9): string {
  return new Date(2026, 11, day, hour, 0, 0).toISOString();
}

function focus(day: number, overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: `focus-${day}-${overrides.id ?? '1'}`,
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: isoAt(day),
    endedAt: isoAt(day, 10),
    pausedSeconds: 0,
    actualSeconds: 1500,
    status: 'completed',
    ...overrides,
  };
}

function task(day: number, overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    id: `task-${day}-${overrides.id ?? '1'}`,
    date: `2026-12-${String(day).padStart(2, '0')}`,
    title: 'Tarefa',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 1,
    ...overrides,
  };
}

describe('sessionDateKey', () => {
  it('uses the local date of the session start', () => {
    expect(sessionDateKey(focus(12))).toBe('2026-12-12');
  });
});

describe('getDayStats', () => {
  it('counts only completed focus sessions on the day', () => {
    const sessions = [
      focus(12),
      focus(12, { id: '2', actualSeconds: 900 }),
      focus(11),
      focus(12, { id: '3', status: 'abandoned' }),
      focus(12, { id: '4', mode: 'short_break', actualSeconds: 300 }),
    ];
    const tasks = [
      task(12),
      task(12, { id: '2', status: 'done' }),
      task(12, { id: '3', status: 'skipped' }),
      task(11, { status: 'done' }),
    ];

    expect(getDayStats('2026-12-12', sessions, tasks, 4)).toEqual({
      date: '2026-12-12',
      focusSeconds: 2400,
      focusSessions: 2,
      completedTasks: 1,
      totalTasks: 3,
      goalPomodoros: 4,
    });
  });

  it('returns empty stats for a day without data', () => {
    expect(getDayStats('2026-12-10', [], [], 4)).toMatchObject({
      focusSeconds: 0,
      focusSessions: 0,
      completedTasks: 0,
      totalTasks: 0,
    });
  });
});

describe('getLastNDaysStats', () => {
  it('returns the requested window ending on the given day', () => {
    const stats = getLastNDaysStats(3, [focus(12)], [task(12)], 4, '2026-12-12');

    expect(stats.map((day) => day.date)).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(stats[2].focusSessions).toBe(1);
  });
});

describe('getStreak', () => {
  it('counts consecutive days ending today', () => {
    const sessions = [focus(12), focus(11), focus(10), focus(8)];

    expect(getStreak(sessions, '2026-12-12')).toBe(3);
  });

  it('accepts a streak that ended yesterday', () => {
    const sessions = [focus(11), focus(10)];

    expect(getStreak(sessions, '2026-12-12')).toBe(2);
  });

  it('returns zero without completed focus sessions', () => {
    expect(
      getStreak(
        [focus(12, { status: 'abandoned' }), focus(12, { mode: 'short_break' })],
        '2026-12-12',
      ),
    ).toBe(0);
  });
});

describe('totalFocusSeconds', () => {
  it('sums completed focus sessions only', () => {
    const sessions = [
      focus(12),
      focus(12, { id: '2', actualSeconds: 600 }),
      focus(12, { id: '3', status: 'abandoned', actualSeconds: 500 }),
      focus(12, { id: '4', mode: 'long_break', actualSeconds: 900 }),
    ];

    expect(totalFocusSeconds(sessions)).toBe(2100);
  });
});
