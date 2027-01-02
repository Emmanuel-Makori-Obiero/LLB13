-- Lets a signed-in user end their own paid plan. No refund is issued.
create or replace function public.billing_cancel_my_plan()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); n integer;
begin
  if v_user is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('billing:'||v_user::text, 0));
  update public.subscriptions set status = 'cancelled'
    where user_id = v_user and status = 'active' and ends_at > now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.billing_cancel_my_plan() from public, anon;
grant execute on function public.billing_cancel_my_plan() to authenticated;
