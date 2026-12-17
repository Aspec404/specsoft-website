-- Run once in the Supabase SQL Editor, after your existing chats SQL. Safe to re-run.
alter table public.chat_rooms add column if not exists quick_reaction text;

create or replace function public.chat_get_quick(p_room uuid)
returns text language sql security definer set search_path = public as $$
  select quick_reaction from public.chat_rooms
  where id = p_room and public.chat_has_membership(p_room, auth.uid());
$$;

create or replace function public.chat_set_quick(p_room uuid, p_emoji text)
returns void language plpgsql security definer set search_path = public as $$
declare v_id public.chat_messages.id%type; v_at timestamptz;
begin
  if not coalesce(public.chat_has_membership(p_room, auth.uid()), false) then raise exception 'not_member'; end if;
  if p_emoji is null or char_length(p_emoji) not between 1 and 8 then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.chat_rooms r
      join public.chat_members m on m.room_id = r.id and m.user_id <> auth.uid()
      join public.chat_blocks b on (b.blocker_id = auth.uid() and b.blocked_id = m.user_id)
                                or (b.blocker_id = m.user_id and b.blocked_id = auth.uid())
      where r.id = p_room and r.kind = 'dm') then raise exception 'blocked'; end if;

  update public.chat_rooms set quick_reaction = p_emoji
  where id = p_room and quick_reaction is distinct from p_emoji;
  if not found then return; end if;

  perform set_config('specsoft.log', '1', true);
  insert into public.chat_messages (room_id, sender_id, body)
  values (p_room, auth.uid(), '[[qr:' || p_emoji || ']]')
  returning id, created_at into v_id, v_at;
  perform set_config('specsoft.log', '', true);
  update public.chat_rooms set last_message_id = v_id, last_message_at = v_at where id = p_room;
end; $$;

-- nobody can type a fake log by hand
create or replace function public.chat_guard_log()
returns trigger language plpgsql as $$
begin
  if new.body like '[[qr:%' and coalesce(current_setting('specsoft.log', true), '') <> '1' then
    if tg_op = 'INSERT' then raise exception 'not_allowed'; end if;
    if new.body is distinct from old.body then raise exception 'not_allowed'; end if;
  end if;
  return new;
end; $$;
drop trigger if exists chat_guard_log on public.chat_messages;
create trigger chat_guard_log before insert or update on public.chat_messages
for each row execute function public.chat_guard_log();
