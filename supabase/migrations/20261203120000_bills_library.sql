create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  short_title text not null default '',
  bill_number text not null default '',
  gazette_issue text not null default '',
  gazette_date text not null default '',
  edition text not null default '',
  source text not null default '',
  source_url text not null default '',
  preamble text not null default '',
  memorandum text not null default '',
  clauses jsonb not null default '[]'::jsonb,
  proposed_text jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bills enable row level security;

drop policy if exists "signed in users can read bills" on public.bills;
create policy "signed in users can read bills" on public.bills
  for select to authenticated using (true);

drop policy if exists "admins can create bills" on public.bills;
create policy "admins can create bills" on public.bills
  for insert to authenticated
  with check ((select public.is_super_admin()) and created_by = auth.uid());

drop policy if exists "admins can update bills" on public.bills;
create policy "admins can update bills" on public.bills
  for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "admins can delete bills" on public.bills;
create policy "admins can delete bills" on public.bills
  for delete to authenticated using ((select public.is_super_admin()));

create index if not exists bills_updated_at_idx on public.bills(updated_at desc);

-- The seeded Bill is served from the public app bundle. Uploaded source PDFs use
-- the existing public materials bucket and remain writable only by administrators.
drop policy if exists "Bills source PDFs are readable" on storage.objects;
create policy "Bills source PDFs are readable" on storage.objects
  for select to authenticated
  using (bucket_id = 'materials' and (name like 'bills/%' or public.is_super_admin()));

drop policy if exists "Admins upload Bills source PDFs" on storage.objects;
create policy "Admins upload Bills source PDFs" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'materials' and name like 'bills/%' and public.is_super_admin());

drop policy if exists "Admins update Bills source PDFs" on storage.objects;
create policy "Admins update Bills source PDFs" on storage.objects
  for update to authenticated
  using (bucket_id = 'materials' and name like 'bills/%' and public.is_super_admin())
  with check (bucket_id = 'materials' and name like 'bills/%' and public.is_super_admin());

drop policy if exists "Admins delete Bills source PDFs" on storage.objects;
create policy "Admins delete Bills source PDFs" on storage.objects
  for delete to authenticated
  using (bucket_id = 'materials' and name like 'bills/%' and public.is_super_admin());
