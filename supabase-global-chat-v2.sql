-- ==========================================================================
-- SPECSOFT® GLOBAL CHAT v2: reactions, GIFs, images, editing
-- Run this ONCE in the Supabase SQL Editor, AFTER supabase-global-chat.sql.
-- It is safe to re-run.
--
-- Still completely separate from Chats: its own tables, its own storage
-- bucket (global-media), no inbox rows, no notifications.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Messages can carry a GIF / image, and can be edited
-- --------------------------------------------------------------------------
alter table public.global_messages add column if not exists edited_at       timestamptz;
alter table public.global_messages add column if not exists attachment_url  text;
alter table public.global_messages add column if not exists attachment_kind text;

alter table public.global_messages drop constraint if exists global_messages_body_check;
alter table public.global_messages drop constraint if exists global_messages_body_len;
alter table public.global_messages drop constraint if exists global_messages_body_or_media;
alter table public.global_messages drop constraint if exists global_messages_kind_check;

alter table public.global_messages add constraint global_messages_body_len
  check (char_length(body) <= 1000);
alter table public.global_messages add constraint global_messages_body_or_media
  check (char_length(body) >= 1 or attachment_url is not null);
alter table public.global_messages add constraint global_messages_kind_check
  check (attachment_kind is null or attachment_kind in ('image', 'gif'));

-- --------------------------------------------------------------------------
-- 2. Reactions
-- --------------------------------------------------------------------------
create table if not exists public.global_reactions (
  message_id uuid not null references public.global_messages(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  emoji      text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists global_reactions_msg_idx on public.global_reactions (message_id);

alter table public.global_reactions enable row level security;
drop policy if exists "global reactions readable by members" on public.global_reactions;
create policy "global reactions readable by members"
on public.global_reactions for select
using (auth.uid() is not null);
-- no insert/delete policies on purpose: everything goes through global_react()

-- --------------------------------------------------------------------------
-- 3. Functions
-- --------------------------------------------------------------------------
drop function if exists public.global_send(text, uuid);

create or replace function public.global_send(
  p_body text,
  p_reply uuid default null,
  p_url text default null,
  p_kind text default null
)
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
  if char_length(v_body) > 1000 then raise exception 'too_long'; end if;

  if p_url is not null or p_kind is not null then
    if p_kind = 'gif' then
      if p_url !~ '^https://(media[0-9]*|i)\.giphy\.com/' then raise exception 'bad_media'; end if;
    elsif p_kind = 'image' then
      if p_url !~ '^https://[^/]+/storage/v1/object/public/global-media/' then raise exception 'bad_media'; end if;
    else
      raise exception 'bad_media';
    end if;
  end if;

  if v_body = '' and p_url is null then raise exception 'empty_message'; end if;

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

  insert into public.global_messages (sender_id, body, reply_to, attachment_url, attachment_kind)
  values (auth.uid(), v_body, p_reply, p_url, case when p_url is null then null else p_kind end)
  returning * into v_msg;

  return v_msg;
end;
$$;

create or replace function public.global_edit(p_id uuid, p_body text)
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

  v_body := btrim(coalesce(p_body, ''));
  if char_length(v_body) > 1000 then raise exception 'too_long'; end if;

  update public.global_messages
  set body = v_body, edited_at = now()
  where id = p_id
    and sender_id = auth.uid()
    and deleted_at is null
    and (v_body <> '' or attachment_url is not null)
  returning * into v_msg;

  if v_msg.id is null then raise exception 'not_allowed'; end if;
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
  set deleted_at = now(), body = '[deleted]', attachment_url = null, attachment_kind = null
  where id = p_id
    and deleted_at is null
    and (sender_id = auth.uid() or exists (select 1 from public.global_admins a where a.user_id = auth.uid()));

  if not found then raise exception 'not_allowed'; end if;

  delete from public.global_reactions where message_id = p_id;
end;
$$;

-- toggles your reaction; returns true when it was added, false when removed
create or replace function public.global_react(p_id uuid, p_emoji text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_emoji text := btrim(coalesce(p_emoji, ''));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if v_emoji = '' or char_length(v_emoji) > 16 then raise exception 'bad_emoji'; end if;
  if not exists (select 1 from public.global_messages where id = p_id and deleted_at is null) then
    raise exception 'not_allowed';
  end if;

  if exists (select 1 from public.global_reactions where message_id = p_id and user_id = auth.uid() and emoji = v_emoji) then
    delete from public.global_reactions where message_id = p_id and user_id = auth.uid() and emoji = v_emoji;
    return false;
  end if;

  -- at most 6 different reactions from one person on one message
  if (select count(*) from public.global_reactions where message_id = p_id and user_id = auth.uid()) >= 6 then
    raise exception 'too_many_reactions';
  end if;

  insert into public.global_reactions (message_id, user_id, emoji) values (p_id, auth.uid(), v_emoji);
  return true;
end;
$$;

grant execute on function public.global_send(text, uuid, text, text) to authenticated;
grant execute on function public.global_edit(uuid, text)             to authenticated;
grant execute on function public.global_delete(uuid)                 to authenticated;
grant execute on function public.global_react(uuid, text)            to authenticated;

-- --------------------------------------------------------------------------
-- 4. Real-time for reactions (and full rows on delete)
-- --------------------------------------------------------------------------
alter table public.global_reactions replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'global_reactions'
     ) then
    alter publication supabase_realtime add table public.global_reactions;
  end if;
end $$;

-- --------------------------------------------------------------------------
-- 5. Storage for pictures: public bucket "global-media" (5 MB, images only).
--    People can only upload into their own folder (<user id>/...).
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('global-media', 'global-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "global media upload own folder" on storage.objects;
create policy "global media upload own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'global-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "global media readable" on storage.objects;
create policy "global media readable"
on storage.objects for select
using (bucket_id = 'global-media');

drop policy if exists "global media delete own" on storage.objects;
create policy "global media delete own"
on storage.objects for delete to authenticated
using (bucket_id = 'global-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- --------------------------------------------------------------------------
-- 5b. permissions for signed-in members (newer Supabase projects do not add these by themselves)
-- --------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.global_messages, public.global_reactions, public.global_admins to authenticated;

-- --------------------------------------------------------------------------
-- 6. Tell Supabase's API to pick up the new columns / functions right now
--    (without this the page can say "not set up" even though the SQL ran)
-- --------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- 7. CHECK: run this alone afterwards. You want:  3 | 4 | true | true
-- --------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns
     where table_schema = 'public' and table_name = 'global_messages'
       and column_name in ('attachment_url', 'attachment_kind', 'edited_at')) as columns_of_3,
  (select count(distinct proname) from pg_proc
     where proname in ('global_send', 'global_edit', 'global_react', 'global_delete')) as functions_of_4,
  to_regclass('public.global_reactions') is not null as reactions_table,
  exists (select 1 from storage.buckets where id = 'global-media') as media_bucket;
