-- General events (hangouts etc.). Run once, AFTER supabase-admin.sql
create table if not exists public.general_events (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 80),
  about      text not null default '' check (char_length(about) <= 500),
  place      text not null default 'SPECSOFT' check (char_length(place) between 1 and 60),
  starts_at  timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.general_events enable row level security;
drop policy if exists "general events are public" on public.general_events;
create policy "general events are public" on public.general_events for select using (true);
grant select on public.general_events to anon, authenticated;
-- no write policies: only the staff functions below can change rows

create or replace function public.admin_gevent_save(p_id uuid, p_title text, p_about text, p_place text, p_starts timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_err text; v_id uuid := p_id;
begin
  v_err := public.admin_gate('admin', 'gevent_save');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  if v_id is null then
    insert into public.general_events (title, about, place, starts_at)
    values (trim(p_title), coalesce(trim(p_about), ''), trim(p_place), p_starts) returning id into v_id;
  else
    update public.general_events set title = trim(p_title), about = coalesce(trim(p_about), ''), place = trim(p_place), starts_at = p_starts where id = v_id;
  end if;
  perform public.admin_log('gevent_save', null, p_title, true, null, null, jsonb_build_object('event', v_id));
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.admin_gevent_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_err text;
begin
  v_err := public.admin_gate('admin', 'gevent_delete');
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  delete from public.general_events where id = p_id;
  perform public.admin_log('gevent_delete', null, null, true, null, null, jsonb_build_object('event', p_id));
  return jsonb_build_object('ok', true);
end; $$;

revoke all on function public.admin_gevent_save(uuid, text, text, text, timestamptz), public.admin_gevent_delete(uuid) from public, anon;
grant execute on function public.admin_gevent_save(uuid, text, text, text, timestamptz), public.admin_gevent_delete(uuid) to authenticated;
