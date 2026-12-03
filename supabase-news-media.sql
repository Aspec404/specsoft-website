-- ==========================================================================
-- SPECSOFT(R) NEWS, Batch 3: thumbnail + banner images
--
-- RUN ORDER: supabase-admin.sql, then supabase-news.sql, then THIS file.
-- HOW TO RUN: Supabase dashboard > SQL Editor > New query > paste ALL > Run.
-- Safe to run more than once.
--
-- WHAT IT DOES
--   1. Makes a public storage bucket "news-media" (images only, 5 MB max each).
--      Anyone can VIEW the images by their link. Nobody can list the bucket.
--   2. Only staff (admin level or higher) with an UNLOCKED console can upload,
--      and only into the news/ folder. The check runs in the database.
--   3. Upgrades admin_news_save so a post can carry a thumbnail and a banner.
--      Only links that point at this bucket are accepted, never outside sites.
-- ==========================================================================

-- 1) BUCKET -----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news-media', 'news-media', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) WHO MAY UPLOAD ---------------------------------------------------------
create or replace function public.news_can_upload()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
     and public.staff_rank(auth.uid()) >= 2
     and public.admin_unlocked(auth.uid());
$$;

drop policy if exists "staff upload news media" on storage.objects;
create policy "staff upload news media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'news-media' and name like 'news/%' and public.news_can_upload());

-- 3) SAVE FUNCTION WITH IMAGES ---------------------------------------------
drop function if exists public.admin_news_save(uuid, text, text, text, text[], boolean);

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

  -- images: only keys that were sent are touched; null or empty removes the image
  foreach v_key in array array['thumb', 'banner'] loop
    if v_in ? v_key then
      v_val := nullif(btrim(coalesce(v_in ->> v_key, '')), '');
      if v_val is not null and (char_length(v_val) > 300 or v_val !~ v_re) then
        return public.admin_fail('news_save', null, null, 'bad_image');
      end if;
      v_new := v_new || jsonb_build_object(v_key, v_val);
    end if;
  end loop;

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
    where n.nspname = 'public' and p.proname in ('admin_news_save', 'news_can_upload')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
