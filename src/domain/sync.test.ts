import { describe, expect, it } from 'vitest';
import { decideSync, localUpdatedAt, type RemoteState } from './sync';
import {
  INITIAL_DATA,
  type AppData,
  type DailyTask,
  type FocusSession,
} from './types';

function data(updatedAt: string, overrides: Partial<AppData> = {}): AppData {
  return { ...INITIAL_DATA, updatedAt, ...overrides };
}

function remote(dataValue: AppData, updatedAt?: string): RemoteState {
  return {
    data: dataValue,
    updatedAt: updatedAt ?? dataValue.updatedAt,
    revision: 1,
  };
}

function doneSession(id: string): FocusSession {
  return {
    id,
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: '2026-12-12T10:00:00.000Z',
    endedAt: '2026-12-12T10:25:00.000Z',
    pausedSeconds: 0,
    actualSeconds: 1500,
    status: 'completed',
  };
}

function doneTask(id: string): DailyTask {
  return {
    id,
    date: '2026-12-12',
    title: 'Estudar',
    status: 'done',
    pomodorosDone: 1,
    estimatedPomodoros: 1,
  };
}

describe('decideSync', () => {
  it('pushes when there is no remote state', () => {
    expect(decideSync(data('2026-12-12T10:00:00.000Z'), null)).toBe('push');
  });

  it('pulls when the remote state is newer', () => {
    const remoteState = remote(data('2026-12-12T11:00:00.000Z'));

    expect(decideSync(data('2026-12-12T10:00:00.000Z'), remoteState)).toBe(
      'pull',
    );
  });

  it('pushes when the local state is newer', () => {
    const remoteState = remote(data('2026-12-12T09:00:00.000Z'));

    expect(decideSync(data('2026-12-12T10:00:00.000Z'), remoteState)).toBe(
      'push',
    );
  });

  it('does nothing when timestamps match', () => {
    const stamp = '2026-12-12T10:00:00.000Z';
    const remoteState = remote(data(stamp), stamp);

    expect(decideSync(data(stamp), remoteState)).toBe('noop');
  });

  it('treats an empty local timestamp as older than any remote', () => {
    const remoteState = remote(data('2026-12-12T10:00:00.000Z'));

    expect(decideSync(data(''), remoteState)).toBe('pull');
    expect(localUpdatedAt(data(''))).toBe(0);
  });

  it('falls back to the data timestamp when the row timestamp is invalid', () => {
    const remoteState = remote(
      data('2026-12-12T12:00:00.000Z'),
      'não é uma data',
    );

    expect(
      decideSync(data('2026-12-12T10:00:00.000Z'), remoteState),
    ).toBe('pull');
  });

  it('pulls when the remote has more progress even if local timestamp is newer', () => {
    const remoteState = remote(
      data('2026-12-12T09:00:00.000Z', {
        sessions: [doneSession('s1'), doneSession('s2')],
        dailyTasks: [doneTask('t1')],
      }),
    );

    // Ex.: aparelho antigo abriu o app, gerou tarefas do dia e carimbou agora.
    const local = data('2026-12-12T12:00:00.000Z', {
      sessions: [doneSession('s1')],
      dailyTasks: [doneTask('t1')],
    });

    expect(decideSync(local, remoteState)).toBe('pull');
  });

  it('pushes when local timestamp is newer and progress is not smaller', () => {
    const remoteState = remote(
      data('2026-12-12T09:00:00.000Z', {
        sessions: [doneSession('s1')],
      }),
    );
    const local = data('2026-12-12T12:00:00.000Z', {
      sessions: [doneSession('s1'), doneSession('s2')],
    });

    expect(decideSync(local, remoteState)).toBe('push');
  });

  it('still follows timestamps when each side has different progress', () => {
    const remoteState = remote(
      data('2026-12-12T09:00:00.000Z', {
        dailyTasks: [doneTask('t1')],
      }),
    );
    const local = data('2026-12-12T12:00:00.000Z', {
      sessions: [doneSession('s1')],
    });

    expect(decideSync(local, remoteState)).toBe('push');
  });
});
