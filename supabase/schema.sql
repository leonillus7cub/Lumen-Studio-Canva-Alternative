-- Lumen Studio: Supabase schema
-- Run this in Supabase Dashboard -> SQL Editor.

-- Designs ------------------------------------------------------------------
create table if not exists public.designs (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name        text not null default 'Untitled design',
  width       integer not null,
  height      integer not null,
  data        jsonb not null default '{}'::jsonb,   -- background + elements
  thumbnail   text,                                 -- small JPEG data URL
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists designs_user_updated_idx on public.designs (user_id, updated_at desc);

alter table public.designs enable row level security;
drop policy if exists "designs: owner can do everything" on public.designs;
create policy "designs: owner can do everything" on public.designs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Uploads (metadata) -------------------------------------------------------
create table if not exists public.uploads (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  path        text not null,
  name        text,
  url         text not null,
  created_at  timestamptz not null default now()
);
create index if not exists uploads_user_created_idx on public.uploads (user_id, created_at desc);

alter table public.uploads enable row level security;
drop policy if exists "uploads: owner can do everything" on public.uploads;
create policy "uploads: owner can do everything" on public.uploads
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket for images ------------------------------------------------
-- Public read (so images render in the canvas and export cleanly);
-- users can only write/delete inside their own folder: <user_id>/<file>.
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', true)
on conflict (id) do nothing;

drop policy if exists "uploads bucket: public read" on storage.objects;
create policy "uploads bucket: public read" on storage.objects
  for select using (bucket_id = 'uploads');

drop policy if exists "uploads bucket: owner insert" on storage.objects;
create policy "uploads bucket: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "uploads bucket: owner delete" on storage.objects;
create policy "uploads bucket: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

-- Sharing by link -----------------------------------------------------------
-- share_access: 'private' (owner only), 'view' (anyone with link can view), 'edit' (anyone with link can edit)
alter table public.designs add column if not exists share_access text not null default 'private';
alter table public.designs add column if not exists share_token text unique;
do $$ begin
  alter table public.designs add constraint designs_share_access_chk check (share_access in ('private', 'view', 'edit'));
exception when duplicate_object then null; end $$;

-- Anyone holding the token can read a shared design (no direct table access needed).
create or replace function public.get_shared_design(p_token text)
returns table (id text, name text, width int, height int, data jsonb, share_access text, updated_at timestamptz, is_owner boolean)
language sql security definer set search_path = public stable as $$
  select d.id, d.name, d.width, d.height, d.data, d.share_access, d.updated_at, (d.user_id = auth.uid())
  from public.designs d
  where d.share_token = p_token and d.share_access in ('view', 'edit');
$$;

-- Anyone holding the token can save a design shared with "Can edit".
create or replace function public.update_shared_design(p_token text, p_name text, p_width int, p_height int, p_data jsonb, p_thumbnail text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.designs
     set name = p_name, width = p_width, height = p_height, data = p_data,
         thumbnail = coalesce(p_thumbnail, thumbnail), updated_at = now()
   where share_token = p_token and share_access = 'edit';
  return found;
end $$;

grant execute on function public.get_shared_design(text) to anon, authenticated;
grant execute on function public.update_shared_design(text, text, int, int, jsonb, text) to anon, authenticated;
