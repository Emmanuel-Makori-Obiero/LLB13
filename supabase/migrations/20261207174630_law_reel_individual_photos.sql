-- Allow a single photo to be published as its own independent Law Reel.
-- Video and 2–10 image carousel records retain their existing storage shapes.
alter table public.law_reels
  add column if not exists image_path text;

alter table public.law_reels
  drop constraint if exists law_reels_media_type_check,
  drop constraint if exists law_reels_media_shape_check;

alter table public.law_reels
  add constraint law_reels_media_type_check
    check (media_type in ('video', 'image', 'carousel')),
  add constraint law_reels_media_shape_check
    check (
      (media_type = 'video'
        and image_path is null
        and video_path is not null
        and video_url is not null
        and cardinality(carousel_image_paths) = 0)
      or
      (media_type = 'image'
        and image_path is not null
        and image_path ~ '^law-reels/[0-9A-Fa-f-]{36}/image/[A-Za-z0-9._-]{1,180}$'
        and video_path is null
        and video_url is null
        and cover_path is null
        and cover_url is null
        and cardinality(carousel_image_paths) = 0)
      or
      (media_type = 'carousel'
        and image_path is null
        and video_path is null
        and video_url is null
        and cover_path is null
        and cover_url is null
        and public.is_valid_law_reel_carousel_paths(carousel_image_paths))
    );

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
            or r.image_path = name
            or r.cover_path = name
            or name = any(r.carousel_image_paths)
          )
      )
    )
  );

-- Image posts and carousels share the same supported formats and per-file size cap.
drop policy if exists "Students upload law reel files" on storage.objects;
create policy "Students upload law reel files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'law-reels'
    and (
      (
        (storage.foldername(name))[3] is distinct from 'carousel'
        and (storage.foldername(name))[3] is distinct from 'image'
      )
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
