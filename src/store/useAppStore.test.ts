import { beforeEach, describe, expect, it } from 'vitest';
import { todayKey, weekdayOf } from '../domain/date';
import {
  INITIAL_DATA,
  type AppData,
  type DailyTask,
  type FocusSession,
} from '../domain/types';
import { useAppStore } from './useAppStore';

function resetStore(): void {
  useAppStore.setState({ data: structuredClone(INITIAL_DATA) as AppData });
}

function task(overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    id: 'task-1',
    date: todayKey(),
    title: 'Estudar',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 2,
    ...overrides,
  };
}

function runningSession(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: 'session-1',
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    pausedSeconds: 0,
    status: 'running',
    taskId: 'task-1',
    ...overrides,
  };
}

beforeEach(resetStore);

describe('useAppStore routine', () => {
  it('adds an active routine item and generates today tasks once', () => {
    const date = todayKey();
    useAppStore.getState().addRoutineItem({
      title: 'Ler 20 páginas',
      weekdays: [weekdayOf(date)],
      estimatedPomodoros: 2,
    });

    useAppStore.getState().ensureTasksForDate(date);
    useAppStore.getState().ensureTasksForDate(date);

    const data = useAppStore.getState().data;
    expect(data.routineItems).toHaveLength(1);
    expect(data.routineItems[0].active).toBe(true);
    expect(data.routineItems[0].weekdays).toEqual([weekdayOf(date)]);
    expect(data.dailyTasks).toHaveLength(1);
    expect(data.dailyTasks[0].title).toBe('Ler 20 páginas');
  });

  it('does not generate tasks for inactive items', () => {
    const date = todayKey();
    useAppStore.getState().addRoutineItem({
      title: 'Treinar',
      weekdays: [weekdayOf(date)],
      estimatedPomodoros: 1,
    });
    const id = useAppStore.getState().data.routineItems[0].id;
    useAppStore.getState().toggleRoutineActive(id);
    useAppStore.getState().ensureTasksForDate(date);

    expect(useAppStore.getState().data.dailyTasks).toHaveLength(0);
  });

  it('updates task status', () => {
    useAppStore.setState({ data: { ...useAppStore.getState().data, dailyTasks: [task()] } });

    useAppStore.getState().setTaskStatus('task-1', 'done');

    const updated = useAppStore.getState().data.dailyTasks[0];
    expect(updated.status).toBe('done');
    expect(updated.completedAt).toBeTruthy();
  });
});

describe('useAppStore sessions', () => {
  it('starts, pauses and resumes a session using timestamps', () => {
    useAppStore.getState().startSession('focus', 'task-1');
    let active = useAppStore.getState().data.sessions[0];

    expect(active.status).toBe('running');
    expect(active.plannedSeconds).toBe(25 * 60);

    useAppStore.getState().pauseSession();
    active = useAppStore.getState().data.sessions[0];
    expect(active.status).toBe('paused');
    expect(active.pausedAt).toBeTruthy();

    useAppStore.getState().resumeSession();
    active = useAppStore.getState().data.sessions[0];
    expect(active.status).toBe('running');
    expect(active.pausedAt).toBeUndefined();
  });

  it('ignores a second session while one is active', () => {
    useAppStore.getState().startSession('focus');
    useAppStore.getState().startSession('short_break');

    expect(useAppStore.getState().data.sessions).toHaveLength(1);
  });

  it('registers a completed focus session and increments the task pomodoro', () => {
    useAppStore.setState({
      data: { ...useAppStore.getState().data, dailyTasks: [task()] },
    });
    useAppStore.getState().startSession('focus', 'task-1');
    useAppStore.getState().finishActiveSession('completed');

    const data = useAppStore.getState().data;
    expect(data.sessions[0].status).toBe('completed');
    expect(data.sessions[0].actualSeconds).toBeGreaterThanOrEqual(0);
    expect(data.dailyTasks[0].pomodorosDone).toBe(1);
  });

  it('completes expired sessions in the background', () => {
    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        dailyTasks: [task()],
        sessions: [runningSession()],
      },
    });

    const finished = useAppStore
      .getState()
      .completeExpiredSessions(Date.now());

    expect(finished).toEqual(['session-1']);
    const data = useAppStore.getState().data;
    expect(data.sessions[0].status).toBe('completed');
    expect(data.sessions[0].actualSeconds).toBe(1500);
    expect(data.dailyTasks[0].pomodorosDone).toBe(1);
  });

  it('does not complete a session that still has time left', () => {
    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        sessions: [runningSession({ startedAt: new Date().toISOString() })],
      },
    });

    useAppStore.getState().completeExpiredSessions();

    expect(useAppStore.getState().data.sessions[0].status).toBe('running');
  });
});

describe('useAppStore data portability', () => {  it('exports and imports data', () => {
    useAppStore.getState().addRoutineItem({
      title: 'Escrever',
      weekdays: [1],
      estimatedPomodoros: 1,
    });

    const raw = useAppStore.getState().exportData();
    useAppStore.getState().resetData();
    expect(useAppStore.getState().data.routineItems).toHaveLength(0);

    useAppStore.getState().importData(raw);
    expect(useAppStore.getState().data.routineItems).toHaveLength(1);
    expect(useAppStore.getState().data.routineItems[0].title).toBe('Escrever');
  });

  it('rejects invalid imports', () => {
    expect(() => useAppStore.getState().importData('{')).toThrow(
      'JSON válido',
    );
    expect(() =>
      useAppStore.getState().importData(JSON.stringify({ hello: 'world' })),
    ).toThrow('Nenhum dado');
  });

  it('resets data but keeps the local profile name', () => {
    useAppStore.getState().updateProfileName('Maria');
    useAppStore.getState().resetData();

    expect(useAppStore.getState().data.profile.name).toBe('Maria');
    expect(useAppStore.getState().data.routineItems).toHaveLength(0);
  });
});

describe('useAppStore sync metadata', () => {
  it('stamps updatedAt on local changes', () => {
    expect(useAppStore.getState().data.updatedAt).toBe('');

    useAppStore.getState().updateProfileName('Ana');

    expect(
      Date.parse(useAppStore.getState().data.updatedAt),
    ).toBeGreaterThan(0);
  });

  it('replaces data preserving the remote timestamp', () => {
    const stamp = '2026-12-01T10:00:00.000Z';

    useAppStore.getState().replaceData({
      ...INITIAL_DATA,
      updatedAt: stamp,
      profile: { name: 'Nuvem' },
    });

    expect(useAppStore.getState().data.updatedAt).toBe(stamp);
    expect(useAppStore.getState().data.profile.name).toBe('Nuvem');
  });

  it('marks the local state as synced with the server timestamp', () => {
    const timestamp = Date.parse('2026-12-02T12:00:00.000Z');

    useAppStore.getState().markSynced(timestamp);

    expect(useAppStore.getState().data.updatedAt).toBe(
      '2026-12-02T12:00:00.000Z',
    );
  });

  it('stamps imports so they win over older remote data', () => {
    const raw = JSON.stringify({
      ...INITIAL_DATA,
      updatedAt: '2020-01-01T00:00:00.000Z',
    });

    useAppStore.getState().importData(raw);

    expect(
      Date.parse(useAppStore.getState().data.updatedAt),
    ).toBeGreaterThan(Date.parse('2020-01-01T00:00:00.000Z'));
  });
});
