-- Fix Kahoot room creation when pgcrypto is installed in the extensions schema.
-- The SECURITY DEFINER function intentionally keeps its restricted search_path;
-- qualify pgcrypto's random-byte generator instead of adding schemas to that path.
create or replace function public.create_kahoot_room(p_title text, p_topic text, p_questions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  r public.kahoot_rooms;
  q jsonb;
  code text;
  i integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in to host a Kahoot';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 20 then
    raise exception 'A room needs 1 to 20 questions';
  end if;

  loop
    code := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 6));
    exit when not exists (select 1 from public.kahoot_rooms where share_code = code);
  end loop;

  insert into public.kahoot_rooms(host_id, title, topic, share_code)
  values(auth.uid(), trim(p_title), nullif(trim(p_topic), ''), code)
  returning * into r;

  for q in select * from jsonb_array_elements(p_questions) loop
    insert into public.kahoot_questions(room_id, position, prompt, choices, correct_index, explanation, time_seconds)
    values(
      r.id,
      i,
      trim(q->>'prompt'),
      q->'choices',
      (q->>'correct_index')::integer,
      nullif(trim(q->>'explanation'), ''),
      greatest(5, least(120, coalesce((q->>'time_seconds')::integer, 20)))
    );
    i := i + 1;
  end loop;

  return public.kahoot_room_payload(r.id);
end;
$function$;
