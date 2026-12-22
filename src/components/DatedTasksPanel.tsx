import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Plus, Trash2, X } from 'lucide-react';
import { LinkEditor } from './LinkEditor';
import { TaskRow } from './TaskRow';
import { useToast } from './Toast';
import {
  formatLongDate,
  formatShortDate,
  isDateKey,
  todayKey,
} from '../domain/date';
import {
  linksToDrafts,
  parseLinkDrafts,
  type LinkDraft,
} from '../domain/links';
import { sortDailyTasks } from '../domain/tasks';
import type { ChecklistItem, DailyTask, TaskStatus } from '../domain/types';
import { createId } from '../lib/id';
import { requestNotificationPermission } from '../lib/notifications';
import { primeAudio } from '../lib/sound';
import { getActiveSession, useAppStore } from '../store/useAppStore';

interface DatedFormState {
  date: string;
  title: string;
  notes: string;
  checklist: ChecklistItem[];
  scheduledTime: string;
  estimatedPomodoros: number;
  pomodorosDone: number;
  status: TaskStatus;
  links: LinkDraft[];
}

interface DatedEditorState {
  id: string | null;
  form: DatedFormState;
}

function emptyDatedForm(date = todayKey()): DatedFormState {
  return {
    date,
    title: '',
    notes: '',
    checklist: [],
    scheduledTime: '',
    estimatedPomodoros: 1,
    pomodorosDone: 0,
    status: 'pending',
    links: [],
  };
}

export function DatedTasksPanel() {
  const data = useAppStore((state) => state.data);
  const addDatedTask = useAppStore((state) => state.addDatedTask);
  const updateDatedTask = useAppStore((state) => state.updateDatedTask);
  const removeDatedTask = useAppStore((state) => state.removeDatedTask);
  const setTaskStatus = useAppStore((state) => state.setTaskStatus);
  const toggleTaskChecklistItem = useAppStore(
    (state) => state.toggleTaskChecklistItem,
  );
  const startSession = useAppStore((state) => state.startSession);
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [editor, setEditor] = useState<DatedEditorState | null>(null);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const active = getActiveSession(data.sessions);
  const today = todayKey();

  // Apenas tarefas sem item de rotina: as geradas pela rotina são editadas
  // no próprio item (pausar, editar ou remover).
  const groups = useMemo(() => {
    const byDate = new Map<string, DailyTask[]>();

    for (const task of data.dailyTasks) {
      if (task.routineItemId) continue;
      const list = byDate.get(task.date) ?? [];
      list.push(task);
      byDate.set(task.date, list);
    }

    return [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, tasks]) => ({
        date,
        tasks: sortDailyTasks(tasks),
      }));
  }, [data.dailyTasks]);

  const total = groups.reduce((sum, group) => sum + group.tasks.length, 0);

  const openNew = () => {
    setNewChecklistText('');
    setFormError(null);
    setEditor({ id: null, form: emptyDatedForm() });
  };

  const openEdit = (task: DailyTask) => {
    setNewChecklistText('');
    setFormError(null);
    setEditor({
      id: task.id,
      form: {
        date: task.date,
        title: task.title,
        notes: task.notes ?? '',
        checklist: (task.checklist ?? []).map((item) => ({ ...item })),
        scheduledTime: task.scheduledTime ?? '',
        estimatedPomodoros: task.estimatedPomodoros,
        pomodorosDone: task.pomodorosDone,
        status: task.status,
        links: linksToDrafts(task.links),
      },
    });
  };

  const updateForm = (patch: Partial<DatedFormState>) => {
    setEditor((current) =>
      current ? { ...current, form: { ...current.form, ...patch } } : current,
    );
  };

  const closeEditor = () => {
    setEditor(null);
    setNewChecklistText('');
    setFormError(null);
  };

  const addChecklistItem = () => {
    const text = newChecklistText.trim();
    if (!text) return;
    updateForm({
      checklist: [
        ...(editor?.form.checklist ?? []),
        { id: createId(), text, done: false },
      ],
    });
    setNewChecklistText('');
  };

  const updateChecklistItem = (itemId: string, patch: Partial<ChecklistItem>) => {
    if (!editor) return;
    updateForm({
      checklist: editor.form.checklist.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item,
      ),
    });
  };

  const removeChecklistItem = (itemId: string) => {
    if (!editor) return;
    updateForm({
      checklist: editor.form.checklist.filter((item) => item.id !== itemId),
    });
  };

  const submit = () => {
    if (!editor) return;

    const title = editor.form.title.trim();
    if (!title) {
      setFormError('Dê um nome para a tarefa.');
      return;
    }
    if (!isDateKey(editor.form.date)) {
      setFormError('Escolha uma data válida.');
      return;
    }

    const parsed = parseLinkDrafts(editor.form.links);
    if (parsed.errors.length > 0) {
      setFormError(parsed.errors.join(' '));
      return;
    }

    const input = {
      date: editor.form.date,
      title,
      notes: editor.form.notes || undefined,
      checklist: editor.form.checklist,
      scheduledTime: editor.form.scheduledTime || undefined,
      estimatedPomodoros: editor.form.estimatedPomodoros,
      pomodorosDone: editor.form.pomodorosDone,
      status: editor.form.status,
      links: parsed.links,
    };

    if (editor.id) {
      updateDatedTask(editor.id, input);
      pushToast('Tarefa com data atualizada.', 'success');
    } else {
      addDatedTask(input);
      pushToast('Tarefa com data adicionada.', 'success');
    }

    closeEditor();
  };

  const confirmRemove = (task: DailyTask) => {
    const confirmed = window.confirm(
      `Excluir "${task.title}" de ${formatShortDate(task.date)}? O histórico de sessões já registradas será mantido.`,
    );
    if (!confirmed) return;

    removeDatedTask(task.id);
    pushToast('Tarefa com data excluída.', 'info');
    if (editor?.id === task.id) {
      closeEditor();
    }
  };

  const startTask = (task: DailyTask) => {
    if (active) {
      pushToast(
        'Já existe uma sessão ativa. Finalize-a antes de começar outra.',
        'info',
      );
      navigate('/focus');
      return;
    }
    primeAudio();
    void requestNotificationPermission();
    startSession('focus', task.id);
    navigate('/focus');
  };

  return (
    <section className="panel dated-panel" aria-labelledby="dated-tasks-heading">
      <div className="panel-head">
        <div>
          <h2 id="dated-tasks-heading">
            <CalendarDays size={18} aria-hidden />
            Tarefas com data
          </h2>
          <p className="panel-sub">
            {total > 0
              ? `${total} tarefa${total === 1 ? '' : 's'} em ${groups.length} dia${groups.length === 1 ? '' : 's'} · cronogramas e tarefas avulsas. Edite, remarque ou exclua por aqui.`
              : 'Cronogramas e tarefas avulsas com data ficam aqui para editar, remarcar ou excluir — sem precisar de item de rotina.'}
          </p>
        </div>
        <button
          type="button"
          className="button button-ghost button-sm"
          onClick={openNew}
        >
          <Plus size={14} aria-hidden />
          Nova tarefa com data
        </button>
      </div>

      {editor ? (
        <form
          className="dated-editor"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="dated-editor-head">
            <h3>
              {editor.id
                ? 'Editar tarefa com data'
                : 'Nova tarefa com data'}
            </h3>
            <button
              type="button"
              className="icon-button"
              onClick={closeEditor}
              aria-label="Fechar editor de tarefa com data"
            >
              <X size={16} aria-hidden />
            </button>
          </div>

          <div className="form-grid">
            <label className="field field-span">
              <span className="field-label">Tarefa</span>
              <input
                type="text"
                value={editor.form.title}
                onChange={(event) =>
                  updateForm({ title: event.target.value })
                }
                placeholder="Ex.: Revisar SQL JOIN"
                maxLength={120}
                autoFocus
              />
            </label>

            <label className="field field-span">
              <span className="field-label">Notas (opcional)</span>
              <textarea
                value={editor.form.notes}
                onChange={(event) =>
                  updateForm({ notes: event.target.value })
                }
                placeholder="Checklist, objetivo, passos, evidências..."
                rows={6}
                maxLength={8000}
              />
            </label>

            <label className="field">
              <span className="field-label">Data</span>
              <input
                type="date"
                value={editor.form.date}
                onChange={(event) =>
                  updateForm({ date: event.target.value })
                }
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Horário (opcional)</span>
              <input
                type="time"
                value={editor.form.scheduledTime}
                onChange={(event) =>
                  updateForm({ scheduledTime: event.target.value })
                }
              />
            </label>

            <label className="field">
              <span className="field-label">Pomodoros estimados</span>
              <input
                type="number"
                min={1}
                max={99}
                value={editor.form.estimatedPomodoros}
                onChange={(event) =>
                  updateForm({
                    estimatedPomodoros: Math.min(
                      99,
                      Math.max(1, Math.round(Number(event.target.value) || 1)),
                    ),
                  })
                }
              />
            </label>

            <label className="field">
              <span className="field-label">Pomodoros feitos</span>
              <input
                type="number"
                min={0}
                max={99}
                value={editor.form.pomodorosDone}
                onChange={(event) =>
                  updateForm({
                    pomodorosDone: Math.min(
                      99,
                      Math.max(0, Math.round(Number(event.target.value) || 0)),
                    ),
                  })
                }
              />
            </label>

            <label className="field field-span">
              <span className="field-label">Status</span>
              <select
                value={editor.form.status}
                onChange={(event) =>
                  updateForm({ status: event.target.value as TaskStatus })
                }
              >
                <option value="pending">Pendente</option>
                <option value="done">Concluída</option>
                <option value="skipped">Pulada</option>
              </select>
            </label>

            <div className="field field-span">
              <span className="field-label">Checklist (opcional)</span>
              {editor.form.checklist.length ? (
                <ul className="checklist-editor">
                  {editor.form.checklist.map((item) => (
                    <li key={item.id}>
                      <input
                        type="checkbox"
                        checked={item.done}
                        aria-label={`Marcar "${item.text}" como concluído`}
                        onChange={(event) =>
                          updateChecklistItem(item.id, {
                            done: event.target.checked,
                          })
                        }
                      />
                      <input
                        type="text"
                        value={item.text}
                        aria-label="Descrição do item do checklist"
                        onChange={(event) =>
                          updateChecklistItem(item.id, {
                            text: event.target.value,
                          })
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.preventDefault();
                        }}
                        maxLength={300}
                      />
                      <button
                        type="button"
                        className="icon-button icon-button-danger"
                        onClick={() => removeChecklistItem(item.id)}
                        aria-label={`Remover item "${item.text}"`}
                        title="Remover item"
                      >
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="checklist-add">
                <input
                  type="text"
                  value={newChecklistText}
                  onChange={(event) =>
                    setNewChecklistText(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addChecklistItem();
                    }
                  }}
                  placeholder={'Ex.: Rodar .\\mvnw.cmd "-Dtest=TelemetriaServiceTest" test'}
                  maxLength={300}
                />
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={addChecklistItem}
                >
                  <Plus size={14} aria-hidden />
                  Adicionar item
                </button>
              </div>
            </div>

            <LinkEditor
              links={editor.form.links}
              onChange={(links) => updateForm({ links })}
            />
          </div>

          {formError ? <p className="form-error">{formError}</p> : null}

          <div className="panel-actions panel-actions-wrap">
            <button type="submit" className="button button-primary">
              {editor.id ? 'Salvar alterações' : 'Adicionar tarefa com data'}
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={closeEditor}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {groups.length === 0 && !editor ? (
        <p className="panel-hint">
          Nenhuma tarefa com data adicionada. Use “Nova tarefa com data” para
          programar uma tarefa em um dia específico — ela aparece em Hoje nessa
          data.
        </p>
      ) : groups.length > 0 ? (
        <div className="dated-groups">
          {groups.map((group) => (
            <section
              key={group.date}
              className="dated-group"
              aria-label={`Tarefas de ${formatLongDate(group.date)}`}
            >
              <div className="dated-group-head">
                <h3>{formatLongDate(group.date)}</h3>
                {group.date === today ? (
                  <span className="task-badge task-badge-today">Hoje</span>
                ) : null}
                <span className="dated-group-key">{group.date}</span>
              </div>

              <div className="task-list">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onStart={startTask}
                    onSetStatus={setTaskStatus}
                    onToggleChecklistItem={toggleTaskChecklistItem}
                    startDisabled={Boolean(active)}
                    onEdit={openEdit}
                    onDelete={confirmRemove}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </section>
  );
}
