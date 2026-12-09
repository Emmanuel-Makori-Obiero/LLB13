create table if not exists public.telegram_links (
  telegram_chat_id bigint primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_username text,
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists telegram_links_user_idx on public.telegram_links(user_id);
alter table public.telegram_links enable row level security;
revoke all on table public.telegram_links from public, anon, authenticated;

create table if not exists public.telegram_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists telegram_link_codes_lookup_idx on public.telegram_link_codes(code, expires_at) where used_at is null;
alter table public.telegram_link_codes enable row level security;
revoke all on table public.telegram_link_codes from public, anon, authenticated;

create table if not exists public.telegram_conversations (
  id bigint generated always as identity primary key,
  telegram_chat_id bigint not null,
  user_id uuid references auth.users(id) on delete set null,
  direction text not null check (direction in ('inbound', 'outbound')),
  message text not null check (length(message) <= 12000),
  created_at timestamptz not null default now()
);
create index if not exists telegram_conversations_chat_idx on public.telegram_conversations(telegram_chat_id, created_at desc);
alter table public.telegram_conversations enable row level security;
revoke all on table public.telegram_conversations from public, anon, authenticated;

create or replace function public.create_telegram_link_code()
returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare new_code text;
begin
  if auth.uid() is null then raise exception 'Sign in before linking Telegram'; end if;
  delete from public.telegram_link_codes where user_id = auth.uid() or expires_at < now() or used_at is not null;
  loop
    new_code := 'LH-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
    exit when not exists (select 1 from public.telegram_link_codes where code = new_code);
  end loop;
  insert into public.telegram_link_codes(user_id, code, expires_at) values (auth.uid(), new_code, now() + interval '10 minutes');
  return new_code;
end;
$$;
revoke all on function public.create_telegram_link_code() from public, anon;
grant execute on function public.create_telegram_link_code() to authenticated;
