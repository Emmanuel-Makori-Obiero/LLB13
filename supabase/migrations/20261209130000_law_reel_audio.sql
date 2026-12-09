alter table public.law_reels
  add column if not exists audio_path text,
  add column if not exists audio_url text;

alter table public.law_reels
  drop constraint if exists law_reels_media_shape_check;

alter table public.law_reels
  add constraint law_reels_media_shape_check
  check (
    (media_type = 'video'
      and video_path is not null
      and video_url is not null
      and audio_path is null
      and audio_url is null
      and cardinality(carousel_image_paths) = 0)
    or
    (media_type = 'carousel'
      and video_path is null
      and video_url is null
      and cover_path is null
      and cover_url is null
      and public.is_valid_law_reel_carousel_paths(carousel_image_paths)
      and (audio_path is null or audio_path ~ '^law-reels/[0-9A-Fa-f-]{36}/audio/[A-Za-z0-9._-]{1,180}$')
      and (audio_url is null or audio_path is not null))
  );

drop policy if exists "Law reel files are readable" on storage.objects;
create policy "Law reel files are readable" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'media' and (
      public.is_super_admin() or exists (
        select 1 from public.law_reels r
        where r.is_published = true
          and (r.video_path = name or r.cover_path = name or r.audio_path = name or name = any(r.carousel_image_paths))
      )
    )
  );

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
        and (coalesce(metadata->>'size', '') = '' or ((metadata->>'size') ~ '^[0-9]+$' and (metadata->>'size')::bigint between 1 and 10485760))
      )
    )
  );
***
