-- SPECSOFT Schemes: run once in Supabase > SQL Editor
create table if not exists public.schemes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 200),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.scheme_files (
  id         uuid primary key default gen_random_uuid(),
  scheme_id  uuid not null references public.schemes(id) on delete cascade,
  path       text not null check (
               char_length(path) between 1 and 200
               and path !~ '(^/|\.\.)'
               and path !~* '\.(exe|apk|msi|scr|dll|jar|com)$'),
  content    text not null default '' check (char_length(content) <= 200000),
  updated_at timestamptz not null default now(),
  unique (scheme_id, path)
);

alter table public.schemes enable row level security;
alter table public.scheme_files enable row level security;

drop policy if exists "see schemes" on public.schemes;
create policy "see schemes" on public.schemes for select to authenticated
  using (is_public or owner_id = auth.uid());

drop policy if exists "own schemes" on public.schemes;
create policy "own schemes" on public.schemes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "see scheme files" on public.scheme_files;
create policy "see scheme files" on public.scheme_files for select to authenticated
  using (exists (select 1 from public.schemes s where s.id = scheme_id and (s.is_public or s.owner_id = auth.uid())));

drop policy if exists "own scheme files" on public.scheme_files;
create policy "own scheme files" on public.scheme_files for all to authenticated
  using (exists (select 1 from public.schemes s where s.id = scheme_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.schemes s where s.id = scheme_id and s.owner_id = auth.uid()));

grant select, insert, update, delete on public.schemes, public.scheme_files to authenticated;
