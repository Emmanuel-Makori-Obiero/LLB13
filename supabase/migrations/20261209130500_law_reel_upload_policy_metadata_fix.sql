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
