import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCheck,
  CheckCircle2,
  Coffee,
  ListChecks,
  Pause,
  Play,
  Square,
  Timer as TimerIcon,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProgressRing } from '../components/ProgressRing';
import { QuoteCard } from '../components/QuoteCard';
import { ResourceLinks } from '../components/ResourceLinks';
import { TaskChecklist } from '../components/TaskChecklist';
import { useToast } from '../components/Toast';
import { todayKey } from '../domain/date';
import {
  formatClock,
  plannedSecondsFor,
  remainingMs,
} from '../domain/timer';
import type { SessionMode } from '../domain/types';
import { useNow } from '../hooks/useNow';
import {
  formatDuration,
  formatMode,
  formatSessionInterval,
  formatTaskProgress,
  formatTime,
} from '../lib/format';
import { requestNotificationPermission } from '../lib/notifications';
import { primeAudio } from '../lib/sound';
import {
  getActiveSession,
  useAppStore,
} from '../store/useAppStore';

const MODE_META: Record<
  SessionMode,
  { label: string; icon: typeof TimerIcon; hint: string }
> = {
  focus: { label: 'Foco', icon: TimerIcon, hint: 'Trabalhe em uma coisa só.' },
  short_break: {
    label: 'Pausa curta',
    icon: Coffee,
    hint: 'Levante, respire, beba água.',
  },
  long_break: {
    label: 'Pausa longa',
    icon: Coffee,
    hint: 'Saia da tela por um tempo de verdade.',
  },
};

function startOfTodayMs(): number {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function FocusPage() {
  const now = useNow(1000);
  const data = useAppStore((state) => state.data);
  const startSession = useAppStore((state) => state.startSession);
  const pauseSession = useAppStore((state) => state.pauseSession);
  const resumeSession = useAppStore((state) => state.resumeSession);
  const finishActiveSession = useAppStore(
    (state) => state.finishActiveSession,
  );
  const lastFinished = useAppStore((state) => state.lastFinished);
  const dismissLastFinished = useAppStore(
    (state) => state.dismissLastFinished,
  );
  const toggleTaskChecklistItem = useAppStore(
    (state) => state.toggleTaskChecklistItem,
  );
  const { pushToast } = useToast();

  const [mode, setMode] = useState<SessionMode>('focus');
  const [taskId, setTaskId] = useState('');

  const dateKey = todayKey();
  const active = getActiveSession(data.sessions);

  const pendingTasks = useMemo(
    () =>
      data.dailyTasks.filter(
        (task) => task.date === dateKey && task.status === 'pending',
      ),
    [data.dailyTasks, dateKey],
  );

  const selectedTask = taskId
    ? data.dailyTasks.find((task) => task.id === taskId)
    : undefined;

  const todaySessions = useMemo(() => {
    const startMs = startOfTodayMs();
    return data.sessions
      .filter(
        (session) =>
          new Date(session.startedAt).getTime() >= startMs &&
          (session.status === 'completed' || session.status === 'abandoned'),
      )
      .sort(
        (a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      );
  }, [data.sessions]);

  const activeTask = active?.taskId
    ? data.dailyTasks.find((task) => task.id === active.taskId)
    : undefined;
  const visibleActiveTask =
    active?.mode === 'focus' ? activeTask : undefined;

  const finishedSession = lastFinished
    ? data.sessions.find((session) => session.id === lastFinished.sessionId)
    : undefined;
  const finishedTask = finishedSession?.taskId
    ? data.dailyTasks.find((task) => task.id === finishedSession.taskId)
    : undefined;
  const showFinishedCard = Boolean(finishedSession) && !active;

  const startNow = (nextMode: SessionMode, linkedTaskId?: string) => {
    primeAudio();
    if (nextMode === 'focus') {
      void requestNotificationPermission();
    }
    startSession(nextMode, linkedTaskId);
  };

  const handleStart = () => {
    if (active) return;
    startNow(mode, taskId || undefined);
  };

  const handleFinish = (status: 'completed' | 'abandoned') => {
    const result = finishActiveSession(status);
    if (!result) return;

    if (status === 'abandoned') {
      pushToast(
        'Sessão encerrada. O tempo focado foi registrado.',
        'info',
      );
      return;
    }

    pushToast(
      result.startedMode
        ? `Sessão concluída. ${formatMode(result.startedMode)} iniciada.`
        : 'Sessão concluída e registrada no histórico.',
      'success',
    );
  };

  const plannedSeconds = active
    ? active.plannedSeconds
    : plannedSecondsFor(mode, data.settings);
  const remaining = active ? remainingMs(active, now) : plannedSeconds * 1000;
  const progress = active ? 1 - remaining / (active.plannedSeconds * 1000) : 0;
  const elapsedSeconds = active
    ? Math.round((active.plannedSeconds * 1000 - remaining) / 1000)
    : 0;
  const expectedEnd = active
    ? formatTime(new Date(now + remaining).toISOString())
    : '';

  const activeMeta = active ? MODE_META[active.mode] : MODE_META[mode];
  const ActiveIcon = activeMeta.icon;
  const finishedTitle = finishedSession
    ? finishedSession.status === 'abandoned'
      ? 'Sessão encerrada'
      : finishedSession.mode === 'focus'
        ? 'Foco concluído'
        : 'Pausa concluída'
    : '';

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <TimerIcon size={15} aria-hidden />
          Pomodoro
        </p>
        <h1>Foco</h1>
        <p className="page-subtitle">
          Uma sessão por vez. O timer continua certo mesmo se você recarregar a
          página ou trocar de aba.
        </p>
      </header>

      <div className="focus-layout">
        <div className="focus-main">
          {showFinishedCard && finishedSession ? (
            <section className="panel focus-complete" aria-live="polite">
              <div className="focus-complete-head">
                <div>
                  <p className="eyebrow">
                    <CheckCircle2 size={15} aria-hidden />
                    {finishedTitle}
                  </p>
                  <h2>
                    {finishedSession.mode === 'focus'
                      ? (finishedTask?.title ?? 'Foco')
                      : formatMode(finishedSession.mode)}
                  </h2>
                  <p className="focus-complete-meta">
                    {formatSessionInterval(finishedSession)} ·{' '}
                    {formatDuration(
                      finishedSession.actualSeconds ??
                        finishedSession.plannedSeconds,
                    )}
                    {finishedSession.mode === 'focus' && finishedTask
                      ? ` · ${formatTaskProgress(finishedTask)}`
                      : ''}
                  </p>
                  {finishedSession.status === 'abandoned' ? (
                    <p className="panel-hint">
                      Encerrada antes do fim; o tempo focado foi registrado.
                    </p>
                  ) : null}
                  {finishedSession.mode !== 'focus' && finishedTask ? (
                    <p className="panel-hint">
                      De volta a {finishedTask.title} ·{' '}
                      {formatTaskProgress(finishedTask)}
                    </p>
                  ) : null}
                  {finishedTask?.links?.length ? (
                    <div className="focus-complete-resources">
                      <ResourceLinks
                        links={finishedTask.links}
                        label="Recursos desta tarefa"
                      />
                      <span className="focus-meta-line">
                        Abrem em nova aba; o timer continua.
                      </span>
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={dismissLastFinished}
                  aria-label="Dispensar resumo da sessão"
                  title="Dispensar"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>

              <div className="focus-complete-actions">
                {finishedSession.mode === 'focus' &&
                finishedSession.status === 'completed' ? (
                  <>
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={() =>
                        startNow('short_break', finishedSession.taskId)
                      }
                    >
                      <Coffee size={16} aria-hidden />
                      Pausa curta · {data.settings.shortBreakMinutes} min
                    </button>
                    <button
                      type="button"
                      className="button button-ghost"
                      onClick={() =>
                        startNow('long_break', finishedSession.taskId)
                      }
                    >
                      <Coffee size={16} aria-hidden />
                      Pausa longa · {data.settings.longBreakMinutes} min
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() =>
                      startNow('focus', finishedSession.taskId)
                    }
                  >
                    <Play size={16} aria-hidden />
                    {finishedSession.mode === 'focus'
                      ? 'Começar outro foco'
                      : 'Voltar ao foco'}{' '}
                    · {data.settings.focusMinutes} min
                  </button>
                )}
              </div>
            </section>
          ) : null}

          {active ? (
            <section className={`panel focus-stage ${active.status === 'paused' ? 'is-paused' : ''}`}>
              <div className="focus-stage-head">
                <span className={`mode-pill mode-${active.mode}`}>
                  <ActiveIcon size={15} aria-hidden />
                  {activeMeta.label}
                </span>
                <span className="focus-status">
                  {active.status === 'paused' ? 'Pausada' : 'Em andamento'}
                </span>
              </div>

              <ProgressRing
                progress={progress}
                size={264}
                stroke={11}
                tone={active.mode === 'focus' ? 'focus' : 'break'}
                label={`${formatClock(remaining)} restantes`}
              >
                <span className="focus-clock">{formatClock(remaining)}</span>
                <span className="ring-caption">
                  de {Math.round(active.plannedSeconds / 60)} min
                </span>
              </ProgressRing>

              <div className="focus-task-info">
                {visibleActiveTask ? (
                  <>
                    <span className="field-label">Tarefa vinculada</span>
                    <h2>{visibleActiveTask.title}</h2>
                    <span className="focus-task-progress">
                      {formatTaskProgress(visibleActiveTask)}
                    </span>
                    {visibleActiveTask.notes ? (
                      <p className="task-notes">{visibleActiveTask.notes}</p>
                    ) : null}
                    {visibleActiveTask.checklist?.length ? (
                      <TaskChecklist
                        items={visibleActiveTask.checklist}
                        onToggle={(itemId) =>
                          toggleTaskChecklistItem(visibleActiveTask.id, itemId)
                        }
                      />
                    ) : null}
                    {visibleActiveTask.links?.length ? (
                      <>
                        <ResourceLinks
                          links={visibleActiveTask.links}
                          label="Recursos desta tarefa"
                        />
                        <span className="focus-meta-line">
                          Abrem em nova aba; o timer continua.
                        </span>
                      </>
                    ) : null}
                  </>
                ) : (
                  <h2>{activeMeta.hint}</h2>
                )}
                <p className="focus-meta-line">
                  Início {formatTime(active.startedAt)} · término previsto{' '}
                  {expectedEnd}
                </p>
                <p className="focus-meta-line">
                  {formatDuration(elapsedSeconds)} decorridos
                  {active.pausedSeconds > 0
                    ? ` · ${formatDuration(active.pausedSeconds)} em pausa`
                    : ''}
                </p>
              </div>

              <div className="focus-controls">
                {active.status === 'running' ? (
                  <button
                    type="button"
                    className="button button-ghost"
                    onClick={pauseSession}
                  >
                    <Pause size={16} aria-hidden />
                    Pausar
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={resumeSession}
                  >
                    <Play size={16} aria-hidden />
                    Retomar
                  </button>
                )}

                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => handleFinish('completed')}
                >
                  <CheckCheck size={16} aria-hidden />
                  Concluir agora
                </button>

                <button
                  type="button"
                  className="button button-danger"
                  onClick={() => {
                    if (
                      window.confirm(
                        'Encerrar esta sessão antes do fim? O tempo focado será registrado.',
                      )
                    ) {
                      handleFinish('abandoned');
                    }
                  }}
                >
                  <Square size={15} aria-hidden />
                  Encerrar
                </button>
              </div>
            </section>
          ) : (
            <section className="panel focus-setup">
              <h2>Iniciar uma sessão</h2>
              <p className="panel-sub">
                Escolha o tipo de sessão e, se quiser, vincule a uma tarefa do
                dia.
              </p>

              <div className="mode-tabs" role="group" aria-label="Tipo de sessão">
                {(Object.keys(MODE_META) as SessionMode[]).map((item) => {
                  const meta = MODE_META[item];
                  const Icon = meta.icon;
                  const seconds = plannedSecondsFor(item, data.settings);
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`mode-tab ${mode === item ? 'is-active' : ''}`}
                      aria-pressed={mode === item}
                      onClick={() => setMode(item)}
                    >
                      <Icon size={18} aria-hidden />
                      <span>{meta.label}</span>
                      <small>{Math.round(seconds / 60)} min</small>
                    </button>
                  );
                })}
              </div>

              <label className="field">
                <span className="field-label">Tarefa (opcional)</span>
                <select
                  value={taskId}
                  onChange={(event) => setTaskId(event.target.value)}
                >
                  <option value="">Sem tarefa vinculada</option>
                  {pendingTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title} · {formatTaskProgress(task)}
                    </option>
                  ))}
                </select>
              </label>

              {selectedTask?.notes || selectedTask?.checklist?.length ? (
                <div className="focus-setup-task">
                  <span className="field-label">
                    Checklist da tarefa selecionada
                  </span>
                  {selectedTask.notes ? (
                    <p className="task-notes">{selectedTask.notes}</p>
                  ) : null}
                  {selectedTask.checklist?.length ? (
                    <TaskChecklist
                      items={selectedTask.checklist}
                      onToggle={(itemId) =>
                        toggleTaskChecklistItem(selectedTask.id, itemId)
                      }
                    />
                  ) : null}
                </div>
              ) : null}

              {selectedTask?.links?.length ? (
                <div className="focus-setup-links">
                  <span className="field-label">
                    Recursos da tarefa selecionada
                  </span>
                  <ResourceLinks links={selectedTask.links} />
                  <p className="panel-hint">
                    Abrem em nova aba; o timer continua.
                  </p>
                </div>
              ) : null}

              {pendingTasks.length === 0 ? (
                <p className="panel-hint">
                  Nenhuma tarefa pendente hoje.{' '}
                  <Link to="/routine">Crie uma na rotina</Link> ou comece sem
                  vínculo.
                </p>
              ) : null}

              <button
                type="button"
                className="button button-primary button-lg"
                onClick={handleStart}
              >
                <Play size={18} aria-hidden />
                Iniciar {MODE_META[mode].label.toLowerCase()} de{' '}
                {Math.round(plannedSeconds / 60)} min
              </button>

              <p className="panel-hint">
                Sessão {mode === 'focus' ? 'de foco' : 'de pausa'} · configurações
                em <Link to="/settings">Ajustes</Link>.
              </p>
            </section>
          )}

          <QuoteCard variant="compact" />
        </div>

        <aside className="focus-side">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Sessões de hoje</h2>
                <p className="panel-sub">
                  {todaySessions.length} registrada
                  {todaySessions.length === 1 ? '' : 's'}
                </p>
              </div>
              <Link to="/history" className="button button-ghost button-sm">
                Histórico
              </Link>
            </div>

            {todaySessions.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="Nada registrado ainda"
                description="Assim que você concluir uma sessão, ela aparece aqui com duração e tarefa."
              />
            ) : (
              <ul className="session-list">
                {todaySessions.map((session) => {
                  const task = session.taskId
                    ? data.dailyTasks.find((item) => item.id === session.taskId)
                    : undefined;
                  return (
                    <li key={session.id} className="session-item">
                      <span
                        className={`session-mode mode-${session.mode}`}
                        aria-hidden
                      >
                        {session.mode === 'focus' ? (
                          <TimerIcon size={15} />
                        ) : (
                          <Coffee size={15} />
                        )}
                      </span>
                      <div className="session-copy">
                        <span className="session-title">
                          {session.mode === 'focus' && task
                            ? task.title
                            : formatMode(session.mode)}
                        </span>
                        <span className="session-sub">
                          {formatSessionInterval(session)} ·{' '}
                          {formatDuration(
                            session.actualSeconds ?? session.plannedSeconds,
                          )}
                          {session.mode === 'focus' && task
                            ? ` · ${formatTaskProgress(task)}`
                            : ''}
                          {session.status === 'abandoned' ? ' · encerrada' : ''}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="panel tips-panel">
            <h2>Como funciona</h2>
            <ul className="tips-list">
              <li>
                O tempo é calculado por horário real, não por contador. Recarregar
                não perde a sessão.
              </li>
              <li>
                Ao final, o app registra a sessão, soma um pomodoro na tarefa e
                mostra um resumo com atalhos para a pausa curta ou longa.
              </li>
              <li>
                Pausas longas entram a cada{' '}
                {data.settings.longBreakEvery} sessões de foco, se você ativar o
                início automático.
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
