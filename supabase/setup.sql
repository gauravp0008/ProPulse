-- Optional account storage. Run once in a new Supabase project's SQL Editor.
-- Each account controls one portfolio and its own folder of report files.
begin;
create table if not exists public.propulse_portfolios (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null check (version > 0),
  content jsonb not null check (jsonb_typeof(content) = 'object')
);
alter table public.propulse_portfolios enable row level security;
revoke all on public.propulse_portfolios from public, anon, authenticated;
grant select, insert, update on public.propulse_portfolios to authenticated;

drop policy if exists "propulse_read" on public.propulse_portfolios;
create policy "propulse_read" on public.propulse_portfolios
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "propulse_insert" on public.propulse_portfolios;
create policy "propulse_insert" on public.propulse_portfolios
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "propulse_update" on public.propulse_portfolios;
create policy "propulse_update" on public.propulse_portfolios
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

insert into storage.buckets (id,name,public,file_size_limit)
values ('propulse-documents','propulse-documents',false,10485760)
on conflict (id) do update set public=false, file_size_limit=10485760;

drop policy if exists "propulse_file_read" on storage.objects;
create policy "propulse_file_read" on storage.objects for select to authenticated
  using (bucket_id='propulse-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "propulse_file_insert" on storage.objects;
create policy "propulse_file_insert" on storage.objects for insert to authenticated
  with check (bucket_id='propulse-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "propulse_file_delete" on storage.objects;
create policy "propulse_file_delete" on storage.objects for delete to authenticated
  using (bucket_id='propulse-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
commit;
