-- ==========================================================================
-- SPECSOFT® GLOBAL CHAT: fix for "run the SQL" popups when the SQL is already in
-- Run this in the Supabase SQL Editor. It is safe to re-run.
--
-- Why: if supabase-global-chat.sql (the FIRST file) is run again AFTER the v2 file,
-- it brings back the old 2-argument global_send(). Supabase then has two versions
-- of it and the API refuses to pick one, so the page thinks the SQL is missing.
-- Run order is always: supabase-global-chat.sql, then supabase-global-chat-v2.sql.
-- ==========================================================================

-- 1. remove the OLD 2-argument send (the new 4-argument one stays)
drop function if exists public.global_send(text, uuid);


-- 2b. let signed-in members use the tables and functions
--     (newer Supabase projects do NOT grant this automatically for new tables)
grant usage on schema public to authenticated;
grant select on public.global_messages  to authenticated;
grant select on public.global_reactions to authenticated;
grant select on public.global_admins    to authenticated;
grant execute on function public.global_send(text, uuid, text, text) to authenticated;
grant execute on function public.global_edit(uuid, text)             to authenticated;
grant execute on function public.global_delete(uuid)                 to authenticated;
grant execute on function public.global_react(uuid, text)            to authenticated;

-- 2. make Supabase's API notice right now
notify pgrst, 'reload schema';

-- 3. CHECK: you want exactly these 4 rows
--      global_delete | p_id uuid
--      global_edit   | p_id uuid, p_body text
--      global_react  | p_id uuid, p_emoji text
--      global_send   | p_body text, p_reply uuid, p_url text, p_kind text
select p.proname as function_name, pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'global\_%'
order by 1, 2;
