-- Primary admin only: promo codes and money coming in.
create or replace function public.admin_billing_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_primary_admin_account(auth.uid()) then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  return (
    with paid as (
      select m.amount_kes, m.plan_code, m.user_id, m.gateway_receipt, m.mpesa_code,
             coalesce(m.reviewed_at, m.updated_at, m.created_at) at time zone 'Africa/Nairobi' as at
      from public.manual_payments m
      where m.status in ('completed', 'approved')
    )
    select jsonb_build_object(
      'total', coalesce((select sum(amount_kes) from paid), 0),
      'today', coalesce((select sum(amount_kes) from paid where at::date = (now() at time zone 'Africa/Nairobi')::date), 0),
      'month', coalesce((select sum(amount_kes) from paid where date_trunc('month', at) = date_trunc('month', now() at time zone 'Africa/Nairobi')), 0),
      'count', (select count(*) from paid),
      'subscribers', (select count(distinct user_id) from public.subscriptions where status = 'active' and starts_at <= now() and ends_at > now()),
      'monthly', coalesce((select jsonb_agg(x order by x.month desc) from
        (select to_char(at, 'YYYY-MM') as month, sum(amount_kes) as amount, count(*) as payments from paid group by 1 order by 1 desc limit 12) x), '[]'),
      'recent', coalesce((select jsonb_agg(x order by x.at desc) from
        (select p.at, p.amount_kes as amount, p.plan_code as plan, u.email, coalesce(p.gateway_receipt, p.mpesa_code) as receipt
         from paid p left join auth.users u on u.id = p.user_id order by p.at desc limit 30) x), '[]'),
      'promos', coalesce((select jsonb_agg(x order by x.created_at desc) from
        (select c.*, (select count(*) from public.promo_redemptions r where r.promo_code_id = c.id and r.status = 'redeemed') as used
         from public.promo_codes c) x), '[]')
    )
  );
end $$;

create or replace function public.admin_create_promo(p_code text, p_percent integer, p_plan text, p_max integer, p_expires timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_primary_admin_account(auth.uid()) then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  insert into public.promo_codes (code, percent_off, plan_code, max_redemptions, expires_at)
  values (upper(btrim(p_code)), p_percent, nullif(p_plan, ''), p_max, p_expires);
end $$;

create or replace function public.admin_set_promo_active(p_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_primary_admin_account(auth.uid()) then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  update public.promo_codes set is_active = p_active where id = p_id;
end $$;

revoke all on function public.admin_billing_overview(), public.admin_create_promo(text, integer, text, integer, timestamptz), public.admin_set_promo_active(uuid, boolean) from public, anon;
grant execute on function public.admin_billing_overview(), public.admin_create_promo(text, integer, text, integer, timestamptz), public.admin_set_promo_active(uuid, boolean) to authenticated;
