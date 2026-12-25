-- Beman — impede que um aparelho desatualizado sobrescreva progresso maior.
-- Rode este arquivo no SQL Editor do Supabase (ou via `supabase db push`).

create or replace function public.beman_sync_progress(p_data jsonb)
returns table (
  completed_sessions integer,
  completed_focus_sessions integer,
  completed_tasks integer,
  pomodoros_done integer,
  checklist_done integer
)
language sql
immutable
as $$
  select
    (
      select count(*)::integer
      from jsonb_array_elements(
        case
          when jsonb_typeof(p_data->'sessions') = 'array' then p_data->'sessions'
          else '[]'::jsonb
        end
      ) as session
      where session->>'status' = 'completed'
    ) as completed_sessions,
    (
      select count(*)::integer
      from jsonb_array_elements(
        case
          when jsonb_typeof(p_data->'sessions') = 'array' then p_data->'sessions'
          else '[]'::jsonb
        end
      ) as session
      where session->>'status' = 'completed'
        and session->>'mode' = 'focus'
    ) as completed_focus_sessions,
    (
      select count(*)::integer
      from jsonb_array_elements(
        case
          when jsonb_typeof(p_data->'dailyTasks') = 'array' then p_data->'dailyTasks'
          else '[]'::jsonb
        end
      ) as task
      where task->>'status' = 'done'
    ) as completed_tasks,
    (
      select coalesce(
        sum(
          greatest(
            0,
            floor(
              case
                when jsonb_typeof(task->'pomodorosDone') = 'number'
                  then (task->>'pomodorosDone')::numeric
                else 0
              end
            )
          )
        ),
        0
      )::integer
      from jsonb_array_elements(
        case
          when jsonb_typeof(p_data->'dailyTasks') = 'array' then p_data->'dailyTasks'
          else '[]'::jsonb
        end
      ) as task
    ) as pomodoros_done,
    (
      select count(*)::integer
      from jsonb_array_elements(
        case
          when jsonb_typeof(p_data->'dailyTasks') = 'array' then p_data->'dailyTasks'
          else '[]'::jsonb
        end
      ) as task
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(task->'checklist') = 'array' then task->'checklist'
          else '[]'::jsonb
        end
      ) as item
      where item->>'done' = 'true'
    ) as checklist_done;
$$;

create or replace function public.beman_guard_progress()
returns trigger
language plpgsql
as $$
declare
  old_progress record;
  new_progress record;
begin
  if old.data is not distinct from new.data then
    return new;
  end if;

  select * into old_progress from public.beman_sync_progress(old.data);
  select * into new_progress from public.beman_sync_progress(new.data);

  if old_progress.completed_sessions >= new_progress.completed_sessions
    and old_progress.completed_focus_sessions >= new_progress.completed_focus_sessions
    and old_progress.completed_tasks >= new_progress.completed_tasks
    and old_progress.pomodoros_done >= new_progress.pomodoros_done
    and old_progress.checklist_done >= new_progress.checklist_done
    and (
      old_progress.completed_sessions > new_progress.completed_sessions
      or old_progress.completed_focus_sessions > new_progress.completed_focus_sessions
      or old_progress.completed_tasks > new_progress.completed_tasks
      or old_progress.pomodoros_done > new_progress.pomodoros_done
      or old_progress.checklist_done > new_progress.checklist_done
    )
  then
    raise exception using
      errcode = 'P0001',
      message = 'BEMAN_PROGRESS_REGRESSION: a nuvem já tem mais progresso do que este envio.';
  end if;

  return new;
end;
$$;

drop trigger if exists beman_guard_progress on public.app_state;
create trigger beman_guard_progress
  before update on public.app_state
  for each row execute function public.beman_guard_progress();

revoke all on function public.beman_sync_progress(jsonb) from public;
grant execute on function public.beman_sync_progress(jsonb) to authenticated, service_role;
