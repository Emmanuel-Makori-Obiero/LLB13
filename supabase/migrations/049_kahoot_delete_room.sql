-- Allow only the host to permanently delete their Kahoot room and all answers.
create or replace function public.delete_kahoot_room(p_room_id uuid) returns jsonb language plpgsql security definer set search_path=public,auth as $$
begin
  delete from public.kahoot_rooms where id=p_room_id and host_id=auth.uid();
  if not found then raise exception 'Only the host can delete this room'; end if;
  return jsonb_build_object('deleted',true,'room_id',p_room_id);
end $$;
grant execute on function public.delete_kahoot_room(uuid) to authenticated;
