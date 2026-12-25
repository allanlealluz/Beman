import { describe, expect, it } from 'vitest';
import {
  addTombstones,
  mergeAppData,
  sameSyncContent,
  syncSignature,
} from './merge';
import {
  DEFAULT_SETTINGS,
  INITIAL_DATA,
  type AppData,
  type DailyTask,
  type FocusSession,
} from './types';

function data(updatedAt: string, overrides: Partial<AppData> = {}): AppData {
  return { ...INITIAL_DATA, updatedAt, ...overrides };
}

function session(id: string, updatedAt: string): FocusSession {
  return {
    id,
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: updatedAt,
    endedAt: updatedAt,
    pausedSeconds: 0,
    actualSeconds: 1500,
    status: 'completed',
    updatedAt,
  };
}

function task(id: string, updatedAt: string): DailyTask {
  return {
    id,
    date: '2026-12-25',
    title: `Tarefa ${id}`,
    status: 'done',
    pomodorosDone: 1,
    estimatedPomodoros: 1,
    updatedAt,
  };
}

describe('mergeAppData', () => {
  it('keeps work done on different devices', () => {
    const pc = data('2026-12-25T10:00:00.000Z', {
      sessions: [session('s-pc', '2026-12-25T10:00:00.000Z')],
      dailyTasks: [task('t-pc', '2026-12-25T10:00:00.000Z')],
    });
    const phone = data('2026-12-25T11:00:00.000Z', {
      sessions: [session('s-phone', '2026-12-25T11:00:00.000Z')],
      dailyTasks: [task('t-phone', '2026-12-25T11:00:00.000Z')],
    });

    const merged = mergeAppData(pc, phone);

    expect(merged.sessions.map((item) => item.id)).toEqual([
      's-pc',
      's-phone',
    ]);
    expect(merged.dailyTasks.map((item) => item.id)).toEqual([
      't-pc',
      't-phone',
    ]);
  });

  it('uses the newest edit when the same entity changed on both sides', () => {
    const older = task('t1', '2026-12-25T10:00:00.000Z');
    const newer = {
      ...task('t1', '2026-12-25T11:00:00.000Z'),
      title: 'Título novo',
      status: 'pending' as const,
    };

    const merged = mergeAppData(
      data('2026-12-25T10:00:00.000Z', { dailyTasks: [older] }),
      data('2026-12-25T11:00:00.000Z', { dailyTasks: [newer] }),
    );

    expect(merged.dailyTasks).toHaveLength(1);
    expect(merged.dailyTasks[0].title).toBe('Título novo');
    expect(merged.dailyTasks[0].status).toBe('pending');
  });

  it('merges settings per field without losing simultaneous changes', () => {
    const pc = data('2026-12-25T10:00:00.000Z', {
      settings: { ...DEFAULT_SETTINGS, focusMinutes: 50 },
      settingsUpdatedAt: {
        focusMinutes: '2026-12-25T10:00:00.000Z',
      },
    });
    const phone = data('2026-12-25T11:00:00.000Z', {
      settings: { ...DEFAULT_SETTINGS, dailyGoalPomodoros: 8 },
      settingsUpdatedAt: {
        dailyGoalPomodoros: '2026-12-25T11:00:00.000Z',
      },
    });

    const merged = mergeAppData(pc, phone);

    expect(merged.settings.focusMinutes).toBe(50);
    expect(merged.settings.dailyGoalPomodoros).toBe(8);
  });

  it('keeps the newest profile field', () => {
    const older = data('2026-12-25T10:00:00.000Z', {
      profile: { name: 'Antigo' },
      profileUpdatedAt: { name: '2026-12-25T10:00:00.000Z' },
    });
    const newer = data('2026-12-25T11:00:00.000Z', {
      profile: { name: 'Novo' },
      profileUpdatedAt: { name: '2026-12-25T11:00:00.000Z' },
    });

    expect(mergeAppData(older, newer).profile.name).toBe('Novo');
    expect(mergeAppData(newer, older).profile.name).toBe('Novo');
  });

  it('propagates deletions through tombstones and drops stale copies', () => {
    const deletedAt = '2026-12-25T12:00:00.000Z';
    const pc = data(deletedAt, {
      tombstones: addTombstones(
        INITIAL_DATA.tombstones,
        'dailyTasks',
        ['t1'],
        deletedAt,
      ),
    });
    const phone = data('2026-12-25T10:00:00.000Z', {
      dailyTasks: [task('t1', '2026-12-25T10:00:00.000Z')],
    });

    const merged = mergeAppData(pc, phone);
    expect(merged.dailyTasks).toHaveLength(0);
    expect(merged.tombstones.dailyTasks).toEqual([
      { id: 't1', deletedAt },
    ]);
  });

  it('resurrects an entity edited after its deletion', () => {
    const deletedAt = '2026-12-25T10:00:00.000Z';
    const pc = data(deletedAt, {
      tombstones: addTombstones(
        INITIAL_DATA.tombstones,
        'dailyTasks',
        ['t1'],
        deletedAt,
      ),
    });
    const phone = data('2026-12-25T12:00:00.000Z', {
      dailyTasks: [task('t1', '2026-12-25T12:00:00.000Z')],
    });

    const merged = mergeAppData(pc, phone);
    expect(merged.dailyTasks.map((item) => item.id)).toEqual(['t1']);
  });

  it('is commutative and idempotent', () => {
    const pc = data('2026-12-25T10:00:00.000Z', {
      sessions: [session('s1', '2026-12-25T10:00:00.000Z')],
      settings: { ...DEFAULT_SETTINGS, focusMinutes: 50 },
      settingsUpdatedAt: { focusMinutes: '2026-12-25T10:00:00.000Z' },
    });
    const phone = data('2026-12-25T11:00:00.000Z', {
      dailyTasks: [task('t1', '2026-12-25T11:00:00.000Z')],
    });

    const a = mergeAppData(pc, phone);
    const b = mergeAppData(phone, pc);
    const again = mergeAppData(a, phone);

    expect(syncSignature(a)).toBe(syncSignature(b));
    expect(syncSignature(a)).toBe(syncSignature(again));
  });

  it('handles legacy data without tombstones or field timestamps', () => {
    const legacy = {
      ...data('2026-12-25T10:00:00.000Z', {
        dailyTasks: [task('t1', '2026-12-25T10:00:00.000Z')],
      }),
    } as Partial<AppData>;
    delete legacy.tombstones;
    delete legacy.settingsUpdatedAt;
    delete legacy.profileUpdatedAt;

    const merged = mergeAppData(legacy as AppData, data('2026-12-25T09:00:00.000Z'));

    expect(merged.dailyTasks).toHaveLength(1);
    expect(merged.tombstones).toEqual(INITIAL_DATA.tombstones);
  });
});

describe('sameSyncContent', () => {
  it('ignores the root updatedAt used only as a local stamp', () => {
    const first = data('2026-12-25T10:00:00.000Z', {
      sessions: [session('s1', '2026-12-25T10:00:00.000Z')],
    });
    const second = data('2026-12-25T12:00:00.000Z', {
      sessions: [session('s1', '2026-12-25T10:00:00.000Z')],
    });

    expect(sameSyncContent(first, second)).toBe(true);
  });
});
