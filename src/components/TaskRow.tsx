import {
  Check,
  CircleSlash,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { DailyTask } from '../domain/types';
import { ResourceLinks } from './ResourceLinks';

interface TaskRowProps {
  task: DailyTask;
  onStart: (task: DailyTask) => void;
  onSetStatus: (taskId: string, status: DailyTask['status']) => void;
  onToggleChecklistItem?: (taskId: string, itemId: string) => void;
  startDisabled?: boolean;
  onEdit?: (task: DailyTask) => void;
  onDelete?: (task: DailyTask) => void;
}

export function TaskRow({
  task,
  onStart,
  onSetStatus,
  onToggleChecklistItem,
  startDisabled = false,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const done = task.status === 'done';
  const skipped = task.status === 'skipped';
  const dots = Math.max(1, Math.min(task.estimatedPomodoros, 8));
  const doneDots = Math.min(task.pomodorosDone, dots);

  return (
    <article
      className={`task-row ${done ? 'is-done' : ''} ${skipped ? 'is-skipped' : ''}`}
    >
      <button
        type="button"
        className="task-check"
        aria-pressed={done}
        aria-label={done ? 'Reabrir tarefa' : 'Concluir tarefa'}
        onClick={() => onSetStatus(task.id, done ? 'pending' : 'done')}
      >
        {done ? <Check size={16} aria-hidden /> : null}
      </button>

      <div className="task-main">
        <div className="task-title-line">
          <h3>{task.title}</h3>
          {task.scheduledTime ? (
            <span className="task-time">{task.scheduledTime}</span>
          ) : null}
        </div>

        <div className="task-meta">
          <span className="pomodoro-dots" aria-hidden>
            {Array.from({ length: dots }, (_, index) => (
              <span
                key={index}
                className={`dot ${index < doneDots ? 'is-filled' : ''}`}
              />
            ))}
          </span>
          <span className="task-pomodoro-label">
            {task.pomodorosDone}/{task.estimatedPomodoros} pomodoro
            {task.estimatedPomodoros === 1 ? '' : 's'}
          </span>
          {done ? <span className="task-badge task-badge-done">Concluída</span> : null}
          {skipped ? (
            <span className="task-badge task-badge-skipped">Pulada</span>
          ) : null}
        </div>

        {task.notes ? <p className="task-notes">{task.notes}</p> : null}

        {task.checklist?.length ? (
          <ul className="task-checklist">
            {task.checklist.map((item) => (
              <li key={item.id} className={item.done ? 'is-done' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={item.done}
                    disabled={!onToggleChecklistItem}
                    onChange={() =>
                      onToggleChecklistItem?.(task.id, item.id)
                    }
                  />
                  <span>{item.text}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : null}

        <ResourceLinks links={task.links} />
      </div>

      <div className="task-actions">
        <button
          type="button"
          className="icon-button icon-button-accent"
          onClick={() => onStart(task)}
          disabled={startDisabled || done}
          aria-label={`Iniciar foco em ${task.title}`}
          title="Iniciar foco nesta tarefa"
        >
          <Play size={16} aria-hidden />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => onSetStatus(task.id, skipped ? 'pending' : 'skipped')}
          aria-label={skipped ? 'Restaurar tarefa' : 'Pular tarefa'}
          title={skipped ? 'Restaurar tarefa' : 'Pular tarefa'}
        >
          {skipped ? <RotateCcw size={16} aria-hidden /> : <CircleSlash size={16} aria-hidden />}
        </button>
        {onEdit ? (
          <button
            type="button"
            className="icon-button"
            onClick={() => onEdit(task)}
            aria-label={`Editar tarefa ${task.title}`}
            title="Editar tarefa"
          >
            <Pencil size={15} aria-hidden />
          </button>
        ) : null}
        {onDelete ? (
          <button
            type="button"
            className="icon-button icon-button-danger"
            onClick={() => onDelete(task)}
            aria-label={`Excluir tarefa ${task.title}`}
            title="Excluir tarefa"
          >
            <Trash2 size={15} aria-hidden />
          </button>
        ) : null}
      </div>
    </article>
  );
}
