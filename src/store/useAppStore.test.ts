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
  useAppStore.setState({
    data: structuredClone(INITIAL_DATA) as AppData,
    lastFinished: null,
  });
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

  it('keeps a visible notice of the last finished session', () => {
    useAppStore.getState().startSession('focus');
    const result = useAppStore.getState().finishActiveSession('completed');

    expect(result).not.toBeNull();
    expect(useAppStore.getState().lastFinished).toEqual({
      sessionId: result?.sessionId,
      startedMode: undefined,
    });

    useAppStore.getState().dismissLastFinished();
    expect(useAppStore.getState().lastFinished).toBeNull();
  });

  it('clears the notice when a new session starts', () => {
    useAppStore.getState().startSession('focus');
    useAppStore.getState().finishActiveSession('completed');
    expect(useAppStore.getState().lastFinished).not.toBeNull();

    useAppStore.getState().startSession('short_break');
    expect(useAppStore.getState().lastFinished).toBeNull();
  });

  it('auto-starts a short break after a completed focus when enabled', () => {
    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        dailyTasks: [task()],
        settings: {
          ...useAppStore.getState().data.settings,
          autoStartBreaks: true,
        },
      },
    });

    useAppStore.getState().startSession('focus', 'task-1');
    const result = useAppStore.getState().finishActiveSession('completed');

    expect(result?.startedMode).toBe('short_break');
    const data = useAppStore.getState().data;
    expect(data.sessions).toHaveLength(2);
    expect(data.sessions[1].mode).toBe('short_break');
    expect(data.sessions[1].status).toBe('running');
    expect(data.sessions[1].taskId).toBe('task-1');
    expect(useAppStore.getState().lastFinished?.startedMode).toBe('short_break');
  });

  it('uses a long break on the configured interval', () => {
    const now = new Date().toISOString();
    const previous: FocusSession = {
      id: 'done-1',
      mode: 'focus',
      plannedSeconds: 1500,
      startedAt: now,
      endedAt: now,
      pausedSeconds: 0,
      actualSeconds: 1500,
      status: 'completed',
    };

    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        settings: {
          ...useAppStore.getState().data.settings,
          autoStartBreaks: true,
          longBreakEvery: 2,
        },
        sessions: [previous],
      },
    });

    useAppStore.getState().startSession('focus');
    const result = useAppStore.getState().finishActiveSession('completed');

    expect(result?.startedMode).toBe('long_break');
  });

  it('auto-starts a break when an expiry is caught right away', () => {
    const now = Date.now();
    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        settings: {
          ...useAppStore.getState().data.settings,
          autoStartBreaks: true,
        },
        sessions: [
          runningSession({
            plannedSeconds: 60,
            startedAt: new Date(now - 61_000).toISOString(),
          }),
        ],
      },
    });

    const finished = useAppStore.getState().completeExpiredSessions(now);

    expect(finished).toEqual(['session-1']);
    const data = useAppStore.getState().data;
    expect(data.sessions).toHaveLength(2);
    expect(data.sessions[1].mode).toBe('short_break');
    expect(useAppStore.getState().lastFinished?.startedMode).toBe('short_break');
  });

  it('does not auto-start a break for a session that expired long ago', () => {
    useAppStore.setState({
      data: {
        ...useAppStore.getState().data,
        settings: {
          ...useAppStore.getState().data.settings,
          autoStartBreaks: true,
        },
        sessions: [runningSession()],
      },
    });

    useAppStore.getState().completeExpiredSessions(Date.now());

    const data = useAppStore.getState().data;
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0].status).toBe('completed');
    expect(useAppStore.getState().lastFinished).toBeNull();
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

describe('useAppStore routine links', () => {
  it('stores normalized links on routine items and copies them to generated tasks', () => {
    const date = todayKey();
    useAppStore.getState().addRoutineItem({
      title: 'Estudar SQL',
      weekdays: [weekdayOf(date)],
      estimatedPomodoros: 2,
      links: [
        { id: 'l1', label: 'SQLBolt', url: 'sqlbolt.com' },
        { id: 'bad', label: 'Ruim', url: 'javascript:alert(1)' },
      ],
    });

    const item = useAppStore.getState().data.routineItems[0];
    expect(item.links).toEqual([
      { id: 'l1', label: 'SQLBolt', url: 'https://sqlbolt.com/' },
    ]);

    useAppStore.getState().ensureTasksForDate(date);
    const task = useAppStore.getState().data.dailyTasks[0];
    expect(task.links).toEqual(item.links);
    expect(task.links).not.toBe(item.links);
    expect(task.links?.[0]).not.toBe(item.links?.[0]);
  });

  it('updates and clears links on routine items', () => {
    useAppStore.getState().addRoutineItem({
      title: 'Ler',
      weekdays: [1],
      estimatedPomodoros: 1,
    });
    const id = useAppStore.getState().data.routineItems[0].id;

    useAppStore.getState().updateRoutineItem(id, {
      links: [
        { id: 'l1', label: 'Livro', url: 'https://exemplo.com/livro.pdf' },
      ],
    });
    expect(useAppStore.getState().data.routineItems[0].links).toEqual([
      { id: 'l1', label: 'Livro', url: 'https://exemplo.com/livro.pdf' },
    ]);

    useAppStore.getState().updateRoutineItem(id, { links: [] });
    expect(useAppStore.getState().data.routineItems[0].links).toBeUndefined();
  });
});

describe('useAppStore dated tasks', () => {
  it('adds a dated task without routineItemId and normalizes links', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: '  Revisar SQL JOIN  ',
      scheduledTime: ' 08:00 ',
      estimatedPomodoros: 3,
      links: [{ id: 'l1', label: 'SQLBolt', url: 'https://sqlbolt.com' }],
    });

    expect(created.id).toBeTruthy();
    expect(created.routineItemId).toBeUndefined();

    const data = useAppStore.getState().data;
    expect(data.dailyTasks).toHaveLength(1);
    expect(data.dailyTasks[0]).toMatchObject({
      id: created.id,
      date: '2026-12-14',
      title: 'Revisar SQL JOIN',
      scheduledTime: '08:00',
      status: 'pending',
      pomodorosDone: 0,
      estimatedPomodoros: 3,
    });
    expect(data.dailyTasks[0].links).toEqual([
      { id: 'l1', label: 'SQLBolt', url: 'https://sqlbolt.com/' },
    ]);
    expect(Date.parse(data.updatedAt)).toBeGreaterThan(0);
  });

  it('rejects invalid dates and empty titles', () => {
    expect(() =>
      useAppStore.getState().addDatedTask({
        date: '2026-02-31',
        title: 'X',
        estimatedPomodoros: 1,
      }),
    ).toThrow('data válida');
    expect(() =>
      useAppStore.getState().addDatedTask({
        date: '2026-12-14',
        title: '   ',
        estimatedPomodoros: 1,
      }),
    ).toThrow('nome');
    expect(useAppStore.getState().data.dailyTasks).toHaveLength(0);
  });

  it('updates fields, status, pomodoros and links of a dated task', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'Original',
      estimatedPomodoros: 2,
      links: [{ id: 'old', label: 'Antigo', url: 'https://old.example.com' }],
    });

    useAppStore.getState().updateDatedTask(created.id, {
      date: '2026-12-16',
      title: 'Atualizada',
      scheduledTime: '',
      estimatedPomodoros: 4,
      pomodorosDone: 2,
      status: 'done',
      links: [{ id: 'new', label: 'Novo', url: 'novo.example.com' }],
    });

    const updated = useAppStore.getState().data.dailyTasks[0];
    expect(updated).toMatchObject({
      date: '2026-12-16',
      title: 'Atualizada',
      scheduledTime: undefined,
      estimatedPomodoros: 4,
      pomodorosDone: 2,
      status: 'done',
    });
    expect(updated.completedAt).toBeTruthy();
    expect(updated.links).toEqual([
      { id: 'new', label: 'Novo', url: 'https://novo.example.com/' },
    ]);

    useAppStore
      .getState()
      .updateDatedTask(created.id, { status: 'pending', links: [] });
    const reopened = useAppStore.getState().data.dailyTasks[0];
    expect(reopened.status).toBe('pending');
    expect(reopened.completedAt).toBeUndefined();
    expect(reopened.links).toBeUndefined();
  });

  it('ignores invalid updates and removes a dated task', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'Excluir',
      estimatedPomodoros: 1,
    });

    useAppStore.getState().updateDatedTask(created.id, { date: '14/12/2026' });
    useAppStore.getState().updateDatedTask(created.id, { title: '  ' });
    expect(useAppStore.getState().data.dailyTasks[0].title).toBe('Excluir');

    useAppStore.getState().removeDatedTask(created.id);
    expect(useAppStore.getState().data.dailyTasks).toHaveLength(0);
  });

  it('stores a cleaned checklist on dated tasks', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'S2D2 · Monsai',
      notes: '  Contexto do dia  ',
      estimatedPomodoros: 3,
      checklist: [
        { id: 'c1', text: '  Ler Assertions  ', done: false },
        { id: 'c2', text: '   ', done: false },
        { id: 'c3', text: 'SQL HAVING', done: true },
      ],
    });

    expect(created.notes).toBe('Contexto do dia');
    expect(created.checklist).toEqual([
      { id: 'c1', text: 'Ler Assertions', done: false },
      { id: 'c3', text: 'SQL HAVING', done: true },
    ]);

    const allBlank = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'Sem checklist',
      estimatedPomodoros: 1,
      checklist: [{ id: 'x', text: '  ', done: false }],
    });
    expect(allBlank.checklist).toBeUndefined();
  });

  it('updates the checklist only when provided', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'Com checklist',
      estimatedPomodoros: 1,
      checklist: [{ id: 'c1', text: 'Item', done: false }],
    });

    useAppStore.getState().updateDatedTask(created.id, { title: 'Só título' });
    expect(useAppStore.getState().data.dailyTasks[0].checklist).toEqual([
      { id: 'c1', text: 'Item', done: false },
    ]);

    useAppStore.getState().updateDatedTask(created.id, {
      checklist: [{ id: 'c1', text: 'Item editado', done: true }],
    });
    expect(useAppStore.getState().data.dailyTasks[0].checklist).toEqual([
      { id: 'c1', text: 'Item editado', done: true },
    ]);
  });

  it('toggles a single checklist item without touching the rest', () => {
    const created = useAppStore.getState().addDatedTask({
      date: '2026-12-14',
      title: 'Toggle',
      estimatedPomodoros: 1,
      checklist: [
        { id: 'c1', text: 'Um', done: false },
        { id: 'c2', text: 'Dois', done: false },
      ],
    });

    useAppStore.getState().toggleTaskChecklistItem(created.id, 'c2');

    const task = useAppStore.getState().data.dailyTasks[0];
    expect(task.checklist).toEqual([
      { id: 'c1', text: 'Um', done: false },
      { id: 'c2', text: 'Dois', done: true },
    ]);
    expect(task.status).toBe('pending');
  });

  it('keeps notes and checklist through an export/import round trip', () => {
    useAppStore.getState().addDatedTask({
      date: '2026-12-22',
      title: 'Monsai S2D2',
      notes: 'Mini-checklist',
      estimatedPomodoros: 3,
      checklist: [{ id: 'c1', text: 'Rodar teste', done: true }],
    });

    const raw = useAppStore.getState().exportData();
    useAppStore.getState().resetData();
    useAppStore.getState().importData(raw);

    const task = useAppStore.getState().data.dailyTasks[0];
    expect(task.notes).toBe('Mini-checklist');
    expect(task.checklist).toEqual([
      { id: 'c1', text: 'Rodar teste', done: true },
    ]);
  });

  it('does not wipe or duplicate dated tasks when the routine generates daily tasks', () => {
    const date = todayKey();
    useAppStore.getState().addDatedTask({
      date,
      title: 'Tarefa com data',
      estimatedPomodoros: 2,
    });
    useAppStore.getState().addRoutineItem({
      title: 'Item de rotina',
      weekdays: [weekdayOf(date)],
      estimatedPomodoros: 1,
    });

    useAppStore.getState().ensureTasksForDate(date);
    useAppStore.getState().ensureTasksForDate(date);

    const tasks = useAppStore.getState().data.dailyTasks;
    expect(tasks).toHaveLength(2);
    expect(
      tasks.find((task) => task.title === 'Tarefa com data')?.routineItemId,
    ).toBeUndefined();
    expect(
      tasks.find((task) => task.title === 'Item de rotina')?.routineItemId,
    ).toBeTruthy();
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

  it('records tombstones when a dated task is deleted', () => {
    const created = useAppStore.getState().addDatedTask({
      date: todayKey(),
      title: 'Correr 5 km',
      estimatedPomodoros: 1,
    });

    const before = useAppStore.getState().data;
    expect(before.dailyTasks[0].updatedAt).toBeTruthy();

    useAppStore.getState().removeDatedTask(created.id);

    const after = useAppStore.getState().data;
    expect(after.dailyTasks).toHaveLength(0);
    expect(after.tombstones.dailyTasks).toEqual([
      { id: created.id, deletedAt: after.updatedAt },
    ]);
  });

  it('records per-field timestamps when settings change', () => {
    useAppStore.getState().updateSettings({ focusMinutes: 50 });

    const data = useAppStore.getState().data;
    expect(data.settingsUpdatedAt?.focusMinutes).toBe(data.updatedAt);
    expect(data.settingsUpdatedAt?.dailyGoalPomodoros).toBeUndefined();
  });

  it('resets data leaving tombstones for everything removed', () => {
    useAppStore.getState().addDatedTask({
      date: todayKey(),
      title: 'Treinar',
      estimatedPomodoros: 1,
    });
    useAppStore.getState().resetData();

    const data = useAppStore.getState().data;
    expect(data.dailyTasks).toHaveLength(0);
    expect(data.tombstones.dailyTasks).toHaveLength(1);
    expect(data.tombstones.dailyTasks[0].deletedAt).toBe(data.updatedAt);
  });
});

describe('useAppStore merge import (modo somar)', () => {
  const studyRoutine = {
    id: 'import-mat-1',
    title: 'Estudos · Matemática',
    notes: 'Abra docs/plano-matematica-portugues.md',
    weekdays: [1, 3],
    scheduledTime: '20:00',
    estimatedPomodoros: 2,
    active: true,
    createdAt: '2026-12-25T12:00:00.000Z',
    links: [
      {
        id: 'khan-mat',
        label: 'Khan Academy · Matemática',
        url: 'https://pt.khanacademy.org/math',
      },
    ],
  };

  beforeEach(() => {
    resetStore();
  });

  it('adiciona só itens novos e não mexe em nada do estado atual', () => {
    useAppStore.getState().updateProfileName('Allan');
    useAppStore.getState().addRoutineItem({
      title: 'Ler 20 páginas',
      weekdays: [0],
      estimatedPomodoros: 1,
    });
    useAppStore.getState().addDatedTask({
      date: todayKey(),
      title: 'Tarefa de hoje',
      estimatedPomodoros: 1,
    });

    const before = useAppStore.getState().data;
    const raw = JSON.stringify({
      schemaVersion: 1,
      routineItems: [
        studyRoutine,
        {
          id: 'import-mat-2',
          title: 'Ler 20 páginas',
          weekdays: [2],
          estimatedPomodoros: 1,
          active: true,
          createdAt: '2026-12-25T12:00:00.000Z',
        },
      ],
      // Dados "perigosos" que NÃO devem entrar no modo somar:
      sessions: [
        {
          id: 's-foreign',
          mode: 'focus',
          plannedSeconds: 1500,
          startedAt: '2026-12-24T18:00:00.000Z',
          pausedSeconds: 0,
          status: 'completed',
        },
      ],
      profile: { name: 'Outra pessoa' },
      settings: { focusMinutes: 99 },
    });

    const result = useAppStore.getState().importData(raw, { mode: 'merge' });

    const data = useAppStore.getState().data;
    expect(result.mode).toBe('merge');
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);
    expect(data.routineItems).toHaveLength(2);
    expect(data.routineItems.some((item) => item.id === 'import-mat-1')).toBe(
      true,
    );
    // Perfil, settings, tarefas e sessões ficam exatamente como estavam.
    expect(data.profile.name).toBe('Allan');
    expect(data.settings.focusMinutes).toBe(before.settings.focusMinutes);
    expect(
      data.dailyTasks.some((task) => task.title === 'Tarefa de hoje'),
    ).toBe(true);
    expect(data.sessions).toEqual(before.sessions);
    // Nenhum tombstone: nada foi marcado como apagado.
    expect(data.tombstones.routineItems).toHaveLength(0);
    expect(data.tombstones.dailyTasks).toHaveLength(0);
    expect(data.tombstones.sessions).toHaveLength(0);
  });

  it('é idempotente: importar o mesmo arquivo duas vezes não duplica', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      routineItems: [studyRoutine],
    });

    useAppStore.getState().importData(raw, { mode: 'merge' });
    const result = useAppStore.getState().importData(raw, { mode: 'merge' });

    const data = useAppStore.getState().data;
    expect(result.added).toBe(0);
    expect(result.skipped).toBe(1);
    expect(data.routineItems).toHaveLength(1);
  });

  it('ignora itens sem id ou sem título em vez de quebrar o estado', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      routineItems: [
        studyRoutine,
        { id: '', title: 'Sem id', weekdays: [1], estimatedPomodoros: 1 },
        {
          id: 'sem-titulo',
          title: '',
          weekdays: [1],
          estimatedPomodoros: 1,
        },
      ],
    });

    const result = useAppStore.getState().importData(raw, { mode: 'merge' });

    expect(result.added).toBe(1);
    expect(result.skipped).toBe(2);
    expect(useAppStore.getState().data.routineItems).toHaveLength(1);
  });

  it('mantém o modo substituir como antes (tombstone no que falta)', () => {
    useAppStore.getState().addRoutineItem({
      title: 'Rotina atual',
      weekdays: [0],
      estimatedPomodoros: 1,
    });

    const raw = JSON.stringify({
      schemaVersion: 1,
      routineItems: [studyRoutine],
    });

    const result = useAppStore.getState().importData(raw);

    const data = useAppStore.getState().data;
    expect(result.mode).toBe('replace');
    expect(data.routineItems).toHaveLength(1);
    expect(data.routineItems[0].id).toBe('import-mat-1');
    expect(data.tombstones.routineItems).toHaveLength(1);
  });
});
