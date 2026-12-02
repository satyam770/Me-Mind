-- Orbit Mind — run this once in Supabase → SQL Editor → New query → Run

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('note','link','image','quote')),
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

create index if not exists items_user_created on public.items (user_id, created_at desc);

alter table public.items enable row level security;

drop policy if exists "own items select" on public.items;
drop policy if exists "own items insert" on public.items;
drop policy if exists "own items update" on public.items;
drop policy if exists "own items delete" on public.items;
create policy "own items select" on public.items for select using (auth.uid() = user_id);
create policy "own items insert" on public.items for insert with check (auth.uid() = user_id);
create policy "own items update" on public.items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own items delete" on public.items for delete using (auth.uid() = user_id);

-- Private image storage: each person can only touch files inside their own folder (media/<user id>/...)
insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

drop policy if exists "own media read"   on storage.objects;
drop policy if exists "own media write"  on storage.objects;
drop policy if exists "own media update" on storage.objects;
drop policy if exists "own media delete" on storage.objects;
create policy "own media read"   on storage.objects for select using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media write"  on storage.objects for insert with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media update" on storage.objects for update using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media delete" on storage.objects for delete using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
