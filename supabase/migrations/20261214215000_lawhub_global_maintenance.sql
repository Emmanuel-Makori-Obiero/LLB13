create table if not exists public.lawhub_maintenance_control (
  id smallint primary key default 1 check (id = 1),
  mode text not null default 'auto' check (mode in ('auto', 'open', 'closed')),
  override_until timestamptz,
  updated_at timestamptz not null default now()
);

comment on table public.lawhub_maintenance_control is
  'Singleton global access switch for the LawHub web app and Telegram bot. The mode is public status; changes are super-admin-only.';

insert into public.lawhub_maintenance_control (id, mode, override_until)
values (1, 'auto', null)
on conflict (id) do nothing;

alter table public.lawhub_maintenance_control enable row level security;
revoke all on table public.lawhub_maintenance_control from public, anon, authenticated;
grant select on table public.lawhub_maintenance_control to anon, authenticated;

drop policy if exists "Public can read LawHub maintenance status"
  on public.lawhub_maintenance_control;
create policy "Public can read LawHub maintenance status"
  on public.lawhub_maintenance_control
  for select
  to anon, authenticated
  using (true);

create or replace function public.set_lawhub_maintenance_mode(p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_state public.lawhub_maintenance_control%rowtype;
begin
  if auth.uid() is null or not coalesce(public.is_super_admin(), false) then
    raise exception 'Only a LawHub super administrator can change maintenance mode.'
      using errcode = '42501';
  end if;

  if coalesce(p_mode, '') not in ('auto', 'open', 'closed') then
    raise exception 'Maintenance mode must be auto, open, or closed.'
      using errcode = '22023';
  end if;

  insert into public.lawhub_maintenance_control (id, mode, override_until, updated_at)
  values (
    1,
    p_mode,
    case
      when p_mode = 'auto' then null
      else timestamptz '2026-12-16 00:00:00+03'
    end,
    now()
  )
  on conflict (id) do update
    set mode = excluded.mode,
        override_until = excluded.override_until,
        updated_at = excluded.updated_at
  returning * into v_state;

  return jsonb_build_object(
    'id', v_state.id,
    'mode', v_state.mode,
    'override_until', v_state.override_until,
    'updated_at', v_state.updated_at
  );
end;
$$;

revoke all on function public.set_lawhub_maintenance_mode(text) from public, anon;
grant execute on function public.set_lawhub_maintenance_mode(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'lawhub_maintenance_control'
    ) then
    execute 'alter publication supabase_realtime add table public.lawhub_maintenance_control';
  end if;
end;
$$;
