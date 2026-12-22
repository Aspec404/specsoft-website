-- SPECSOFT® Spectra credits: 100 per 7-hour window (200 for Superior). Safe to run again.
-- The window starts with the first message and resets 7 hours later.
create table if not exists public.spectra_windows (
    user_id    uuid primary key references auth.users(id) on delete cascade,
    used       int not null default 0,
    started_at timestamptz not null default now()
);
alter table public.spectra_windows enable row level security;   -- no policies: functions only

create or replace function public.spectra_window_use(p_user uuid, p_cost int, p_limit int)
returns json language plpgsql security definer set search_path = public as $$
declare w public.spectra_windows; ok boolean;
begin
    insert into public.spectra_windows (user_id) values (p_user) on conflict do nothing;
    select * into w from public.spectra_windows where user_id = p_user for update;
    -- an expired or never-used window starts fresh
    if w.started_at + interval '7 hours' <= now() or w.used = 0 then
        w.used := 0; w.started_at := now();
    end if;
    ok := w.used + greatest(p_cost, 0) <= p_limit;
    if ok then w.used := w.used + greatest(p_cost, 0); end if;
    update public.spectra_windows set used = w.used, started_at = w.started_at where user_id = p_user;
    return json_build_object('ok', ok, 'used', w.used, 'left', greatest(p_limit - w.used, 0),
        'resets_at', case when w.used > 0 then w.started_at + interval '7 hours' end);
end $$;

create or replace function public.spectra_window_refund(p_user uuid, p_cost int)
returns void language sql security definer set search_path = public as $$
    update public.spectra_windows set used = greatest(used - greatest(p_cost, 0), 0) where user_id = p_user;
$$;

-- only the edge function (service role) may call these
revoke execute on function public.spectra_window_use(uuid, int, int) from public, anon, authenticated;
revoke execute on function public.spectra_window_refund(uuid, int) from public, anon, authenticated;
grant execute on function public.spectra_window_use(uuid, int, int) to service_role;
grant execute on function public.spectra_window_refund(uuid, int) to service_role;

notify pgrst, 'reload schema';
