import { describe, expect, it } from 'vitest';
import { measureProgress, remoteHasMoreProgress } from './progress';
import { INITIAL_DATA, type AppData, type DailyTask, type FocusSession } from './types';

function session(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: 'session-1',
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: '2026-12-12T10:00:00.000Z',
    pausedSeconds: 0,
    status: 'completed',
    ...overrides,
  };
}

function task(overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    id: 'task-1',
    date: '2026-12-12',
    title: 'Estudar',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 2,
    ...overrides,
  };
}

function data(overrides: Partial<AppData> = {}): AppData {
  return { ...INITIAL_DATA, ...overrides };
}

describe('measureProgress', () => {
  it('counts completed work and ignores pending or abandoned items', () => {
    const progress = measureProgress(
      data({
        sessions: [
          session(),
          session({ id: 's2', mode: 'short_break' }),
          session({ id: 's3', status: 'abandoned' }),
          session({ id: 's4', status: 'running' }),
        ],
        dailyTasks: [
          task({
            status: 'done',
            pomodorosDone: 3,
            checklist: [
              { id: 'c1', text: 'A', done: true },
              { id: 'c2', text: 'B', done: false },
            ],
          }),
          task({ id: 't2', pomodorosDone: 2 }),
        ],
      }),
    );

    expect(progress).toEqual({
      completedSessions: 2,
      completedFocusSessions: 1,
      completedTasks: 1,
      pomodorosDone: 5,
      checklistDone: 1,
    });
  });
});

describe('remoteHasMoreProgress', () => {
  it('detects a stale local state with fewer completed sessions', () => {
    const local = data({ sessions: [] });
    const remote = data({ sessions: [session()] });

    expect(remoteHasMoreProgress(local, remote)).toBe(true);
    expect(remoteHasMoreProgress(remote, local)).toBe(false);
  });

  it('detects more completed tasks, pomodoros and checklist items in remote', () => {
    const local = data({ dailyTasks: [task()] });
    const remote = data({
      dailyTasks: [
        task({
          status: 'done',
          pomodorosDone: 1,
          checklist: [{ id: 'c1', text: 'A', done: true }],
        }),
      ],
    });

    expect(remoteHasMoreProgress(local, remote)).toBe(true);
  });

  it('does not block when progress is equal', () => {
    const local = data({ sessions: [session()] });
    const remote = data({ sessions: [session({ id: 'other' })] });

    expect(remoteHasMoreProgress(local, remote)).toBe(false);
    expect(remoteHasMoreProgress(remote, local)).toBe(false);
  });

  it('does not block divergent progress (each side has different work done)', () => {
    const local = data({
      sessions: [session(), session({ id: 's2' })],
      dailyTasks: [],
    });
    const remote = data({
      sessions: [],
      dailyTasks: [task({ status: 'done' })],
    });

    expect(remoteHasMoreProgress(local, remote)).toBe(false);
    expect(remoteHasMoreProgress(remote, local)).toBe(false);
  });
});
