-- ============================================================================
-- SPECSOFT® Superior expiry FIX: expired members keep their items
-- Run AFTER supabase-membership-expiry.sql. Safe to run again.
--
-- What was wrong: when Superior ended, the expiry file hid the member's Superior
-- frame / title / theme from everyone, un-equipped them, and refused to equip
-- them again (superior_only).
--
-- What this does: adds ONE switch, membership_settings.lock_on_expiry, set to
-- FALSE (off). While it is off:
--   * nothing is hidden or un-equipped when Superior ends,
--   * members can equip the items they own, Superior or not,
--   * superior_cleanup() and superior_expire_sweep() do nothing.
-- Ownership was never deleted, so everyone who lost an item can equip it again.
--
-- To bring the old "locked after Superior ends" rule back one day:
--   update public.membership_settings set lock_on_expiry = true where id = 1;
-- ============================================================================

alter table public.membership_settings
    add column if not exists lock_on_expiry boolean not null default false;
update public.membership_settings set lock_on_expiry = false where id = 1;

-- is the expiry lock switched on?
create or replace function public.superior_lock_on()
returns boolean language sql stable security definer set search_path = public as $$
    select coalesce((select lock_on_expiry from public.membership_settings where id = 1), false);
$$;

-- an item may be worn / shown unless the lock is on AND it is a Superior item AND its owner is not Superior
create or replace function public.superior_item_live(p_item uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select not public.superior_lock_on()
        or not exists (select 1 from public.membership_items where item_id = p_item)
        or public.is_superior(p_user);
$$;

-- equip is refused only when the lock is on
create or replace function public.superior_item_blocked(p_item uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select not public.superior_item_live(p_item, p_user);
$$;

-- ---------- equip: no more superior_only unless the lock is on --------------
create or replace function public.store_equip(p_item uuid)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.store_items;
begin
    if uid is null then raise exception 'not_signed_in'; end if;
    if p_item is null then
        update public.user_equipped set frame_item = null, updated_at = now() where user_id = uid;
        return json_build_object('item', null, 'frame', null);
    end if;
    select * into it from public.store_items where id = p_item;
    if not found or it.category <> 'frame' then raise exception 'item_unavailable'; end if;
    if not exists (select 1 from public.store_purchases where user_id = uid and item_id = it.id) then raise exception 'not_owned'; end if;
    if public.superior_item_blocked(it.id, uid) then raise exception 'superior_only'; end if;
    insert into public.user_equipped (user_id, frame_item) values (uid, it.id)
    on conflict (user_id) do update set frame_item = excluded.frame_item, updated_at = now();
    return json_build_object('item', it.id, 'frame', it.frame_data);
end $$;

create or replace function public.store_equip_title(p_item uuid)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.store_items;
begin
    if uid is null then raise exception 'not_signed_in'; end if;
    if p_item is null then
        update public.user_equipped set title_item = null, updated_at = now() where user_id = uid;
        return json_build_object('item', null, 'title', null);
    end if;
    select * into it from public.store_items where id = p_item;
    if not found or it.category <> 'title' then raise exception 'item_unavailable'; end if;
    if not exists (select 1 from public.store_purchases where user_id = uid and item_id = it.id) then raise exception 'not_owned'; end if;
    if public.superior_item_blocked(it.id, uid) then raise exception 'superior_only'; end if;
    insert into public.user_equipped (user_id, title_item) values (uid, it.id)
    on conflict (user_id) do update set title_item = excluded.title_item, updated_at = now();
    return json_build_object('item', it.id, 'title', it.title_data);
end $$;

create or replace function public.store_equip_theme(p_item uuid)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.store_items;
begin
    if uid is null then raise exception 'not_signed_in'; end if;
    if p_item is null then
        update public.user_equipped set theme_item = null, updated_at = now() where user_id = uid;
        return json_build_object('item', null, 'theme', null);
    end if;
    select * into it from public.store_items where id = p_item;
    if not found or it.category <> 'theme' then raise exception 'item_unavailable'; end if;
    if not exists (select 1 from public.store_purchases where user_id = uid and item_id = it.id) then raise exception 'not_owned'; end if;
    if public.superior_item_blocked(it.id, uid) then raise exception 'superior_only'; end if;
    insert into public.user_equipped (user_id, theme_item) values (uid, it.id)
    on conflict (user_id) do update set theme_item = excluded.theme_item, updated_at = now();
    return json_build_object('item', it.id, 'theme', it.theme_data);
end $$;

-- ---------- cleanup + sweep: do nothing while the lock is off ---------------
create or replace function public.superior_cleanup()
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); e public.user_equipped; f boolean; t boolean; th boolean;
begin
    if uid is null then raise exception 'not_signed_in'; end if;
    if not public.superior_lock_on() or public.is_superior(uid) then
        return json_build_object('cleared', '[]'::json);
    end if;
    select * into e from public.user_equipped where user_id = uid for update;
    if not found then return json_build_object('cleared', '[]'::json); end if;
    f  := e.frame_item  is not null and public.is_superior_item(e.frame_item);
    t  := e.title_item  is not null and public.is_superior_item(e.title_item);
    th := e.theme_item  is not null and public.is_superior_item(e.theme_item);
    if f or t or th then
        update public.user_equipped
           set frame_item = case when f  then null else frame_item end,
               title_item = case when t  then null else title_item end,
               theme_item = case when th then null else theme_item end,
               updated_at = now()
         where user_id = uid;
    end if;
    return json_build_object('cleared', to_json(array_remove(array[case when f then 'frame' end, case when t then 'title' end, case when th then 'theme' end], null)));
end $$;

create or replace function public.superior_expire_sweep()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
    if not public.superior_lock_on() then return 0; end if;
    update public.user_equipped e
       set frame_item = case when e.frame_item is not null and public.is_superior_item(e.frame_item) then null else e.frame_item end,
           title_item = case when e.title_item is not null and public.is_superior_item(e.title_item) then null else e.title_item end,
           theme_item = case when e.theme_item is not null and public.is_superior_item(e.theme_item) then null else e.theme_item end,
           updated_at = now()
     where not public.is_superior(e.user_id)
       and ((e.frame_item is not null and public.is_superior_item(e.frame_item))
         or (e.title_item is not null and public.is_superior_item(e.title_item))
         or (e.theme_item is not null and public.is_superior_item(e.theme_item)));
    get diagnostics n = row_count;
    return n;
end $$;
revoke all on function public.superior_expire_sweep() from public, anon, authenticated;

-- ---------- permissions ------------------------------------------------------
grant execute on function public.superior_lock_on() to anon, authenticated;
grant execute on function public.superior_item_live(uuid, uuid) to anon, authenticated;
grant execute on function public.superior_item_blocked(uuid, uuid) to anon, authenticated;
grant execute on function public.superior_cleanup() to authenticated;
grant execute on function public.store_equip(uuid) to authenticated;
grant execute on function public.store_equip_title(uuid) to authenticated;
grant execute on function public.store_equip_theme(uuid) to authenticated;

notify pgrst, 'reload schema';
