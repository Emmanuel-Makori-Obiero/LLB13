-- Allow short one-question legal Kahoot rounds.
create or replace function public.create_kahoot_room(p_title text,p_topic text,p_questions jsonb) returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare r kahoot_rooms; q jsonb; code text; i integer:=0;
begin
  if auth.uid() is null then raise exception 'Sign in to host a Kahoot'; end if;
  if jsonb_array_length(p_questions) not between 1 and 20 then raise exception 'A room needs 1 to 20 questions'; end if;
  loop code:=upper(substr(encode(gen_random_bytes(6),'hex'),1,6)); exit when not exists(select 1 from kahoot_rooms where share_code=code); end loop;
  insert into kahoot_rooms(host_id,title,topic,share_code) values(auth.uid(),trim(p_title),nullif(trim(p_topic),''),code) returning * into r;
  for q in select * from jsonb_array_elements(p_questions) loop
    insert into kahoot_questions(room_id,position,prompt,choices,correct_index,explanation,time_seconds) values(r.id,i,trim(q->>'prompt'),q->'choices',(q->>'correct_index')::integer,nullif(trim(q->>'explanation'),''),greatest(5,least(120,coalesce((q->>'time_seconds')::integer,20))));
    i:=i+1;
  end loop;
  return kahoot_room_payload(r.id);
end $$;
