-- Legal Arena Kahoot MVP. correct_index is kept in the question JSON/row for server scoring;
-- the client does not render it to players, but Supabase column-level secrecy is outside this MVP.
create extension if not exists pgcrypto;

create table if not exists public.kahoot_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  topic text,
  share_code text not null unique check (share_code ~ '^[A-Z0-9]{6}$'),
  status text not null default 'waiting' check (status in ('waiting','active','finished')),
  current_question integer not null default 0 check (current_question >= 0),
  question_started_at timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create table if not exists public.kahoot_questions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.kahoot_rooms(id) on delete cascade,
  position integer not null check (position between 0 and 19),
  prompt text not null check (char_length(trim(prompt)) between 1 and 1000),
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) = 4),
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text,
  time_seconds integer not null default 20 check (time_seconds between 5 and 120),
  unique(room_id, position)
);
create table if not exists public.kahoot_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.kahoot_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 1 and 40),
  score integer not null default 0 check (score >= 0),
  joined_at timestamptz not null default now(),
  unique(room_id, user_id), unique(room_id, nickname)
);
create table if not exists public.kahoot_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.kahoot_rooms(id) on delete cascade,
  question_id uuid not null references public.kahoot_questions(id) on delete cascade,
  player_id uuid not null references public.kahoot_players(id) on delete cascade,
  selected_index integer not null check (selected_index between 0 and 3),
  is_correct boolean not null,
  points integer not null default 0 check (points >= 0),
  answered_at timestamptz not null default now(),
  unique(question_id, player_id)
);
create index if not exists kahoot_questions_room_position on public.kahoot_questions(room_id, position);
create index if not exists kahoot_players_room_score on public.kahoot_players(room_id, score desc);

alter table public.kahoot_rooms enable row level security;
alter table public.kahoot_questions enable row level security;
alter table public.kahoot_players enable row level security;
alter table public.kahoot_answers enable row level security;
create or replace function public.kahoot_can_view_room(target_room_id uuid) returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.kahoot_rooms r where r.id = target_room_id and r.host_id = auth.uid())
    or exists (select 1 from public.kahoot_players p where p.room_id = target_room_id and p.user_id = auth.uid());
$$;
drop policy if exists kahoot_rooms_read_participant on public.kahoot_rooms;
create policy kahoot_rooms_read_participant on public.kahoot_rooms for select to authenticated using (public.kahoot_can_view_room(id));
drop policy if exists kahoot_questions_read_participant on public.kahoot_questions;
create policy kahoot_questions_read_participant on public.kahoot_questions for select to authenticated using (public.kahoot_can_view_room(room_id));
drop policy if exists kahoot_players_read_participant on public.kahoot_players;
create policy kahoot_players_read_participant on public.kahoot_players for select to authenticated using (public.kahoot_can_view_room(room_id));
drop policy if exists kahoot_answers_read_participant on public.kahoot_answers;
create policy kahoot_answers_read_participant on public.kahoot_answers for select to authenticated using (public.kahoot_can_view_room(room_id));

create or replace function public.kahoot_room_payload(p_room_id uuid) returns jsonb language sql security definer set search_path = public, auth as $$ select jsonb_build_object('id', r.id, 'room_id', r.id, 'share_code', r.share_code, 'status', r.status) from kahoot_rooms r where r.id = p_room_id $$;
create or replace function public.create_kahoot_room(p_title text, p_topic text, p_questions jsonb) returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare r kahoot_rooms; q jsonb; code text; i integer := 0;
begin if auth.uid() is null then raise exception 'Sign in to host a Kahoot'; end if; if jsonb_array_length(p_questions) not between 1 and 20 then raise exception 'A room needs 1 to 20 questions'; end if;
 loop code := upper(substr(encode(gen_random_bytes(6),'hex'),1,6)); exit when not exists(select 1 from kahoot_rooms where share_code=code); end loop;
 insert into kahoot_rooms(host_id,title,topic,share_code) values(auth.uid(),trim(p_title),nullif(trim(p_topic),''),code) returning * into r;
 for q in select * from jsonb_array_elements(p_questions) loop insert into kahoot_questions(room_id,position,prompt,choices,correct_index,explanation,time_seconds) values(r.id,i,trim(q->>'prompt'),q->'choices',(q->>'correct_index')::integer,nullif(trim(q->>'explanation'),''),greatest(5,least(120,coalesce((q->>'time_seconds')::integer,20)))); i:=i+1; end loop;
 return kahoot_room_payload(r.id); end $$;
create or replace function public.join_kahoot_room(p_share_code text, p_nickname text) returns jsonb language plpgsql security definer set search_path = public, auth as $$ declare r kahoot_rooms; begin if auth.uid() is null then raise exception 'Sign in to join'; end if; select * into r from kahoot_rooms where share_code=upper(trim(p_share_code)) for update; if not found or r.status <> 'waiting' then raise exception 'That room is not open'; end if; insert into kahoot_players(room_id,user_id,nickname) values(r.id,auth.uid(),trim(p_nickname)) on conflict(room_id,user_id) do update set nickname=excluded.nickname; return kahoot_room_payload(r.id); end $$;
create or replace function public.start_kahoot_room(p_room_id uuid) returns jsonb language plpgsql security definer set search_path = public, auth as $$ declare r kahoot_rooms; begin update kahoot_rooms set status='active',question_started_at=now(),current_question=0 where id=p_room_id and host_id=auth.uid() and status='waiting' returning * into r; if not found then raise exception 'Only the host can start a waiting room'; end if; return kahoot_room_payload(r.id); end $$;
create or replace function public.advance_kahoot_room(p_room_id uuid) returns jsonb language plpgsql security definer set search_path = public, auth as $$ declare r kahoot_rooms; n integer; begin select count(*) into n from kahoot_questions where room_id=p_room_id; update kahoot_rooms set current_question=current_question+1,question_started_at=now() where id=p_room_id and host_id=auth.uid() and status='active' and current_question+1<n returning * into r; if not found then return public.finish_kahoot_room(p_room_id); end if; return kahoot_room_payload(r.id); end $$;
create or replace function public.submit_kahoot_answer(p_room_id uuid, p_question_id uuid, p_selected_index integer) returns jsonb language plpgsql security definer set search_path = public, auth as $$ declare r kahoot_rooms; q kahoot_questions; p kahoot_players; correct boolean; points integer; elapsed integer; begin select * into r from kahoot_rooms where id=p_room_id; select * into q from kahoot_questions where id=p_question_id and room_id=p_room_id and position=r.current_question; select * into p from kahoot_players where room_id=p_room_id and user_id=auth.uid(); if r.status <> 'active' or p.id is null or q.id is null then raise exception 'This answer is not open'; end if; elapsed:=extract(epoch from (now()-r.question_started_at)); if elapsed > q.time_seconds then raise exception 'Time is up'; end if; correct:=p_selected_index=q.correct_index; points:=case when correct then greatest(100,1000-floor((elapsed*800.0)/q.time_seconds)) else 0 end; insert into kahoot_answers(room_id,question_id,player_id,selected_index,is_correct,points) values(p_room_id,p_question_id,p.id,p_selected_index,correct,points); update kahoot_players set score=score+points where id=p.id; return jsonb_build_object('is_correct',correct,'points',points); end $$;
create or replace function public.finish_kahoot_room(p_room_id uuid) returns jsonb language plpgsql security definer set search_path = public, auth as $$ declare r kahoot_rooms; begin update kahoot_rooms set status='finished',finished_at=now(),question_started_at=null where id=p_room_id and host_id=auth.uid() and status <> 'finished' returning * into r; if not found then raise exception 'Only the host can end this room'; end if; return kahoot_room_payload(r.id); end $$;
grant execute on function public.create_kahoot_room(text,text,jsonb) to authenticated; grant execute on function public.join_kahoot_room(text,text) to authenticated; grant execute on function public.start_kahoot_room(uuid) to authenticated; grant execute on function public.advance_kahoot_room(uuid) to authenticated; grant execute on function public.submit_kahoot_answer(uuid,uuid,integer) to authenticated; grant execute on function public.finish_kahoot_room(uuid) to authenticated;
do $$ begin foreach table_name in array array['kahoot_rooms','kahoot_questions','kahoot_players','kahoot_answers'] loop if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=table_name) then execute format('alter publication supabase_realtime add table public.%I',table_name); end if; end loop; end $$;
