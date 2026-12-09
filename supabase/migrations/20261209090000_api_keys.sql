-- Personal LawHub API keys. Raw keys are returned only once by create_api_key.
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default array['materials:read']::text[],
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);

create index if not exists api_keys_user_id_idx on public.api_keys(user_id);
create index if not exists api_keys_active_lookup_idx on public.api_keys(key_hash) where revoked_at is null;
alter table public.api_keys enable row level security;
drop policy if exists "Users read their API keys" on public.api_keys;
create policy "Users read their API keys" on public.api_keys for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users revoke their API keys" on public.api_keys;
create policy "Users revoke their API keys" on public.api_keys for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.create_api_key(
  p_name text default 'LawHub API key',
  p_scopes text[] default array['materials:read']::text[],
  p_expires_at timestamptz default null
) returns jsonb language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  clean_name text := left(trim(coalesce(p_name, 'LawHub API key')), 80);
  clean_scopes text[];
  raw_key text;
  new_id uuid;
  created timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in to create an API key'; end if;
  if clean_name = '' then raise exception 'Give the API key a name'; end if;
  select coalesce(array_agg(scope order by scope), array['materials:read']::text[])
    into clean_scopes
    from unnest(coalesce(p_scopes, array['materials:read']::text[])) scope
    where scope in ('materials:read', 'ai:generate', 'notes:write', 'usage:read');
  raw_key := 'lh_live_' || encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.api_keys(user_id, name, key_prefix, key_hash, scopes, expires_at)
    values (auth.uid(), clean_name, left(raw_key, 16), encode(extensions.digest(raw_key::bytea, 'sha256'), 'hex'), clean_scopes, p_expires_at)
    returning id, created_at into new_id, created;
  return jsonb_build_object('id', new_id, 'name', clean_name, 'key_prefix', left(raw_key, 16), 'api_key', raw_key, 'scopes', clean_scopes, 'created_at', created, 'expires_at', p_expires_at);
end;
$$;

create or replace function public.revoke_api_key(p_key_id uuid)
returns boolean language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Sign in to revoke an API key'; end if;
  update public.api_keys set revoked_at = coalesce(revoked_at, now()) where id = p_key_id and user_id = auth.uid();
  return found;
end;
$$;

revoke all on function public.create_api_key(text, text[], timestamptz) from public, anon;
revoke all on function public.revoke_api_key(uuid) from public, anon;
grant execute on function public.create_api_key(text, text[], timestamptz) to authenticated;
grant execute on function public.revoke_api_key(uuid) to authenticated;
