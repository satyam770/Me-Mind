-- Orbit Mind — run this in Supabase → SQL Editor → New query → Run
-- Safe to run again after an update: it only adds what's missing.

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null,
  title       text,
  text        text,
  note        text,
  url         text,
  domain      text,
  img_path    text,
  color       text,
  color_name  text,
  tags        text[] not null default '{}',
  summary     text,
  pinned      boolean not null default false,
  user_title  boolean not null default false,
  enriched    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Files (videos, PDFs, documents…) — safe to re-run on an existing project
alter table public.items
  add column if not exists file_path  text,
  add column if not exists file_name  text,
  add column if not exists file_type  text,
  add column if not exists file_size  bigint,
  add column if not exists duration   integer,
  add column if not exists pages      integer,
  add column if not exists too_large  boolean not null default false,
  -- Who made a saved link (Instagram, YouTube, TikTok, X…) and its caption
  add column if not exists creator      text,
  add column if not exists creator_name text,
  add column if not exists creator_url  text,
  add column if not exists caption      text;

alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check
  check (kind in ('note','link','image','quote','video','pdf','file'));

create index if not exists items_user_created on public.items (user_id, created_at desc);

alter table public.items enable row level security;

-- Let signed-in people use the table through the app (rows are still limited to their own by the policies below)
grant select, insert, update, delete on public.items to authenticated;
revoke all on public.items from anon;

drop policy if exists "own items select" on public.items;
drop policy if exists "own items insert" on public.items;
drop policy if exists "own items update" on public.items;
drop policy if exists "own items delete" on public.items;
create policy "own items select" on public.items for select using (auth.uid() = user_id);
create policy "own items insert" on public.items for insert with check (auth.uid() = user_id);
create policy "own items update" on public.items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own items delete" on public.items for delete using (auth.uid() = user_id);

-- Private image storage: each person can only touch files inside their own folder (media/<user id>/...)
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do update set file_size_limit = 52428800;

drop policy if exists "own media read"   on storage.objects;
drop policy if exists "own media write"  on storage.objects;
drop policy if exists "own media update" on storage.objects;
drop policy if exists "own media delete" on storage.objects;
create policy "own media read"   on storage.objects for select using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media write"  on storage.objects for insert with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media update" on storage.objects for update using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media delete" on storage.objects for delete using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
