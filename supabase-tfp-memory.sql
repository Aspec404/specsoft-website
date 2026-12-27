-- The Fallen Prosperity: Akira's and Mimi's memory. Run once in Supabase > SQL Editor.
create table if not exists public.tfp_memory (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  who text not null check (who in ('akira', 'mimi')),
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) < 300000),
  updated_at timestamptz not null default now(),
  primary key (user_id, who)
);
alter table public.tfp_memory enable row level security;
drop policy if exists "own tfp memory" on public.tfp_memory;
create policy "own tfp memory" on public.tfp_memory for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.tfp_memory to authenticated;
