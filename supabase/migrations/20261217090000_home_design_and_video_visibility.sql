-- Authenticated home design is independent from the public landing page.
alter table public.site_appearance_settings
  add column if not exists authenticated_home_design text not null default 'old';

alter table public.site_appearance_settings
  drop constraint if exists site_appearance_home_design_check;
alter table public.site_appearance_settings
  add constraint site_appearance_home_design_check
  check (authenticated_home_design in ('old', 'new'));

update public.site_appearance_settings
set authenticated_home_design = 'old'
where singleton = true;

create or replace function public.admin_set_authenticated_home_design(p_design text)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $function$
begin
  if auth.uid() is null or not coalesce(public.is_super_admin(), false) then
    raise exception 'Only an administrator can change the authenticated home design.' using errcode = '42501';
  end if;
  if p_design not in ('old', 'new') then
    raise exception 'Unknown authenticated home design.' using errcode = '22023';
  end if;
  insert into public.site_appearance_settings (singleton, authenticated_home_design, updated_by, updated_at)
  values (true, p_design, auth.uid(), now())
  on conflict (singleton) do update
    set authenticated_home_design = excluded.authenticated_home_design,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
  return p_design;
end;
$function$;

revoke all on function public.admin_set_authenticated_home_design(text) from public;
grant execute on function public.admin_set_authenticated_home_design(text) to authenticated;

-- Uploaded learning videos may be shared with all signed-in students through the existing group share model.
drop policy if exists "Media assets owner or shared read" on public.media_assets;
create policy "Media assets owner or shared read" on public.media_assets
  for select to authenticated using (
    owner_id = auth.uid()
    or (status = 'ready' and coalesce(metadata ->> 'visibility', '') = 'public')
    or exists (
      select 1 from public.media_shares s
      where s.asset_id = media_assets.id
        and s.revoked_at is null
        and (s.visibility = 'group' or s.recipient_email = (auth.jwt() ->> 'email'))
        and (s.expires_at is null or s.expires_at > now())
    )
  );
