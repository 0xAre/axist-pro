-- ============================================================
-- AXIST PRO — Skema Supabase (Fase 6: Cloud)
-- Jalankan seluruh file ini di: Dashboard Supabase → SQL Editor
-- ============================================================

-- ---------- 1. TABEL BACKUPS ----------
-- Satu row per user; seluruh AppData sebagai jsonb (last-write-wins)
create table public.backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.backups enable row level security;

-- RLS: user hanya bisa akses row miliknya sendiri
create policy "backups_select_own" on public.backups
  for select to authenticated using (auth.uid() = user_id);
create policy "backups_insert_own" on public.backups
  for insert to authenticated with check (auth.uid() = user_id);
create policy "backups_update_own" on public.backups
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "backups_delete_own" on public.backups
  for delete to authenticated using (auth.uid() = user_id);

-- Trigger: updated_at otomatis saat update
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger backups_updated_at
  before update on public.backups
  for each row execute function public.set_updated_at();

-- ---------- 2. STORAGE BUCKET ----------
-- Buat bucket manual dulu: Dashboard → Storage → New bucket
--   Nama: user-files | Public: OFF (private) | File size limit: 10 MB
-- Lalu jalankan RLS berikut (path convention: {user_id}/{filename}):

create policy "files_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 3. PENGATURAN AUTH (manual di dashboard) ----------
-- Authentication → Sign In / Up → Email → MATIKAN "Confirm email"
-- (menghindari dead-end email confirmation untuk app localhost)
