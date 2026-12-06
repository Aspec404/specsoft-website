-- ==========================================================================
-- SPECSOFT® GLOBAL CHAT (its own page: global.html)
-- Run this ONCE in the Supabase SQL Editor. It is safe to re-run.
--
-- It has its own tables, so it is completely separate from Chats:
--   * no chat room, no chat_members, no chat_inbox, no notifications
--   * nothing shows up in My chats
-- Part 0 also cleans up the old "global room" version (if you ran it).
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 0. Remove the OLD room-based global chat (safe if it never existed)
-- --------------------------------------------------------------------------
drop trigger if exists chat_global_no_inbox_trg    on public.chat_inbox;
drop trigger if exists chat_global_join_trg        on public.profiles;
drop trigger if exists chat_global_keep_member_trg on public.chat_members;
drop trigger if exists chat_global_keep_room_trg   on public.chat_rooms;
drop function if exists public.chat_global_no_inbox();
drop function if exists public.chat_global_join();
drop function if exists public.chat_global_keep_member();
drop function if exists public.chat_global_keep_room();

do $$
begin
  delete from public.chat_inbox where room_id = '00000000-0000-4000-8000-00000000c0de'::uuid;
  delete from public.chat_rooms where id = '00000000-0000-4000-8000-00000000c0de'::uuid;   -- its members/messages go with it
exception when others then
  raise notice 'Old global room cleanup skipped: %', sqlerrm;
end $$;

-- --------------------------------------------------------------------------
-- 1. Tables
-- --------------------------------------------------------------------------
create table if not exists public.global_messages (
  id         uuid primary key default gen_random_uuid(),
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  reply_to   uuid references public.global_messages(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists global_messages_created_idx on public.global_messages (created_at desc);

create table if not exists public.global_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade
);

alter table public.global_messages enable row level security;
alter table public.global_admins   enable row level security;

drop policy if exists "global messages readable by members" on public.global_messages;
create policy "global messages readable by members"
on public.global_messages for select
using (auth.uid() is not null);
-- no insert/update/delete policies on purpose: everything goes through the functions below

drop policy if exists "global admins readable by self" on public.global_admins;
create policy "global admins readable by self"
on public.global_admins for select
using (user_id = auth.uid());

-- --------------------------------------------------------------------------
-- 2. Functions
-- --------------------------------------------------------------------------
create or replace function public.global_send(p_body text, p_reply uuid default null)
returns public.global_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
  v_msg  public.global_messages;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'no_profile'; end if;

  v_body := btrim(coalesce(p_body, ''));
  if v_body = '' then raise exception 'empty_message'; end if;
  if char_length(v_body) > 1000 then raise exception 'too_long'; end if;

  -- slow mode: one message every 1.5 seconds per person
  if exists (
    select 1 from public.global_messages
    where sender_id = auth.uid() and created_at > now() - interval '1.5 seconds'
  ) then
    raise exception 'slow_down';
  end if;

  if p_reply is not null and not exists (select 1 from public.global_messages where id = p_reply) then
    p_reply := null;
  end if;

  insert into public.global_messages (sender_id, body, reply_to)
  values (auth.uid(), v_body, p_reply)
  returning * into v_msg;

  return v_msg;
end;
$$;

create or replace function public.global_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  update public.global_messages
  set deleted_at = now(), body = '[deleted]'
  where id = p_id
    and deleted_at is null
    and (sender_id = auth.uid() or exists (select 1 from public.global_admins a where a.user_id = auth.uid()));

  if not found then raise exception 'not_allowed'; end if;
end;
$$;

grant execute on function public.global_send(text, uuid) to authenticated;
grant execute on function public.global_delete(uuid)     to authenticated;

-- --------------------------------------------------------------------------
-- 3. Real-time
-- --------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'global_messages'
     ) then
    alter publication supabase_realtime add table public.global_messages;
  end if;
end $$;

-- --------------------------------------------------------------------------
-- 4. EDIT ME: make yourself a Global chat admin (can delete anybody's message)
--    Replace YOUR_USERNAME_HERE with your SPECSOFT username, then run.
-- --------------------------------------------------------------------------
insert into public.global_admins (user_id)
select id from public.profiles where lower(username) = lower('YOUR_USERNAME_HERE')
on conflict do nothing;
