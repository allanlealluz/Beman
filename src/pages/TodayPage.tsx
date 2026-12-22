import { useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  Flame,
  ListChecks,
  Play,
  Target,
  Timer,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProgressRing } from '../components/ProgressRing';
import { QuoteCard } from '../components/QuoteCard';
import { StatCard } from '../components/StatCard';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';
import {
  formatLongDate,
  greeting,
  todayKey,
} from '../domain/date';
import { getDayStats, getStreak } from '../domain/stats';
import { sortDailyTasks } from '../domain/tasks';
import type { DailyTask } from '../domain/types';
import { useNow } from '../hooks/useNow';
import { formatDuration } from '../lib/format';
import { requestNotificationPermission } from '../lib/notifications';
import { primeAudio } from '../lib/sound';
import {
  getActiveSession,
  useAppStore,
} from '../store/useAppStore';

export function TodayPage() {
  const now = useNow(30_000);
  const dateKey = todayKey(new Date(now));
  const data = useAppStore((state) => state.data);
  const ensureTasksForDate = useAppStore((state) => state.ensureTasksForDate);
  const setTaskStatus = useAppStore((state) => state.setTaskStatus);
  const toggleTaskChecklistItem = useAppStore(
    (state) => state.toggleTaskChecklistItem,
  );
  const startSession = useAppStore((state) => state.startSession);
  const seedExample = useAppStore((state) => state.seedExample);
  const { pushToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    ensureTasksForDate(dateKey);
  }, [dateKey, ensureTasksForDate]);

  const tasks = useMemo(
    () =>
      sortDailyTasks(
        data.dailyTasks.filter((task) => task.date === dateKey),
      ),
    [data.dailyTasks, dateKey],
  );

  const stats = useMemo(
    () =>
      getDayStats(
        dateKey,
        data.sessions,
        data.dailyTasks,
        data.settings.dailyGoalPomodoros,
      ),
    [data.dailyTasks, data.sessions, data.settings.dailyGoalPomodoros, dateKey],
  );

  const streak = useMemo(
    () => getStreak(data.sessions, dateKey),
    [data.sessions, dateKey],
  );

  const active = getActiveSession(data.sessions);
  const pendingTasks = tasks.filter((task) => task.status === 'pending');
  const goal = Math.max(1, data.settings.dailyGoalPomodoros);
  const progress = stats.focusSessions / goal;
  const goalReached = stats.focusSessions >= goal;

  const startTask = (task: DailyTask) => {
    if (active) {
      pushToast('Já existe uma sessão ativa. Finalize-a antes de começar outra.', 'info');
      navigate('/focus');
      return;
    }
    primeAudio();
    void requestNotificationPermission();
    startSession('focus', task.id);
    navigate('/focus');
  };

  const startFreeFocus = () => {
    if (active) {
      navigate('/focus');
      return;
    }
    primeAudio();
    void requestNotificationPermission();
    startSession('focus');
    navigate('/focus');
  };

  const currentTime = new Date(now).toTimeString().slice(0, 5);
  const overdueTask = pendingTasks.find(
    (task) => task.scheduledTime && task.scheduledTime <= currentTime,
  );
  const nudgeTask = overdueTask ?? pendingTasks[0];

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <CalendarDays size={15} aria-hidden />
          {formatLongDate(dateKey)}
        </p>
        <h1>
          {greeting(new Date(now))}
          {data.profile.name ? `, ${data.profile.name}` : ''}.
        </h1>
        <p className="page-subtitle">
          {tasks.length === 0
            ? 'Sua rotina de hoje está vazia. Monte um plano pequeno e possível.'
            : goalReached
              ? 'Meta de foco batida. O resto do dia é bônus.'
              : `${pendingTasks.length} tarefa${pendingTasks.length === 1 ? '' : 's'} pendente${pendingTasks.length === 1 ? '' : 's'} e ${Math.max(0, goal - stats.focusSessions)} pomodoro${goal - stats.focusSessions === 1 ? '' : 's'} para a meta.`}
        </p>
      </header>

      {active ? (
        <Link to="/focus" className="active-banner">
          <span className="active-pulse" aria-hidden />
          <span>
            <strong>
              {active.mode === 'focus' ? 'Foco em andamento' : 'Pausa em andamento'}
            </strong>
            {active.status === 'paused'
              ? ' — sessão pausada. Retome quando quiser.'
              : ' — volte para acompanhar o timer.'}
          </span>
          <span className="active-banner-cta">Abrir foco</span>
        </Link>
      ) : null}

      {!active && nudgeTask ? (
        <div className="nudge">
          <span className="nudge-copy">
            <BellRing size={16} aria-hidden />
            <span>
              {overdueTask ? (
                <>
                  <strong>{overdueTask.title}</strong> estava marcada para{' '}
                  {overdueTask.scheduledTime}. Ainda dá tempo de começar.
                </>
              ) : (
                <>
                  {pendingTasks.length} tarefa
                  {pendingTasks.length === 1 ? '' : 's'} pendente
                  {pendingTasks.length === 1 ? '' : 's'}. Comece por{' '}
                  <strong>{nudgeTask.title}</strong>.
                </>
              )}
            </span>
          </span>
          <button
            type="button"
            className="button button-primary button-sm"
            onClick={() => startTask(nudgeTask)}
          >
            <Play size={14} aria-hidden />
            Começar
          </button>
        </div>
      ) : null}

      <div className="today-layout">
        <section className="panel tasks-panel">
          <div className="panel-head">
            <div>
              <h2>Rotina de hoje</h2>
              <p className="panel-sub">
                {stats.completedTasks} de {stats.totalTasks} concluídas
              </p>
            </div>
            <Link to="/routine" className="button button-ghost button-sm">
              <ListChecks size={15} aria-hidden />
              Editar rotina
            </Link>
          </div>

          {tasks.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="Nenhuma tarefa para hoje"
              description="Crie itens recorrentes na rotina ou comece com um exemplo para experimentar o app."
              action={
                <div className="empty-actions">
                  <Link to="/routine" className="button button-primary">
                    Criar rotina
                  </Link>
                  <button
                    type="button"
                    className="button button-ghost"
                    onClick={() => {
                      seedExample();
                      pushToast('Rotina de exemplo criada. Ajuste como quiser.', 'success');
                    }}
                  >
                    Usar exemplo
                  </button>
                </div>
              }
            />
          ) : (
            <div className="task-list">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onStart={startTask}
                  onSetStatus={setTaskStatus}
                  onToggleChecklistItem={toggleTaskChecklistItem}
                  startDisabled={Boolean(active)}
                />
              ))}
            </div>
          )}

          {tasks.length > 0 ? (
            <div className="panel-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={startFreeFocus}
              >
                <Play size={16} aria-hidden />
                {active ? 'Ir para a sessão ativa' : 'Iniciar foco livre'}
              </button>
              <span className="panel-hint">
                Foco de {data.settings.focusMinutes} min · pausa de{' '}
                {data.settings.shortBreakMinutes} min
              </span>
            </div>
          ) : null}
        </section>

        <div className="today-side">
          <section className="panel summary-panel">
            <div className="summary-ring">
              <ProgressRing
                progress={progress}
                size={172}
                stroke={9}
                tone="focus"
                label={`${stats.focusSessions} de ${goal} pomodoros hoje`}
              >
                <span className="ring-number">{stats.focusSessions}</span>
                <span className="ring-caption">de {goal} pomodoros</span>
              </ProgressRing>
            </div>
            <div className="summary-copy">
              <p className="summary-title">
                {goalReached ? 'Meta do dia concluída' : 'Ritmo do dia'}
              </p>
              <p className="summary-hint">
                {goalReached
                  ? 'Você cumpriu o combinado consigo. Registre o resto sem culpa.'
                  : 'Sessões completas contam para a meta diária.'}
              </p>
            </div>
            <div className="stat-grid">
              <StatCard
                icon={Timer}
                label="Tempo focado"
                value={formatDuration(stats.focusSeconds)}
                hint={`${stats.focusSessions} sessão${stats.focusSessions === 1 ? '' : 'ões'}`}
              />
              <StatCard
                icon={CheckCircle2}
                label="Tarefas"
                value={`${stats.completedTasks}/${stats.totalTasks}`}
                hint="concluídas hoje"
              />
              <StatCard
                icon={Flame}
                label="Sequência"
                value={`${streak} dia${streak === 1 ? '' : 's'}`}
                hint="com foco concluído"
              />
              <StatCard
                icon={Target}
                label="Pendentes"
                value={String(pendingTasks.length)}
                hint="na rotina de hoje"
              />
            </div>
          </section>

          <QuoteCard variant="compact" />
        </div>
      </div>
    </div>
  );
}
