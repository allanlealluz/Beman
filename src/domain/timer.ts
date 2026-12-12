import type { FocusSession, SessionMode, Settings } from './types';

export function plannedSecondsFor(mode: SessionMode, settings: Settings): number {
  if (mode === 'focus') return settings.focusMinutes * 60;
  if (mode === 'short_break') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

export function pausedMs(session: FocusSession, now = Date.now()): number {
  const base = session.pausedSeconds * 1000;
  if (!session.pausedAt) return base;
  return base + Math.max(0, now - new Date(session.pausedAt).getTime());
}

export function elapsedMs(session: FocusSession, now = Date.now()): number {
  return Math.max(
    0,
    now - new Date(session.startedAt).getTime() - pausedMs(session, now),
  );
}

export function remainingMs(session: FocusSession, now = Date.now()): number {
  return Math.max(0, session.plannedSeconds * 1000 - elapsedMs(session, now));
}

export function isExpired(session: FocusSession, now = Date.now()): boolean {
  return session.status === 'running' && remainingMs(session, now) <= 0;
}

export function actualSecondsFor(session: FocusSession, now = Date.now()): number {
  return Math.min(
    session.plannedSeconds,
    Math.max(0, Math.round(elapsedMs(session, now) / 1000)),
  );
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
