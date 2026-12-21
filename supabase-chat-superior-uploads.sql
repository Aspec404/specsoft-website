-- ==========================================================================
-- SPECSOFT supabase-chat-superior-uploads.sql   (Superior chat uploads)
--   everyone ........ files up to 35 MB   (bucket "chat-attachments")
--   Superior ........ files up to 500 MB  (bucket "chat-attachments-big", resumable uploads)
-- Run ONCE in Supabase > SQL Editor, AFTER supabase-membership.sql (it needs public.is_superior). Safe to run again.
--
-- WHY A SECOND BUCKET: Supabase itself refuses a too-big file or a non-Superior upload, so nobody can skip the app
-- and upload 500 MB without Superior. (A size check inside chat_attach alone would run AFTER the upload already happened.)
--
-- IMPORTANT: 500 MB also needs the project-wide limit raised: Supabase Dashboard > Project Settings > Storage >
-- "Global file size limit". The free plan is capped at 50 MB, so 500 MB needs the Pro plan. Until then, big files
-- above the global limit are refused by Supabase and the app shows a clear message.
-- ==========================================================================

-- ---------- 1. buckets ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-attachments-big', 'chat-attachments-big', false, 524288000)           -- 500 MB
on conflict (id) do update set file_size_limit = excluded.file_size_limit, public = false;

update storage.buckets set file_size_limit = 36700160 where id = 'chat-attachments';  -- 35 MB for everyone else

-- ---------- 2. who may upload / read / delete in the big bucket (same rules as chat-attachments, plus Superior) ----------
drop policy if exists "superior upload big chat attachments" on storage.objects;
create policy "superior upload big chat attachments" on storage.objects for insert to authenticated
with check (
    bucket_id = 'chat-attachments-big'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.chat_user_is_member_in_room(((storage.foldername(name))[1])::uuid, auth.uid())
    and (storage.foldername(name))[2] = (auth.uid())::text
    and public.is_superior(auth.uid())
);

drop policy if exists "chat members read big attachments" on storage.objects;
create policy "chat members read big attachments" on storage.objects for select to authenticated
using (
    bucket_id = 'chat-attachments-big'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.chat_user_is_member_in_room(((storage.foldername(name))[1])::uuid, auth.uid())
);

drop policy if exists "users delete own big attachments" on storage.objects;
create policy "users delete own big attachments" on storage.objects for delete to authenticated
using (bucket_id = 'chat-attachments-big' and (storage.foldername(name))[2] = (auth.uid())::text);

-- ---------- 3. chat_attach: knows about the big bucket ----------
-- A big file's attachment_path starts with "big:" (that is how the app knows which bucket to open).
-- Same signature and return type as before, so this replaces the old one in place.
create or replace function public.chat_attach(p_msg uuid, p_path text, p_name text, p_type text, p_size bigint)
returns chat_messages
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
    v_msg    public.chat_messages;
    v_big    boolean := left(coalesce(p_path, ''), 4) = 'big:';
    v_key    text;
    v_prefix text;
    v_max    bigint;
    v_real   bigint;
begin
    select * into v_msg
    from public.chat_messages
    where id = p_msg and sender_id = auth.uid() and deleted_at is null and attachment_path is null;

    if v_msg.id is null then
        raise exception 'not_allowed';
    end if;

    v_key    := case when v_big then substr(p_path, 5) else p_path end;
    v_prefix := v_msg.room_id::text || '/' || auth.uid()::text || '/';

    if v_key is null or left(v_key, length(v_prefix)) <> v_prefix then
        raise exception 'not_allowed';
    end if;

    if v_big and not public.is_superior(auth.uid()) then
        raise exception 'superior_only';
    end if;

    v_max := case when v_big then 524288000 else 36700160 end;       -- 500 MB Superior, 35 MB everyone

    -- the REAL size from storage (the number the app sends can be faked)
    select nullif(o.metadata ->> 'size', '')::bigint into v_real
    from storage.objects o
    where o.bucket_id = case when v_big then 'chat-attachments-big' else 'chat-attachments' end
      and o.name = v_key;

    if v_big and v_real is null then
        raise exception 'not_allowed';                                -- a big file must really be in storage
    end if;
    if p_size is null or p_size < 0 or p_size > v_max then
        raise exception 'not_allowed';
    end if;
    if v_real is not null and v_real > v_max then
        raise exception 'not_allowed';
    end if;

    update public.chat_messages
    set attachment_path = p_path,
        attachment_name = left(coalesce(p_name, 'file'), 200),
        attachment_type = left(coalesce(p_type, 'application/octet-stream'), 100),
        attachment_size = coalesce(v_real, p_size)
    where id = p_msg
    returning * into v_msg;

    return v_msg;
end;
$function$;
