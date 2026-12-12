import { describe, expect, it } from 'vitest';
import { decideSync, localUpdatedAt } from './sync';
import { INITIAL_DATA, type AppData } from './types';

function data(updatedAt: string): AppData {
  return { ...INITIAL_DATA, updatedAt };
}

describe('decideSync', () => {
  it('pushes when there is no remote state', () => {
    expect(decideSync(data('2026-12-12T10:00:00.000Z'), null)).toBe('push');
  });

  it('pulls when the remote state is newer', () => {
    const remote = {
      data: data('2026-12-12T11:00:00.000Z'),
      updatedAt: '2026-12-12T11:00:00.000Z',
    };

    expect(decideSync(data('2026-12-12T10:00:00.000Z'), remote)).toBe('pull');
  });

  it('pushes when the local state is newer', () => {
    const remote = {
      data: data('2026-12-12T09:00:00.000Z'),
      updatedAt: '2026-12-12T09:00:00.000Z',
    };

    expect(decideSync(data('2026-12-12T10:00:00.000Z'), remote)).toBe('push');
  });

  it('does nothing when timestamps match', () => {
    const stamp = '2026-12-12T10:00:00.000Z';
    const remote = { data: data(stamp), updatedAt: stamp };

    expect(decideSync(data(stamp), remote)).toBe('noop');
  });

  it('treats an empty local timestamp as older than any remote', () => {
    const remote = {
      data: data('2026-12-12T10:00:00.000Z'),
      updatedAt: '2026-12-12T10:00:00.000Z',
    };

    expect(decideSync(data(''), remote)).toBe('pull');
    expect(localUpdatedAt(data(''))).toBe(0);
  });

  it('falls back to the data timestamp when the row timestamp is invalid', () => {
    const remote = {
      data: data('2026-12-12T12:00:00.000Z'),
      updatedAt: 'não é uma data',
    };

    expect(decideSync(data('2026-12-12T10:00:00.000Z'), remote)).toBe('pull');
  });
});
