import { describe, expect, it } from 'vitest';
import { buildTasksForDate, shouldRunOn, sortDailyTasks } from './tasks';
import type { DailyTask, RoutineItem } from './types';

// 2026-12-14 is a Monday (weekday 1).
const MONDAY = '2026-12-14';
const TUESDAY = '2026-12-15';

function item(overrides: Partial<RoutineItem> = {}): RoutineItem {
  return {
    id: 'routine-1',
    title: 'Ler 20 páginas',
    weekdays: [1, 3, 5],
    estimatedPomodoros: 1,
    active: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function task(overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    id: 'task-1',
    date: MONDAY,
    title: 'Tarefa',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 1,
    ...overrides,
  };
}

describe('shouldRunOn', () => {
  it('matches active items for the weekday', () => {
    expect(shouldRunOn(item(), MONDAY)).toBe(true);
    expect(shouldRunOn(item(), TUESDAY)).toBe(false);
  });

  it('ignores inactive items', () => {
    expect(shouldRunOn(item({ active: false }), MONDAY)).toBe(false);
  });
});

describe('buildTasksForDate', () => {
  it('creates tasks only for matching weekdays', () => {
    const created = buildTasksForDate(
      [item(), item({ id: 'routine-2', title: 'Treinar', weekdays: [2] })],
      [],
      MONDAY,
    );

    expect(created).toHaveLength(1);
    expect(created[0].title).toBe('Ler 20 páginas');
    expect(created[0].routineItemId).toBe('routine-1');
    expect(created[0].date).toBe(MONDAY);
    expect(created[0].status).toBe('pending');
    expect(created[0].pomodorosDone).toBe(0);
  });

  it('copies schedule hints from the routine item', () => {
    const created = buildTasksForDate(
      [item({ scheduledTime: '08:00', estimatedPomodoros: 3 })],
      [],
      MONDAY,
    );

    expect(created[0].scheduledTime).toBe('08:00');
    expect(created[0].estimatedPomodoros).toBe(3);
  });

  it('copies notes from the routine item', () => {
    const created = buildTasksForDate(
      [item({ notes: 'Checklist do dia' })],
      [],
      MONDAY,
    );

    expect(created[0].notes).toBe('Checklist do dia');
  });

  it('copies resource links without sharing the same array or objects', () => {
    const links = [
      { id: 'link-1', label: 'SQLBolt', url: 'https://sqlbolt.com/' },
    ];
    const created = buildTasksForDate([item({ links })], [], MONDAY);

    expect(created[0].links).toEqual(links);
    expect(created[0].links).not.toBe(links);
    expect(created[0].links?.[0]).not.toBe(links[0]);
  });

  it('does not duplicate tasks already created for the day', () => {
    const existing = task({ routineItemId: 'routine-1' });
    const created = buildTasksForDate([item()], [existing], MONDAY);

    expect(created).toHaveLength(0);
  });

  it('still creates for another date', () => {
    const existing = task({ date: TUESDAY, routineItemId: 'routine-1' });
    const created = buildTasksForDate([item()], [existing], MONDAY);

    expect(created).toHaveLength(1);
  });
});

describe('sortDailyTasks', () => {
  it('puts pending tasks first and orders by scheduled time', () => {
    const sorted = sortDailyTasks([
      task({ id: 'done', status: 'done', title: 'A' }),
      task({ id: 'late', scheduledTime: '20:00', title: 'B' }),
      task({ id: 'early', scheduledTime: '08:00', title: 'C' }),
      task({ id: 'skipped', status: 'skipped', title: 'D' }),
      task({ id: 'none', title: 'E' }),
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual([
      'early',
      'late',
      'none',
      'done',
      'skipped',
    ]);
  });

  it('uses the title as a tie breaker', () => {
    const sorted = sortDailyTasks([
      task({ id: 'b', title: 'B' }),
      task({ id: 'a', title: 'A' }),
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual(['a', 'b']);
  });
});
