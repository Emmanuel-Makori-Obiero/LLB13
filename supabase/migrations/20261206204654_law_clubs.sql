-- Integrated Law Clubs MVP: public club profiles and activities, private registrations,
-- and public-read club image assets with owner-scoped writes.

create table if not exists public.law_clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique
    check (length(slug) between 3 and 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  university text not null check (length(btrim(university)) between 1 and 160),
  tagline text check (tagline is null or length(tagline) <= 240),
  description text check (description is null or length(description) <= 10000),
  website_url text check (website_url is null or (length(website_url) <= 2048 and website_url ~* '^https?://[^[:space:]]+$')),
  instagram_url text check (instagram_url is null or (length(instagram_url) <= 2048 and instagram_url ~* '^https?://[^[:space:]]+$')),
  logo_url text check (logo_url is null or (length(logo_url) <= 2048 and logo_url ~* '^https?://[^[:space:]]+$')),
  cover_url text check (cover_url is null or (length(cover_url) <= 2048 and cover_url ~* '^https?://[^[:space:]]+$')),
  is_published boolean not null default true,
  member_registration_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.law_club_committee (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.law_clubs(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  role text not null check (length(btrim(role)) between 1 and 120),
  photo_url text check (photo_url is null or (length(photo_url) <= 2048 and photo_url ~* '^https?://[^[:space:]]+$')),
  sort_order integer not null default 0 check (sort_order between -10000 and 10000),
  created_at timestamptz not null default now()
);

create table if not exists public.law_club_activities (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.law_clubs(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 180),
  summary text check (summary is null or length(summary) <= 500),
  description text check (description is null or length(description) <= 10000),
  cover_url text check (cover_url is null or (length(cover_url) <= 2048 and cover_url ~* '^https?://[^[:space:]]+$')),
  starts_at timestamptz,
  venue text check (venue is null or length(venue) <= 240),
  is_published boolean not null default true,
  is_featured boolean not null default false,
  registration_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.law_club_registrations (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.law_clubs(id) on delete cascade,
  activity_id uuid references public.law_club_activities(id) on delete cascade,
  kind text not null check (kind in ('member', 'activity')),
  name text not null check (length(btrim(name)) between 1 and 160),
  email text not null check (length(email) between 3 and 320 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  phone text check (phone is null or length(phone) between 3 and 40),
  message text check (message is null or length(message) <= 4000),
  created_at timestamptz not null default now(),
  constraint law_club_registrations_kind_activity_check check (
    (kind = 'member' and activity_id is null)
    or (kind = 'activity' and activity_id is not null)
  )
);

create index if not exists law_clubs_owner_idx on public.law_clubs(owner_id);
create index if not exists law_club_committee_club_order_idx on public.law_club_committee(club_id, sort_order, created_at);
create index if not exists law_club_activities_club_published_idx on public.law_club_activities(club_id, is_published, starts_at);
create index if not exists law_club_registrations_club_created_idx on public.law_club_registrations(club_id, created_at desc);
create index if not exists law_club_registrations_activity_created_idx on public.law_club_registrations(activity_id, created_at desc);

alter table public.law_clubs enable row level security;
alter table public.law_club_committee enable row level security;
alter table public.law_club_activities enable row level security;
alter table public.law_club_registrations enable row level security;

revoke all on table public.law_clubs from public, anon, authenticated;
revoke all on table public.law_club_committee from public, anon, authenticated;
revoke all on table public.law_club_activities from public, anon, authenticated;
revoke all on table public.law_club_registrations from public, anon, authenticated;

-- Public-readable columns deliberately omit the club owner's auth user ID.
grant select (id, slug, name, university, tagline, description, website_url, instagram_url, logo_url, cover_url, is_published, member_registration_open, created_at)
  on public.law_clubs to anon, authenticated;
grant insert, update, delete on public.law_clubs to authenticated;

-- Return only the current user's own profiles; do not grant broad reads of auth user IDs.
create or replace function public.get_my_law_clubs()
returns table (
  id uuid, slug text, name text, university text, tagline text, description text,
  website_url text, instagram_url text, logo_url text, cover_url text,
  is_published boolean, member_registration_open boolean, created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.slug, c.name, c.university, c.tagline, c.description,
    c.website_url, c.instagram_url, c.logo_url, c.cover_url,
    c.is_published, c.member_registration_open, c.created_at
  from public.law_clubs c
  where c.owner_id = auth.uid()
  order by c.created_at desc
  limit 50
$$;
revoke all on function public.get_my_law_clubs() from public, anon, authenticated;
grant execute on function public.get_my_law_clubs() to authenticated;

create or replace function public.is_law_club_owner(p_club_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.law_clubs c
    where c.id::text = p_club_id and c.owner_id = auth.uid()
  )
$$;
revoke all on function public.is_law_club_owner(text) from public, anon, authenticated;
grant execute on function public.is_law_club_owner(text) to authenticated;

grant select (id, club_id, name, role, photo_url, sort_order, created_at)
  on public.law_club_committee to anon, authenticated;
grant insert, update, delete on public.law_club_committee to authenticated;

grant select (id, club_id, title, summary, description, cover_url, starts_at, venue, is_published, is_featured, registration_open, created_at)
  on public.law_club_activities to anon, authenticated;
grant insert, update, delete on public.law_club_activities to authenticated;

grant select (id, club_id, activity_id, kind, name, email, phone, message, created_at)
  on public.law_club_registrations to authenticated;
grant insert (club_id, activity_id, kind, name, email, phone, message)
  on public.law_club_registrations to anon, authenticated;

-- Public profile reads; authenticated owners also see and manage their own unpublished profile.
drop policy if exists "Published law clubs are publicly readable" on public.law_clubs;
create policy "Published law clubs are publicly readable" on public.law_clubs
  for select to anon, authenticated
  using (is_published);

drop policy if exists "Owners manage their law clubs" on public.law_clubs;
create policy "Owners manage their law clubs" on public.law_clubs
  for all to authenticated
  using (public.is_law_club_owner(id::text))
  with check (owner_id = auth.uid());

-- Published club committee and activities are public; owners can manage children only under their own club.
drop policy if exists "Committee of published law clubs is publicly readable" on public.law_club_committee;
create policy "Committee of published law clubs is publicly readable" on public.law_club_committee
  for select to anon, authenticated
  using (exists (
    select 1 from public.law_clubs c
    where c.id = law_club_committee.club_id and c.is_published
  ));

drop policy if exists "Owners manage their law club committee" on public.law_club_committee;
create policy "Owners manage their law club committee" on public.law_club_committee
  for all to authenticated
  using (public.is_law_club_owner(club_id::text))
  with check (public.is_law_club_owner(club_id::text));

drop policy if exists "Published activities of published law clubs are publicly readable" on public.law_club_activities;
create policy "Published activities of published law clubs are publicly readable" on public.law_club_activities
  for select to anon, authenticated
  using (is_published and exists (
    select 1 from public.law_clubs c
    where c.id = law_club_activities.club_id and c.is_published
  ));

drop policy if exists "Owners manage their law club activities" on public.law_club_activities;
create policy "Owners manage their law club activities" on public.law_club_activities
  for all to authenticated
  using (public.is_law_club_owner(club_id::text))
  with check (public.is_law_club_owner(club_id::text));

-- Registration submissions have no anon SELECT grant or policy. Insert is allowed only through an open form.
drop policy if exists "Submit registrations to open law club forms" on public.law_club_registrations;
create policy "Submit registrations to open law club forms" on public.law_club_registrations
  for insert to anon, authenticated
  with check (
    (kind = 'member' and activity_id is null and exists (
      select 1 from public.law_clubs c
      where c.id = law_club_registrations.club_id
        and c.is_published and c.member_registration_open
    ))
    or
    (kind = 'activity' and activity_id is not null and exists (
      select 1
      from public.law_clubs c
      join public.law_club_activities a on a.club_id = c.id
      where c.id = law_club_registrations.club_id
        and a.id = law_club_registrations.activity_id
        and c.is_published and a.is_published and a.registration_open
    ))
  );

drop policy if exists "Club owners read their law club registrations" on public.law_club_registrations;
create policy "Club owners read their law club registrations" on public.law_club_registrations
  for select to authenticated
  using (public.is_law_club_owner(club_id::text));

-- Storage bucket-level limits enforce the supported image MIME types and 5 MiB maximum.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'law-club-assets',
  'law-club-assets',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Law club assets are publicly readable" on storage.objects;
create policy "Law club assets are publicly readable" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'law-club-assets');

drop policy if exists "Owners upload assets to their law club folder" on storage.objects;
create policy "Owners upload assets to their law club folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'law-club-assets'
    and (storage.foldername(name))[1] is not null
    and public.is_law_club_owner((storage.foldername(name))[1])
  );

drop policy if exists "Owners update assets in their law club folder" on storage.objects;
create policy "Owners update assets in their law club folder" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'law-club-assets'
    and (storage.foldername(name))[1] is not null
    and public.is_law_club_owner((storage.foldername(name))[1])
  )
  with check (
    bucket_id = 'law-club-assets'
    and (storage.foldername(name))[1] is not null
    and public.is_law_club_owner((storage.foldername(name))[1])
  );

drop policy if exists "Owners delete assets from their law club folder" on storage.objects;
create policy "Owners delete assets from their law club folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'law-club-assets'
    and (storage.foldername(name))[1] is not null
    and public.is_law_club_owner((storage.foldername(name))[1])
  );
