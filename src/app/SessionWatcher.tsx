import { useEffect } from 'react';
import { formatMode } from '../lib/format';
import { playChime } from '../lib/sound';
import { formatClock, isExpired, remainingMs } from '../domain/timer';
import { sessionDateKey } from '../domain/stats';
import { todayKey } from '../domain/date';
import { useToast } from '../components/Toast';
import { useNow } from '../hooks/useNow';
import { getActiveSession, useAppStore } from '../store/useAppStore';

type WakeLockSentinelLike = { release: () => Promise<void> };

function canNotify(): boolean {
  return (
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
}

function notify(title: string, body: string): void {
  if (!canNotify()) return;
  try {
    new Notification(title, { body, icon: './favicon.svg' });
  } catch {
    // Some browsers only allow notifications through a service worker.
  }
}

function expiredAt(session: { startedAt: string; plannedSeconds: number; pausedSeconds: number }): number {
  return (
    new Date(session.startedAt).getTime() +
    session.plannedSeconds * 1000 +
    session.pausedSeconds * 1000
  );
}

export function SessionWatcher() {
  const sessions = useAppStore((state) => state.data.sessions);
  const settings = useAppStore((state) => state.data.settings);
  const completeExpiredSessions = useAppStore(
    (state) => state.completeExpiredSessions,
  );
  const { pushToast } = useToast();
  const now = useNow(1000);
  const active = getActiveSession(sessions);
  const activeId = active?.id;
  const activeStatus = active?.status;
  const activeMode = active?.mode;

  useEffect(() => {
    if (!activeId) return;

    const current = useAppStore
      .getState()
      .data.sessions.find((session) => session.id === activeId);

    if (!current || !isExpired(current, Date.now())) return;

    const expiredNow = Date.now();
    const endedAt = expiredAt(current);
    const justFinished = expiredNow - endedAt < 60_000;

    const finishedIds = new Set(completeExpiredSessions(expiredNow));
    if (!finishedIds.size) return;

    const finishedSessions = useAppStore
      .getState()
      .data.sessions.filter((session) => finishedIds.has(session.id));

    const focusFinished = finishedSessions.filter(
      (session) => session.mode === 'focus',
    );
    const breakFinished = finishedSessions.filter(
      (session) => session.mode !== 'focus',
    );

    if (finishedSessions.length === 1) {
      const [session] = finishedSessions;
      const title =
        session.mode === 'focus' ? 'Foco concluído' : 'Pausa concluída';
      const nextHint =
        session.mode === 'focus'
          ? 'Faça uma pausa para respirar.'
          : 'Quando estiver pronto, volte ao foco.';
      pushToast(`${title}. ${nextHint}`, 'success');
      notify(title, nextHint);
    } else {
      pushToast(
        `${finishedSessions.length} sessões concluídas em segundo plano.`,
        'success',
      );
    }

    if (justFinished && settings.sound) {
      playChime();
    }

    const state = useAppStore.getState();

    if (focusFinished.length && settings.autoStartBreaks) {
      const completedFocusToday = state.data.sessions.filter(
        (session) =>
          session.mode === 'focus' &&
          session.status === 'completed' &&
          sessionDateKey(session) === todayKey(),
      ).length;

      const useLongBreak =
        settings.longBreakEvery > 0 &&
        completedFocusToday % settings.longBreakEvery === 0;

      state.startSession(useLongBreak ? 'long_break' : 'short_break');
    } else if (breakFinished.length && settings.autoStartFocus) {
      state.startSession('focus');
    }
  }, [
    activeId,
    now,
    completeExpiredSessions,
    pushToast,
    settings.autoStartBreaks,
    settings.autoStartFocus,
    settings.longBreakEvery,
    settings.sound,
  ]);

  useEffect(() => {
    if (!active) {
      document.title = 'Beman — Foco & Reflexão';
      return;
    }

    const label = formatMode(active.mode);
    const remaining = formatClock(remainingMs(active, now));
    document.title =
      active.status === 'paused'
        ? `Pausado ${remaining} · ${label} — Beman`
        : `${remaining} · ${label} — Beman`;

    return () => {
      document.title = 'Beman — Foco & Reflexão';
    };
  }, [active, now]);

  useEffect(() => {
    if (!activeId || activeStatus !== 'running' || activeMode !== 'focus') {
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const wakeLock = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }
    ).wakeLock;

    const request = async () => {
      if (!wakeLock) return;
      try {
        const lock = await wakeLock.request('screen');
        if (cancelled) {
          void lock.release().catch(() => undefined);
          return;
        }
        sentinel = lock;
      } catch {
        // Wake lock is a progressive enhancement only.
      }
    };

    void request();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !sentinel) {
        void request();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => undefined);
      }
    };
  }, [activeId, activeStatus, activeMode]);

  return null;
}
