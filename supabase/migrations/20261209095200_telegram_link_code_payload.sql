drop function if exists public.create_telegram_link_code();
create or replace function public.create_telegram_link_code()
returns jsonb language plpgsql security definer set search_path = public, auth, extensions as $$
declare new_code text; expiry timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in before linking Telegram'; end if;
  delete from public.telegram_link_codes where user_id = auth.uid() or expires_at < now() or used_at is not null;
  loop
    new_code := 'LH-' || upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
    exit when not exists (select 1 from public.telegram_link_codes where code = new_code);
  end loop;
  expiry := now() + interval '10 minutes';
  insert into public.telegram_link_codes(user_id, code, expires_at) values (auth.uid(), new_code, expiry);
  return jsonb_build_object('code', new_code, 'expires_at', expiry);
end;
$$;
revoke all on function public.create_telegram_link_code() from public, anon;
grant execute on function public.create_telegram_link_code() to authenticated;
