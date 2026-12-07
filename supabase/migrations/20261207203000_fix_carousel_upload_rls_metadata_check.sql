-- Supabase does not consistently populate metadata.size during browser uploads.
-- The client validates the 10 MB carousel-image limit before upload, while this
-- policy enforces the protected Law Reels path and allowed image MIME types.
drop policy if exists "Students upload law reel files" on storage.objects;
create policy "Students upload law reel files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'law-reels'
    and (
      (storage.foldername(name))[3] is distinct from 'carousel'
      or lower(coalesce(metadata ->> 'mimetype', '')) = any (array['image/jpeg', 'image/png', 'image/webp'])
    )
  );
