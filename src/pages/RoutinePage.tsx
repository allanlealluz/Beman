import { useMemo, useState } from 'react';
import {
  Clock,
  ListChecks,
  Pencil,
  Plus,
  Power,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { DatedTasksPanel } from '../components/DatedTasksPanel';
import { EmptyState } from '../components/EmptyState';
import { LinkEditor } from '../components/LinkEditor';
import { ResourceLinks } from '../components/ResourceLinks';
import { useToast } from '../components/Toast';
import { todayKey, WEEKDAY_LABELS } from '../domain/date';
import {
  linksToDrafts,
  parseLinkDrafts,
  type LinkDraft,
} from '../domain/links';
import type { RoutineItem } from '../domain/types';
import { formatWeekdays } from '../lib/format';
import { useAppStore } from '../store/useAppStore';

interface FormState {
  title: string;
  notes: string;
  weekdays: number[];
  scheduledTime: string;
  estimatedPomodoros: number;
  links: LinkDraft[];
}

const DEFAULT_FORM: FormState = {
  title: '',
  notes: '',
  weekdays: [1, 2, 3, 4, 5],
  scheduledTime: '',
  estimatedPomodoros: 1,
  links: [],
};

interface EditorState {
  id: string | null;
  form: FormState;
}

export function RoutinePage() {
  const data = useAppStore((state) => state.data);
  const addRoutineItem = useAppStore((state) => state.addRoutineItem);
  const updateRoutineItem = useAppStore((state) => state.updateRoutineItem);
  const removeRoutineItem = useAppStore((state) => state.removeRoutineItem);
  const toggleRoutineActive = useAppStore((state) => state.toggleRoutineActive);
  const ensureTasksForDate = useAppStore((state) => state.ensureTasksForDate);
  const seedExample = useAppStore((state) => state.seedExample);
  const { pushToast } = useToast();

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const items = useMemo(
    () =>
      [...data.routineItems].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.title.localeCompare(b.title, 'pt-BR');
      }),
    [data.routineItems],
  );

  const activeCount = data.routineItems.filter((item) => item.active).length;

  const openNew = () => {
    setFormError(null);
    setEditor({
      id: null,
      form: { ...DEFAULT_FORM, weekdays: [1, 2, 3, 4, 5], links: [] },
    });
  };

  const openEdit = (item: RoutineItem) => {
    setFormError(null);
    setEditor({
      id: item.id,
      form: {
        title: item.title,
        notes: item.notes ?? '',
        weekdays: item.weekdays,
        scheduledTime: item.scheduledTime ?? '',
        estimatedPomodoros: item.estimatedPomodoros,
        links: linksToDrafts(item.links),
      },
    });
  };

  const updateForm = (patch: Partial<FormState>) => {
    setEditor((current) =>
      current ? { ...current, form: { ...current.form, ...patch } } : current,
    );
  };

  const toggleWeekday = (day: number) => {
    if (!editor) return;
    const weekdays = editor.form.weekdays.includes(day)
      ? editor.form.weekdays.filter((value) => value !== day)
      : [...editor.form.weekdays, day];
    updateForm({ weekdays });
  };

  const submit = () => {
    if (!editor) return;
    const title = editor.form.title.trim();

    if (!title) {
      setFormError('Dê um nome para a tarefa.');
      return;
    }
    if (!editor.form.weekdays.length) {
      setFormError('Escolha pelo menos um dia da semana.');
      return;
    }

    const parsedLinks = parseLinkDrafts(editor.form.links);
    if (parsedLinks.errors.length > 0) {
      setFormError(parsedLinks.errors.join(' '));
      return;
    }

    const input = {
      title,
      notes: editor.form.notes,
      weekdays: editor.form.weekdays,
      scheduledTime: editor.form.scheduledTime,
      estimatedPomodoros: editor.form.estimatedPomodoros,
      links: parsedLinks.links,
    };

    if (editor.id) {
      updateRoutineItem(editor.id, input);
      pushToast('Item da rotina atualizado.', 'success');
    } else {
      addRoutineItem(input);
      pushToast('Item adicionado à rotina.', 'success');
    }

    ensureTasksForDate(todayKey());
    setEditor(null);
    setFormError(null);
  };

  const confirmDelete = (item: RoutineItem) => {
    if (
      window.confirm(
        `Remover "${item.title}" da rotina? Tarefas pendentes de hoje também serão removidas.`,
      )
    ) {
      removeRoutineItem(item.id);
      pushToast('Item removido da rotina.', 'info');
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Repeat size={15} aria-hidden />
          Rotina
        </p>
        <h1>Rotina</h1>
        <p className="page-subtitle">
          Itens recorrentes geram tarefas automaticamente quando você abre o
          app. Tarefas com data — como cronogramas — ficam no painel abaixo e
          podem ser editadas por aqui.
          {data.routineItems.length
            ? ` ${activeCount} de ${data.routineItems.length} itens recorrentes ativos.`
            : ''}
        </p>
      </header>

      <div className="page-toolbar">
        <button type="button" className="button button-primary" onClick={openNew}>
          <Plus size={16} aria-hidden />
          Novo item
        </button>
        {data.routineItems.length === 0 ? (
          <button
            type="button"
            className="button button-ghost"
            onClick={() => {
              seedExample();
              pushToast('Rotina de exemplo criada.', 'success');
            }}
          >
            Usar exemplo
          </button>
        ) : null}
      </div>

      {editor ? (
        <form
          className="panel routine-editor"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="panel-head">
            <h2>{editor.id ? 'Editar item' : 'Novo item da rotina'}</h2>
            <button
              type="button"
              className="icon-button"
              onClick={() => setEditor(null)}
              aria-label="Fechar editor"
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
                onChange={(event) => updateForm({ title: event.target.value })}
                placeholder="Ex.: Ler 20 páginas"
                maxLength={80}
                autoFocus
              />
            </label>

            <label className="field field-span">
              <span className="field-label">Notas (opcional)</span>
              <input
                type="text"
                value={editor.form.notes}
                onChange={(event) => updateForm({ notes: event.target.value })}
                placeholder="Detalhe, intenção ou referência"
                maxLength={160}
              />
            </label>

            <div className="field field-span">
              <span className="field-label">Dias da semana</span>
              <div className="weekday-picker">
                {WEEKDAY_LABELS.map((label, day) => (
                  <button
                    key={label}
                    type="button"
                    className={`weekday-chip ${
                      editor.form.weekdays.includes(day) ? 'is-active' : ''
                    }`}
                    aria-pressed={editor.form.weekdays.includes(day)}
                    onClick={() => toggleWeekday(day)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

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
                max={12}
                value={editor.form.estimatedPomodoros}
                onChange={(event) =>
                  updateForm({
                    estimatedPomodoros: Math.min(
                      12,
                      Math.max(1, Number(event.target.value) || 1),
                    ),
                  })
                }
              />
            </label>

            <LinkEditor
              links={editor.form.links}
              onChange={(links) => updateForm({ links })}
            />
          </div>

          {formError ? <p className="form-error">{formError}</p> : null}

          <div className="panel-actions">
            <button type="submit" className="button button-primary">
              {editor.id ? 'Salvar alterações' : 'Adicionar à rotina'}
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => setEditor(null)}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      <DatedTasksPanel />

      {items.length === 0 && !editor ? (
        <section className="panel">
          <EmptyState
            icon={ListChecks}
            title="Sua rotina está vazia"
            description="Crie itens como ler, treinar ou estudar. Escolha os dias e o app monta suas tarefas diárias."
            action={
              <button type="button" className="button button-primary" onClick={openNew}>
                <Plus size={16} aria-hidden />
                Criar primeiro item
              </button>
            }
          />
        </section>
      ) : (
        <div className="routine-grid">
          {items.map((item) => (
            <article
              key={item.id}
              className={`panel routine-card ${item.active ? '' : 'is-inactive'}`}
            >
              <div className="routine-card-head">
                <h2>{item.title}</h2>
                <span
                  className={`status-chip ${
                    item.active ? 'is-active' : 'is-muted'
                  }`}
                >
                  {item.active ? 'Ativo' : 'Pausado'}
                </span>
              </div>

              {item.notes ? <p className="routine-notes">{item.notes}</p> : null}

              <div className="routine-meta">
                <span>
                  <Repeat size={14} aria-hidden />
                  {formatWeekdays(item.weekdays)}
                </span>
                {item.scheduledTime ? (
                  <span>
                    <Clock size={14} aria-hidden />
                    {item.scheduledTime}
                  </span>
                ) : null}
                <span>
                  <ListChecks size={14} aria-hidden />
                  {item.estimatedPomodoros} pomodoro
                  {item.estimatedPomodoros === 1 ? '' : 's'}
                </span>
              </div>

              <ResourceLinks links={item.links} />

              <div className="routine-actions">
                <button
                  type="button"
                  className={`button button-sm ${
                    item.active ? 'button-ghost' : 'button-primary'
                  }`}
                  onClick={() => toggleRoutineActive(item.id)}
                >
                  <Power size={14} aria-hidden />
                  {item.active ? 'Pausar' : 'Ativar'}
                </button>
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => openEdit(item)}
                >
                  <Pencil size={14} aria-hidden />
                  Editar
                </button>
                <button
                  type="button"
                  className="button button-danger button-sm"
                  onClick={() => confirmDelete(item)}
                >
                  <Trash2 size={14} aria-hidden />
                  Remover
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
