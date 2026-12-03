-- ==========================================================================
-- SPECSOFT(R) NEWS (Batch 1)
--
-- RUN ORDER: supabase-admin.sql FIRST (this uses its staff + unlock checks), then this file.
-- HOW TO RUN: Supabase dashboard > SQL Editor > New query > paste ALL > Run.
-- Safe to run more than once.
--
-- WHO CAN DO WHAT
--   Everyone (even signed out) can READ published news. Nothing else.
--   Writing goes only through the admin_news_* functions below, which check on the
--   server that you are staff (admin level or higher) and unlocked your console.
--   Every save / delete / publish lands in the audit log.
-- ==========================================================================

-- 1) TABLE ------------------------------------------------------------------
create table if not exists public.news (
  id           uuid primary key default gen_random_uuid(),
  type         text not null default 'billboard' check (type in ('popout', 'billboard', 'both')),
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  message      text not null default '' check (char_length(message) <= 4000),
  pages        text[] not null default array['index', 'community']
                 check (cardinality(pages) > 0 and pages <@ array['index', 'community']),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  extra        jsonb not null default '{}'::jsonb,   -- room for thumbnail, banner, icon, attachments later
  published_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists news_pub_idx on public.news (status, published_at desc);

alter table public.news enable row level security;

drop policy if exists "published news is public" on public.news;
create policy "published news is public" on public.news for select using (status = 'published');

revoke all on public.news from anon, authenticated;
grant select on public.news to anon, authenticated;


-- 2) ADMIN FUNCTIONS --------------------------------------------------------
create or replace function public.admin_news_list()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_err text;
begin
  v_err := public.admin_gate('admin', 'news_list');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;

  return jsonb_build_object('ok', true, 'items', coalesce((
    select jsonb_agg(
      to_jsonb(n) || jsonb_build_object('author', (select p.username from public.profiles p where p.id = n.created_by))
      order by n.created_at desc)
    from public.news n
  ), '[]'::jsonb));
end;
$$;

create or replace function public.admin_news_save(
  p_id uuid, p_type text, p_title text, p_message text, p_pages text[], p_publish boolean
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
     or not (v_pages <@ array['index', 'community']) then
    return public.admin_fail('news_save', null, null, 'bad_input');
  end if;

  if p_id is null then
    insert into public.news (type, title, message, pages, status, published_at, created_by)
    values (p_type, btrim(p_title), coalesce(p_message, ''), v_pages, v_status,
            case when v_status = 'published' then now() end, auth.uid())
    returning id into v_id;
  else
    select to_jsonb(n) into v_before from public.news n where n.id = p_id;
    if v_before is null then return public.admin_fail('news_save', null, null, 'not_found'); end if;

    update public.news
       set type = p_type, title = btrim(p_title), message = coalesce(p_message, ''), pages = v_pages,
           status = v_status,
           published_at = case
             when v_status = 'published' and status <> 'published' then now()   -- (re)publishing counts as new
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

create or replace function public.admin_news_set_status(p_id uuid, p_publish boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_err text;
  v_before jsonb;
  v_after jsonb;
  v_status text := case when coalesce(p_publish, false) then 'published' else 'draft' end;
begin
  v_err := public.admin_gate('admin', 'news_save');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;

  select to_jsonb(n) into v_before from public.news n where n.id = p_id;
  if v_before is null then return public.admin_fail('news_save', null, null, 'not_found'); end if;

  update public.news
     set status = v_status,
         published_at = case
           when v_status = 'published' and status <> 'published' then now()
           when v_status = 'published' then published_at
           else null end,
         updated_at = now()
   where id = p_id;

  select to_jsonb(n) into v_after from public.news n where n.id = p_id;
  perform public.admin_log('news_save', null, null, true, v_before, v_after, null, 'news', p_id::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_news_delete(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_err text;
  v_before jsonb;
begin
  v_err := public.admin_gate('admin', 'news_delete');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;

  select to_jsonb(n) into v_before from public.news n where n.id = p_id;
  if v_before is null then return public.admin_fail('news_delete', null, null, 'not_found'); end if;

  delete from public.news where id = p_id;
  perform public.admin_log('news_delete', null, null, true, v_before, null, null, 'news', p_id::text);
  return jsonb_build_object('ok', true);
end;
$$;


-- 3) WHO CAN CALL WHAT (signed-in only; the function itself then checks staff + unlock)
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('admin_news_list', 'admin_news_save', 'admin_news_set_status', 'admin_news_delete')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
