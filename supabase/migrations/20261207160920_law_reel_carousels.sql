-- Store carousels as one Law Reel row with an ordered list of private Storage paths.
-- Existing video rows remain video posts and keep their current paths and URLs.
alter table public.law_reels
  add column if not exists media_type text not null default 'video',
  add column if not exists carousel_image_paths text[] not null default '{}';

alter table public.law_reels
  alter column video_path drop not null,
  alter column video_url drop not null;

create or replace function public.is_valid_law_reel_carousel_paths(p_paths text[])
returns boolean
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$
  select coalesce(
    cardinality(p_paths) between 2 and 10
    and array_position(p_paths, null) is null
    and (select count(*) = count(distinct path) from unnest(p_paths) as item(path))
    and not exists (
      select 1
      from unnest(p_paths) as item(path)
      where path !~ '^law-reels/[0-9A-Fa-f-]{36}/carousel/[0-9]{2}-[A-Za-z0-9._-]{1,180}$'
    ),
    false
  );
$$;

alter table public.law_reels
  drop constraint if exists law_reels_media_type_check,
  drop constraint if exists law_reels_media_shape_check;

alter table public.law_reels
  add constraint law_reels_media_type_check
    check (media_type in ('video', 'carousel')),
  add constraint law_reels_media_shape_check
    check (
      (media_type = 'video'
        and video_path is not null
        and video_url is not null
        and cardinality(carousel_image_paths) = 0)
      or
      (media_type = 'carousel'
        and video_path is null
        and video_url is null
        and cover_path is null
        and cover_url is null
        and public.is_valid_law_reel_carousel_paths(carousel_image_paths))
    );

-- Signed URLs are issued only after Storage's SELECT policy authorizes the path.
drop policy if exists "Law reel files are readable" on storage.objects;
create policy "Law reel files are readable" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'media' and (
      public.is_super_admin() or exists (
        select 1
        from public.law_reels r
        where r.is_published = true
          and (
            r.video_path = name
            or r.cover_path = name
            or name = any(r.carousel_image_paths)
          )
      )
    )
  );

-- Preserve existing video uploads; carousel image objects are limited to supported
-- image formats and 10 MiB per object even if a client bypasses its picker checks.
drop policy if exists "Students upload law reel files" on storage.objects;
create policy "Students upload law reel files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'law-reels'
    and (
      (storage.foldername(name))[3] is distinct from 'carousel'
      or (
        lower(coalesce(metadata->>'mimetype', '')) in ('image/jpeg', 'image/png', 'image/webp')
        and case
          when coalesce(metadata->>'size', '') ~ '^[0-9]+$'
            then (metadata->>'size')::bigint between 1 and 10485760
          else false
        end
      )
    )
  );
