import { useMemo } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Timer,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { StatCard } from '../components/StatCard';
import {
  formatDateTime,
  parseDateKey,
  todayKey,
  WEEKDAY_LABELS,
} from '../domain/date';
import {
  getLastNDaysStats,
  getStreak,
  totalFocusSeconds,
} from '../domain/stats';
import { useNow } from '../hooks/useNow';
import {
  formatDuration,
  formatMode,
  formatSessionStatus,
  formatTaskProgress,
  formatTime,
} from '../lib/format';
import { useAppStore } from '../store/useAppStore';

export function HistoryPage() {
  const now = useNow(60_000);
  const data = useAppStore((state) => state.data);
  const endKey = todayKey(new Date(now));

  const days = useMemo(
    () =>
      getLastNDaysStats(
        14,
        data.sessions,
        data.dailyTasks,
        data.settings.dailyGoalPomodoros,
        endKey,
      ),
    [data.dailyTasks, data.sessions, data.settings.dailyGoalPomodoros, endKey],
  );

  const totalSeconds = useMemo(
    () => totalFocusSeconds(data.sessions),
    [data.sessions],
  );
  const focusSessions = data.sessions.filter(
    (session) => session.mode === 'focus' && session.status === 'completed',
  );
  const streak = useMemo(
    () => getStreak(data.sessions, endKey),
    [data.sessions, endKey],
  );
  const tasksDone = data.dailyTasks.filter((task) => task.status === 'done').length;

  const recentSessions = useMemo(
    () =>
      [...data.sessions]
        .filter(
          (session) =>
            session.status === 'completed' || session.status === 'abandoned',
        )
        .sort(
          (a, b) =>
            new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
        )
        .slice(0, 60),
    [data.sessions],
  );

  const maxDaySeconds = Math.max(
    1,
    ...days.map((day) => day.focusSeconds),
  );

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <BarChart3 size={15} aria-hidden />
          Histórico
        </p>
        <h1>Histórico</h1>
        <p className="page-subtitle">
          O que você fez, sem julgamento. Só para enxergar padrões e ajustar o
          plano.
        </p>
      </header>

      <div className="stat-grid stat-grid-wide">
        <StatCard
          icon={Clock}
          label="Tempo focado"
          value={formatDuration(totalSeconds)}
          hint="todas as sessões concluídas"
        />
        <StatCard
          icon={Timer}
          label="Sessões de foco"
          value={String(focusSessions.length)}
          hint="concluídas"
        />
        <StatCard
          icon={Flame}
          label="Sequência"
          value={`${streak} dia${streak === 1 ? '' : 's'}`}
          hint="até hoje"
        />
        <StatCard
          icon={CheckCircle2}
          label="Tarefas"
          value={String(tasksDone)}
          hint="concluídas no total"
        />
      </div>

      <section className="panel chart-panel">
        <div className="panel-head">
          <div>
            <h2>Últimos 14 dias</h2>
            <p className="panel-sub">Minutos de foco por dia</p>
          </div>
          <span className="chart-legend">
            <span className="chart-dot" aria-hidden /> foco concluído
          </span>
        </div>

        <div className="chart" role="img" aria-label="Minutos de foco nos últimos 14 dias">
          {days.map((day) => {
            const date = parseDateKey(day.date);
            const minutes = Math.round(day.focusSeconds / 60);
            const height =
              day.focusSeconds > 0
                ? Math.max(6, (day.focusSeconds / maxDaySeconds) * 100)
                : 2;
            return (
              <div
                className={`chart-column ${day.focusSeconds > 0 ? 'has-value' : ''}`}
                key={day.date}
                title={`${WEEKDAY_LABELS[date.getDay()]} ${date.getDate()}/${date.getMonth() + 1}: ${minutes} min`}
              >
                <span className="chart-value">{minutes > 0 ? minutes : ''}</span>
                <span
                  className="chart-bar"
                  style={{ height: `${height}%` }}
                  aria-hidden
                />
                <span className="chart-label">
                  {WEEKDAY_LABELS[date.getDay()].slice(0, 1)}
                  <small>{date.getDate()}</small>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Sessões recentes</h2>
            <p className="panel-sub">
              {recentSessions.length} registro
              {recentSessions.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {recentSessions.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="Nenhuma sessão registrada"
            description="Comece um foco na tela Hoje ou Foco. Cada sessão concluída ou encerrada aparecerá aqui."
          />
        ) : (
          <ul className="history-list">
            {recentSessions.map((session) => {
              const task = session.taskId
                ? data.dailyTasks.find((item) => item.id === session.taskId)
                : undefined;
              return (
                <li key={session.id} className="history-item">
                  <span
                    className={`session-mode mode-${session.mode}`}
                    aria-hidden
                  >
                    {session.mode === 'focus' ? (
                      <Timer size={15} />
                    ) : (
                      <Coffee size={15} />
                    )}
                  </span>
                  <div className="history-copy">
                    <span className="history-title">
                      {session.mode === 'focus' && task
                        ? task.title
                        : formatMode(session.mode)}
                    </span>
                    <span className="history-sub">
                      {formatDateTime(session.startedAt)}
                      {session.endedAt
                        ? ` → ${formatTime(session.endedAt)}`
                        : ''}{' '}
                      · {formatMode(session.mode)}
                      {session.mode === 'focus' && task
                        ? ` · ${formatTaskProgress(task)}`
                        : ''}
                    </span>
                  </div>
                  <div className="history-numbers">
                    <span className="history-duration">
                      {formatDuration(
                        session.actualSeconds ?? session.plannedSeconds,
                      )}
                    </span>
                    <span
                      className={`status-chip ${
                        session.status === 'completed' ? 'is-active' : 'is-muted'
                      }`}
                    >
                      {formatSessionStatus(session.status)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
