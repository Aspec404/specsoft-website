-- ==========================================================================
-- SPECSOFT(R) NEWS, Batch 4: attachments (images, GIFs, videos, files)
--
-- RUN ORDER: supabase-admin.sql, supabase-news.sql, supabase-news-media.sql, then THIS file.
-- HOW TO RUN: Supabase dashboard > SQL Editor > New query > paste ALL > Run.
-- Safe to run more than once.
--
-- WHAT IT DOES
--   1. Makes a public bucket "news-attachments" (25 MB per file). Allowed types only:
--      png / jpg / webp / gif, mp4 / webm, pdf, zip, txt, csv, docx, xlsx, pptx.
--      Web pages (html), scripts and svg are NOT allowed, so nothing here can run code.
--   2. Only unlocked staff (admin or higher) can upload, into the news/ folder.
--   3. Upgrades admin_news_save so a post can hold up to 8 attachments. Every attachment
--      is re-checked here: link must point at this bucket, type must be on the list,
--      size must fit. Anything else is refused.
--
-- NOTE: Supabase's free plan caps a single upload at 50 MB overall, so 25 MB is safe.
-- ==========================================================================

-- 1) BUCKET -----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news-attachments', 'news-attachments', true, 26214400, array[
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm',
  'application/pdf', 'application/zip', 'text/plain', 'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) WHO MAY UPLOAD (news_can_upload() comes from supabase-news-media.sql) ----
drop policy if exists "staff upload news attachments" on storage.objects;
create policy "staff upload news attachments" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'news-attachments' and name like 'news/%' and public.news_can_upload());

-- 3) SAVE FUNCTION WITH ATTACHMENTS ------------------------------------------
create or replace function public.admin_news_save(
  p_id uuid, p_type text, p_title text, p_message text, p_pages text[], p_publish boolean,
  p_extra jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_err text;
  v_before jsonb;
  v_after jsonb;
  v_id uuid;
  v_pages text[] := coalesce(p_pages, '{}');
  v_status text := case when coalesce(p_publish, false) then 'published' else 'draft' end;
  v_in jsonb := coalesce(p_extra, '{}'::jsonb);
  v_new jsonb := '{}'::jsonb;
  v_key text;
  v_val text;
  v_re text := '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/news-media/[A-Za-z0-9._/-]+$';
  v_re_att text := '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/news-attachments/[A-Za-z0-9._/-]+$';
  v_mimes text[] := array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm',
    'application/pdf', 'application/zip', 'text/plain', 'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'];
  v_att jsonb;
  v_item jsonb;
  v_url text;
  v_kind text;
  v_mime text;
  v_name text;
  v_size bigint;
begin
  v_err := public.admin_gate('admin', 'news_save');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;

  if char_length(btrim(coalesce(p_title, ''))) < 1 then
    return public.admin_fail('news_save', null, null, 'title_required');
  end if;
  if coalesce(p_type, '') not in ('popout', 'billboard', 'both')
     or char_length(btrim(p_title)) > 120
     or char_length(coalesce(p_message, '')) > 4000
     or cardinality(v_pages) = 0
     or not (v_pages <@ array['index', 'community'])
     or jsonb_typeof(v_in) <> 'object' then
    return public.admin_fail('news_save', null, null, 'bad_input');
  end if;

  -- thumbnail + banner: only keys that were sent are touched; null removes
  foreach v_key in array array['thumb', 'banner'] loop
    if v_in ? v_key then
      v_val := nullif(btrim(coalesce(v_in ->> v_key, '')), '');
      if v_val is not null and (char_length(v_val) > 300 or v_val !~ v_re) then
        return public.admin_fail('news_save', null, null, 'bad_image');
      end if;
      v_new := v_new || jsonb_build_object(v_key, v_val);
    end if;
  end loop;

  -- attachments: rebuilt from scratch, so unknown keys never survive
  if v_in ? 'attachments' then
    if jsonb_typeof(v_in -> 'attachments') <> 'array' or jsonb_array_length(v_in -> 'attachments') > 8 then
      return public.admin_fail('news_save', null, null, 'bad_attachment');
    end if;
    v_att := '[]'::jsonb;
    for v_item in select value from jsonb_array_elements(v_in -> 'attachments') loop
      if jsonb_typeof(v_item) <> 'object' then
        return public.admin_fail('news_save', null, null, 'bad_attachment');
      end if;
      v_url  := v_item ->> 'url';
      v_kind := v_item ->> 'kind';
      v_mime := v_item ->> 'mime';
      v_name := left(btrim(regexp_replace(coalesce(v_item ->> 'name', ''), '[[:cntrl:]]', '', 'g')), 120);
      v_size := case when (v_item ->> 'size') ~ '^[0-9]{1,9}$' then (v_item ->> 'size')::bigint else null end;

      if v_url is null or char_length(v_url) > 300 or v_url !~ v_re_att
         or coalesce(v_kind, '') not in ('image', 'video', 'file')
         or v_mime is null or not (v_mime = any (v_mimes))
         or v_name = ''
         or v_size is null or v_size > 26214400
         or (v_kind = 'image' and v_mime not like 'image/%')
         or (v_kind = 'video' and v_mime not like 'video/%')
         or (v_kind = 'file' and (v_mime like 'image/%' or v_mime like 'video/%')) then
        return public.admin_fail('news_save', null, null, 'bad_attachment');
      end if;

      v_att := v_att || jsonb_build_array(jsonb_build_object(
        'url', v_url, 'name', v_name, 'kind', v_kind, 'mime', v_mime, 'size', v_size));
    end loop;
    v_new := v_new || jsonb_build_object('attachments', v_att);
  end if;

  if p_id is null then
    insert into public.news (type, title, message, pages, status, extra, published_at, created_by)
    values (p_type, btrim(p_title), coalesce(p_message, ''), v_pages, v_status, jsonb_strip_nulls(v_new),
            case when v_status = 'published' then now() end, auth.uid())
    returning id into v_id;
  else
    select to_jsonb(n) into v_before from public.news n where n.id = p_id;
    if v_before is null then return public.admin_fail('news_save', null, null, 'not_found'); end if;

    update public.news
       set type = p_type, title = btrim(p_title), message = coalesce(p_message, ''), pages = v_pages,
           status = v_status,
           extra = jsonb_strip_nulls(extra || v_new),
           published_at = case
             when v_status = 'published' and status <> 'published' then now()
             when v_status = 'published' then published_at
             else null end,
           updated_at = now()
     where id = p_id;
    v_id := p_id;
  end if;

  select to_jsonb(n) into v_after from public.news n where n.id = v_id;
  perform public.admin_log('news_save', null, null, true, v_before, v_after, null, 'news', v_id::text);
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- 4) WHO CAN CALL WHAT
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'admin_news_save'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
