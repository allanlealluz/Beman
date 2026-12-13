import type {
  DailyTask,
  FocusSession,
  SessionMode,
  SessionStatus,
  TaskStatus,
} from '../domain/types';
import { WEEKDAY_LABELS } from '../domain/date';

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatSessionInterval(
  session: Pick<FocusSession, 'startedAt' | 'endedAt'>,
): string {
  const start = formatTime(session.startedAt);
  if (!session.endedAt) return `${start} – agora`;
  return `${start} – ${formatTime(session.endedAt)}`;
}

export function formatTaskProgress(
  task: Pick<DailyTask, 'pomodorosDone' | 'estimatedPomodoros'>,
): string {
  const estimated = Math.max(
    task.estimatedPomodoros,
    task.pomodorosDone,
    1,
  );
  return `${task.pomodorosDone}/${estimated} pomodoro${
    estimated === 1 ? '' : 's'
  }`;
}

export function formatWeekdays(weekdays: number[]): string {
  const unique = [...new Set(weekdays)].sort((a, b) => a - b);
  if (unique.length === 7) return 'Todos os dias';
  if (unique.length === 5 && unique.join(',') === '1,2,3,4,5') return 'Dias úteis';
  return unique.map((day) => WEEKDAY_LABELS[day] ?? '?').join(', ');
}

export function formatMode(mode: SessionMode): string {
  if (mode === 'focus') return 'Foco';
  if (mode === 'short_break') return 'Pausa curta';
  return 'Pausa longa';
}

export function formatSessionStatus(status: SessionStatus): string {
  if (status === 'completed') return 'Concluída';
  if (status === 'abandoned') return 'Encerrada';
  if (status === 'paused') return 'Pausada';
  return 'Em andamento';
}

export function formatTaskStatus(status: TaskStatus): string {
  if (status === 'done') return 'Concluída';
  if (status === 'skipped') return 'Pulada';
  return 'Pendente';
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}
