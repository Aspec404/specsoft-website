-- ==========================================================================
-- SPECSOFT® Chats: GLOBAL CHAT v2  (no notifications)
-- Run this ONCE in the Supabase SQL Editor, AFTER supabase-global-chat.sql.
-- It is safe to re-run.
--
-- The global room never creates inbox rows, so it can never cause:
--   * unread counts / badges (My chats, the tab title, the other pages)
--   * inbox entries, mention pings, banners
-- It also stops one inbox row per member per message piling up.
-- chat_send() is NOT touched: a trigger simply drops those inbox rows.
-- ==========================================================================

create or replace function public.chat_global_no_inbox()
returns trigger
language plpgsql
as $$
begin
  return null;   -- skip this row: the global room sends no notifications
end;
$$;

drop trigger if exists chat_global_no_inbox_trg on public.chat_inbox;
create trigger chat_global_no_inbox_trg
before insert on public.chat_inbox
for each row
when (new.room_id = '00000000-0000-4000-8000-00000000c0de'::uuid)
execute function public.chat_global_no_inbox();

-- clean up what already piled up
delete from public.chat_inbox where room_id = '00000000-0000-4000-8000-00000000c0de'::uuid;
