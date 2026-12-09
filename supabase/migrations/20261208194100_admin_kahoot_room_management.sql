-- Let authenticated administrators find and delete any Kahoot room.
-- Room metadata is only returned through this admin-checked SECURITY DEFINER RPC.
create or replace function public.list_admin_kahoot_rooms()
returns table (
  room_id uuid,
  title text,
  topic text,
  share_code text,
  status text,
  created_at timestamptz,
  host_id uuid,
  host_email text
)
language plpgsql
security definer
set search_path = public, auth
as $function$
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Administrator access required';
  end if;

  return query
  select
    r.id,
    r.title,
    r.topic,
    r.share_code,
    r.status,
    r.created_at,
    r.host_id,
    u.email::text
  from public.kahoot_rooms r
  left join auth.users u on u.id = r.host_id
  order by r.created_at desc;
end;
$function$;

revoke all on function public.list_admin_kahoot_rooms() from public, anon;
grant execute on function public.list_admin_kahoot_rooms() to authenticated;

create or replace function public.delete_kahoot_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;

  delete from public.kahoot_rooms
  where id = p_room_id
    and (host_id = auth.uid() or public.is_super_admin());

  if not found then
    raise exception 'Only the room host or an administrator can delete this room';
  end if;

  return jsonb_build_object('deleted', true, 'room_id', p_room_id);
end;
$function$;

revoke all on function public.delete_kahoot_room(uuid) from public, anon;
grant execute on function public.delete_kahoot_room(uuid) to authenticated;
