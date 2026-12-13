import { useEffect } from 'react';
import { formatMode, formatTime } from '../lib/format';
import { notify } from '../lib/notifications';
import { playChime } from '../lib/sound';
import { formatClock, isExpired, remainingMs } from '../domain/timer';
import { useToast } from '../components/Toast';
import { useNow } from '../hooks/useNow';
import { getActiveSession, useAppStore } from '../store/useAppStore';

type WakeLockSentinelLike = { release: () => Promise<void> };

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

    const state = useAppStore.getState();
    const finishedSessions = state.data.sessions.filter((session) =>
      finishedIds.has(session.id),
    );
    const startedMode = state.lastFinished?.startedMode;

    if (finishedSessions.length === 1) {
      const [session] = finishedSessions;
      const task = session.taskId
        ? state.data.dailyTasks.find((item) => item.id === session.taskId)
        : undefined;
      const title =
        session.mode === 'focus' ? 'Foco concluído' : 'Pausa concluída';
      const ended = session.endedAt ? formatTime(session.endedAt) : '';
      const detail = task ? ` · ${task.title}` : '';

      let nextHint: string;
      if (startedMode) {
        nextHint = `${formatMode(startedMode)} iniciada automaticamente.`;
      } else if (session.mode === 'focus') {
        nextHint = 'Escolha uma pausa curta (5 min) ou longa (15 min).';
      } else {
        nextHint = 'Quando estiver pronto, volte ao foco.';
      }

      const message = `${title}${ended ? ` às ${ended}` : ''}${detail}. ${nextHint}`;
      pushToast(message, 'success');
      notify(title, `${task ? `${task.title}. ` : ''}${nextHint}`);
    } else {
      const message = `${finishedSessions.length} sessões concluídas em segundo plano.`;
      pushToast(message, 'success');
      notify('Sessões concluídas', message);
    }

    if (justFinished && settings.sound) {
      playChime();
    }
  }, [
    activeId,
    now,
    completeExpiredSessions,
    pushToast,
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
