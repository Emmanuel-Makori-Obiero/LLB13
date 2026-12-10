create or replace function public.get_telegram_link_status()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.telegram_links
      where user_id = auth.uid()
    );
$$;

revoke all on function public.get_telegram_link_status() from public, anon;
grant execute on function public.get_telegram_link_status() to authenticated;

create or replace function public.unlink_telegram_account()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  removed_links integer := 0;
begin
  if current_user_id is null then
    raise exception 'Sign in before unlinking Telegram';
  end if;

  delete from public.telegram_conversations
  where telegram_chat_id in (
    select telegram_chat_id
    from public.telegram_links
    where user_id = current_user_id
  );

  delete from public.telegram_link_codes
  where user_id = current_user_id;

  delete from public.telegram_links
  where user_id = current_user_id;
  get diagnostics removed_links = row_count;

  return removed_links;
end;
$$;

revoke all on function public.unlink_telegram_account() from public, anon;
grant execute on function public.unlink_telegram_account() to authenticated;
