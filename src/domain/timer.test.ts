import { describe, expect, it } from 'vitest';
import {
  actualSecondsFor,
  elapsedMs,
  formatClock,
  isExpired,
  pausedMs,
  plannedSecondsFor,
  remainingMs,
} from './timer';
import { DEFAULT_SETTINGS, type FocusSession } from './types';

const START = new Date(2026, 11, 12, 9, 0, 0).getTime();

function session(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: 'session-1',
    mode: 'focus',
    plannedSeconds: 25 * 60,
    startedAt: new Date(START).toISOString(),
    pausedSeconds: 0,
    status: 'running',
    ...overrides,
  };
}

describe('plannedSecondsFor', () => {
  it('uses the matching setting for each mode', () => {
    expect(plannedSecondsFor('focus', DEFAULT_SETTINGS)).toBe(1500);
    expect(plannedSecondsFor('short_break', DEFAULT_SETTINGS)).toBe(300);
    expect(plannedSecondsFor('long_break', DEFAULT_SETTINGS)).toBe(900);
  });
});

describe('timer math', () => {
  it('computes elapsed and remaining from timestamps', () => {
    const active = session();
    const now = START + 10 * 60 * 1000;

    expect(elapsedMs(active, now)).toBe(10 * 60 * 1000);
    expect(remainingMs(active, now)).toBe(15 * 60 * 1000);
    expect(isExpired(active, now)).toBe(false);
  });

  it('freezes while paused', () => {
    const pausedAt = new Date(START + 5 * 60 * 1000).toISOString();
    const active = session({ status: 'paused', pausedAt });
    const now = START + 30 * 60 * 1000;

    expect(pausedMs(active, now)).toBe(25 * 60 * 1000);
    expect(elapsedMs(active, now)).toBe(5 * 60 * 1000);
    expect(remainingMs(active, now)).toBe(20 * 60 * 1000);
  });

  it('accounts for accumulated pause time', () => {
    const active = session({ pausedSeconds: 120 });
    const now = START + 10 * 60 * 1000;

    expect(elapsedMs(active, now)).toBe(8 * 60 * 1000);
  });

  it('expires when the planned time is over and never goes negative', () => {
    const active = session();
    const now = START + 40 * 60 * 1000;

    expect(isExpired(active, now)).toBe(true);
    expect(remainingMs(active, now)).toBe(0);
    expect(actualSecondsFor(active, now)).toBe(1500);
  });

  it('does not count paused sessions as expired', () => {
    const pausedAt = new Date(START + 20 * 60 * 1000).toISOString();
    const active = session({ status: 'paused', pausedAt });

    expect(isExpired(active, START + 3 * 60 * 60 * 1000)).toBe(false);
  });
});

describe('formatClock', () => {
  it('formats milliseconds as mm:ss', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(25 * 60 * 1000)).toBe('25:00');
  });

  it('rounds up partial seconds', () => {
    expect(formatClock(1)).toBe('00:01');
    expect(formatClock(60_001)).toBe('01:01');
  });
});
