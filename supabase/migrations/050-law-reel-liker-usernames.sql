-- Return public directory names for users who liked published Law Reels.
-- The function is authenticated-only so signed-out viewers cannot enumerate accounts.
create or replace function public.get_law_reel_likers(p_reel_ids uuid[])
returns table(reel_id uuid, user_id uuid, username text, display_name text)
language sql
security definer
set search_path = public
as $$
  select l.reel_id,
    l.user_id,
    coalesce(nullif(d.username, ''), nullif(d.display_name, ''), 'Law student') as username,
    coalesce(nullif(d.display_name, ''), nullif(d.username, ''), 'Law student') as display_name
  from public.law_reel_likes l
  left join public.user_directory d on d.user_id = l.user_id
  join public.law_reels r on r.id = l.reel_id and r.is_published = true
  where auth.uid() is not null
    and l.reel_id = any(p_reel_ids)
  order by l.created_at desc
  limit 5000;
$$;

revoke all on function public.get_law_reel_likers(uuid[]) from public, anon;
grant execute on function public.get_law_reel_likers(uuid[]) to authenticated;
