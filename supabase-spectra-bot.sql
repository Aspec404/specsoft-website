-- ==========================================================================
-- SPECSOFT® Chats: Spectra as a real chat member (her own account + pfp)
-- Run this ONCE in the Supabase SQL Editor (safe to re-run).
-- Needs the chat SQL you already ran (chats v3 + community-channels v1/v2).
--
-- What it does
--   1) creates a locked "Spectra" account (nobody can log in as her) and her profile,
--      with the pfp https://specsoftdev.netlify.app/assets/spectra/spectra-pfp.jpg
--      (profiles only accept https:// links, so the full address is needed.
--       Different site address? Change the avatar_url line below and re-run.)
--   2) adds chat_spectra_post(): lets ONLY the spectra-chat edge function (service role)
--      post a message as Spectra, after checking the person who asked really can post there
--      (member of the chat, can see the channel, not blocked, thread not locked...).
-- ==========================================================================

do $$
declare
  v_id uuid := '5bec7a00-5bec-4a00-8bec-5bec7a000001';
begin
  if exists (select 1 from public.profiles where lower(username) = 'spectra_ai' and id <> v_id) then
    raise exception 'The username "spectra_ai" already belongs to a real member. Rename that member first, then run this file again.';
  end if;

  -- a locked auth account: no password, a fake email that cannot receive mail, banned from signing in
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, banned_until,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    'spectra-ai@bot.specsoft.invalid', '', now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"bot":true}'::jsonb, now(), now(), 'infinity',
    '', '', '', ''
  ) on conflict (id) do nothing;

  insert into public.profiles (id, username, display_name, headline, bio, avatar_url, status)
  values (
    v_id, 'spectra_ai', 'Spectra AI', 'SPECSOFT''s official mascot',
    'Hi, I''m Spectra! Tag me with @spectra_ai in a chat and I''ll summarize, catch you up or answer your questions.',
    'https://specsoftdev.netlify.app/assets/spectra/spectra-pfp.jpg', 'online'
  )
  on conflict (id) do update
    set username = excluded.username, display_name = excluded.display_name, headline = excluded.headline,
        bio = excluded.bio, avatar_url = excluded.avatar_url, status = 'online';
end $$;

create or replace function public.chat_spectra_post(
  p_room    uuid,
  p_channel uuid,
  p_thread  uuid,
  p_body    text,
  p_reply   uuid,
  p_asker   uuid
)
returns public.chat_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  c_spectra constant uuid := '5bec7a00-5bec-4a00-8bec-5bec7a000001';
  v_kind text;
  v_body text;
  v_role text;
  v_other uuid;
  v_ch  public.chat_channels;
  v_thr public.chat_threads;
  v_msg public.chat_messages;
begin
  if p_asker is null or not public.chat_has_membership(p_room, p_asker) then
    raise exception 'not_member';
  end if;

  v_body := left(btrim(coalesce(p_body, '')), 2000);
  if v_body = '' then raise exception 'empty_message'; end if;

  select kind::text into v_kind from public.chat_rooms where id = p_room;
  if v_kind is null then raise exception 'room_not_found'; end if;

  -- a blocked DM stays blocked for Spectra too
  if v_kind = 'dm' then
    select user_id into v_other from public.chat_members where room_id = p_room and user_id <> p_asker limit 1;
    if v_other is not null and exists (
      select 1 from public.chat_blocks b
      where (b.blocker_id = p_asker and b.blocked_id = v_other)
         or (b.blocker_id = v_other and b.blocked_id = p_asker)
    ) then
      raise exception 'blocked';
    end if;
  end if;

  -- only reply to a message that really is in this chat
  if p_reply is not null and not exists (
    select 1 from public.chat_messages where id = p_reply and room_id = p_room
  ) then
    p_reply := null;
  end if;

  if p_thread is not null then
    select * into v_thr from public.chat_threads where id = p_thread;
    if v_thr.id is null or v_thr.room_id <> p_room then raise exception 'thread_not_found'; end if;
    p_channel := v_thr.channel_id;
  end if;

  if p_channel is not null then
    select * into v_ch from public.chat_channels where id = p_channel;
    if v_ch.id is null or v_ch.room_id <> p_room then raise exception 'channel_not_found'; end if;
    if not public.chat_can_see_channel(p_channel, p_asker) then raise exception 'not_allowed'; end if;
    v_role := public.chat_role_of(p_room, p_asker);
    if v_ch.type = 'announcements' and v_role not in ('owner', 'admin') then raise exception 'announce_only'; end if;
    if v_ch.type in ('discussion', 'roadmap', 'event') and p_thread is null then raise exception 'channel_type_unsupported'; end if;
    if v_thr.id is not null and v_thr.locked and v_role not in ('owner', 'admin') then raise exception 'thread_locked'; end if;
  elsif v_kind = 'community' then
    raise exception 'channel_required';
  end if;

  insert into public.chat_messages (room_id, sender_id, body, reply_to, channel_id, thread_id)
  values (p_room, c_spectra, v_body, p_reply, p_channel, p_thread)
  returning * into v_msg;

  if p_thread is not null then
    update public.chat_threads set post_count = post_count + 1, last_post_at = v_msg.created_at where id = p_thread;
  end if;

  if p_channel is null or not v_ch.is_private then
    update public.chat_rooms set last_message_id = v_msg.id, last_message_at = v_msg.created_at where id = p_room;
  end if;

  -- DMs and groups: everybody gets her message in their inbox (the person who asked sees it as read)
  if p_channel is null then
    update public.chat_prefs set closed = false where room_id = p_room and closed;

    insert into public.chat_inbox (user_id, room_id, kind, from_id, message_id, preview, read_at, created_at)
    select cm.user_id, p_room, 'message', c_spectra, v_msg.id, left(v_msg.body, 180),
           case when cm.user_id = p_asker then now() else null end, now()
    from public.chat_members cm
    where cm.room_id = p_room;
  end if;

  return v_msg;
end;
$$;

-- the browser must never be able to call this: only the edge function (service role)
revoke all on function public.chat_spectra_post(uuid, uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.chat_spectra_post(uuid, uuid, uuid, text, uuid, uuid) to service_role;
