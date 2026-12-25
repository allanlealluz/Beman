-- Beman — sincronização multi-dispositivo com merge no cliente e CAS no banco.
-- Rode depois de 20261225000000_app_state_progress_guard.sql.

alter table public.app_state
  add column if not exists revision bigint not null default 1;

-- O merge por entidade + revisão substitui o bloqueio rígido de progresso:
-- uma deleção explícita (tombstone) também precisa poder regredir contagens.
drop trigger if exists beman_guard_progress on public.app_state;
drop function if exists public.beman_guard_progress();
drop function if exists public.beman_sync_progress(jsonb);

-- Escritas diretas na tabela deixam de existir: só a RPC transacional abaixo
-- grava, comparando a revisão esperada.
revoke insert, update, delete on public.app_state from authenticated;
grant select on public.app_state to authenticated;

create or replace function public.beman_save_app_state(
  p_user_id uuid,
  p_expected_revision bigint,
  p_data jsonb
)
returns table (
  accepted boolean,
  revision bigint,
  updated_at timestamptz,
  data jsonb
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.app_state%rowtype;
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid app state' using errcode = '22023';
  end if;

  select * into v_row
  from public.app_state
  where user_id = p_user_id
  for update;

  if not found then
    begin
      insert into public.app_state (user_id, data, revision, updated_at)
      values (p_user_id, p_data, 1, now())
      returning * into v_row;
    exception when unique_violation then
      select * into v_row
      from public.app_state
      where user_id = p_user_id
      for update;
      return query select false, v_row.revision, v_row.updated_at, v_row.data;
      return;
    end;

    return query select true, v_row.revision, v_row.updated_at, v_row.data;
    return;
  end if;

  if v_row.revision <> coalesce(p_expected_revision, 0) then
    return query select false, v_row.revision, v_row.updated_at, v_row.data;
    return;
  end if;

  update public.app_state
    set data = p_data,
        revision = v_row.revision + 1,
        updated_at = now()
    where user_id = p_user_id
    returning * into v_row;

  return query select true, v_row.revision, v_row.updated_at, v_row.data;
end;
$$;

revoke all on function public.beman_save_app_state(uuid, bigint, jsonb) from public;
grant execute on function public.beman_save_app_state(uuid, bigint, jsonb) to authenticated;
