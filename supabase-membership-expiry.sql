-- ============================================================================
-- SPECSOFT® Superior items stop working when Superior ends (Phase 5)
-- Run AFTER supabase-membership.sql, supabase-membership-rewards.sql,
-- supabase-membership-equip.sql, supabase-store-frames.sql, supabase-store-titles.sql
-- and supabase-store-themes.sql. Safe to run again.
--
-- The rule: an item listed in membership_items (the Store Manager's "Superior items"
-- panel) only WORKS while its owner is Superior.
--   * Ownership is kept. The item is just locked, so renewing Superior brings it back.
--   * equip functions refuse a Superior item unless the member is Superior right now.
--   * frames_for / titles_for / themes_for / my_theme skip a Superior item whose owner
--     is no longer Superior, so nobody sees an expired member's gold frame or title,
--     and the member's own theme turns off. This works the moment Superior ends.
--   * superior_cleanup() un-equips the leftovers for the signed-in member (the site
--     calls it when it notices Superior is over).
--   * superior_expire_sweep() does the same for everybody at once (optional, see bottom).
-- ============================================================================

-- ---------- helpers ----------------------------------------------------------
create or replace function public.is_superior_item(p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (select 1 from public.membership_items where item_id = p_item);
$$;

-- an item may be worn / shown when it is a normal item, or when its owner is Superior
create or replace function public.superior_item_live(p_item uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select not exists (select 1 from public.membership_items where item_id = p_item)
        or public.is_superior(p_user);
$$;

-- ids of the Superior items (only ids, nothing private). The store page uses it to show "Superior only".
create or replace function public.superior_item_ids()
returns json language sql stable security definer set search_path = public as $$
    select coalesce(json_agg(item_id), '[]'::json) from public.membership_items;
$$;

-- Superior items YOU own (also the ones switched off in the store). Expired members still see them, locked.
create or replace function public.superior_owned_items()
returns json language sql stable security definer set search_path = public as $$
    select coalesce(json_agg(to_json(i)), '[]'::json)
      from public.membership_items mi
      join public.store_items i on i.id = mi.item_id
     where auth.uid() is not null
       and exists (select 1 from public.store_purchases p where p.user_id = auth.uid() and p.item_id = i.id);
$$;

-- ---------- equip: refuse Superior items unless Superior --------------------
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
    if public.is_superior_item(it.id) and not public.is_superior(uid) then raise exception 'superior_only'; end if;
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
    if public.is_superior_item(it.id) and not public.is_superior(uid) then raise exception 'superior_only'; end if;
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
    if public.is_superior_item(it.id) and not public.is_superior(uid) then raise exception 'superior_only'; end if;
    insert into public.user_equipped (user_id, theme_item) values (uid, it.id)
    on conflict (user_id) do update set theme_item = excluded.theme_item, updated_at = now();
    return json_build_object('item', it.id, 'theme', it.theme_data);
end $$;

-- ---------- what everyone sees: expired Superior items disappear ------------
create or replace function public.frames_for(p_ids uuid[])
returns table (user_id uuid, frame_data jsonb)
language sql stable security definer set search_path = public as $$
    select e.user_id, i.frame_data
      from public.user_equipped e
      join public.store_items i on i.id = e.frame_item
     where e.user_id = any (p_ids[1:200]) and i.category = 'frame' and i.frame_data is not null
       and public.superior_item_live(i.id, e.user_id);
$$;

create or replace function public.titles_for(p_ids uuid[])
returns table (user_id uuid, title_data jsonb)
language sql stable security definer set search_path = public as $$
    select e.user_id, i.title_data
      from public.user_equipped e
      join public.store_items i on i.id = e.title_item
     where e.user_id = any (p_ids[1:200]) and i.category = 'title' and i.title_data is not null
       and public.superior_item_live(i.id, e.user_id);
$$;

create or replace function public.themes_for(p_ids uuid[])
returns table (user_id uuid, theme_data jsonb)
language sql stable security definer set search_path = public as $$
    select e.user_id, i.theme_data
      from public.user_equipped e
      join public.store_items i on i.id = e.theme_item
     where e.user_id = any (p_ids[1:200]) and i.category = 'theme' and i.theme_data is not null
       and public.superior_item_live(i.id, e.user_id);
$$;

create or replace function public.my_theme()
returns jsonb language sql stable security definer set search_path = public as $$
    select i.theme_data
      from public.user_equipped e
      join public.store_items i on i.id = e.theme_item
     where e.user_id = auth.uid() and i.category = 'theme' and i.theme_data is not null
       and public.superior_item_live(i.id, e.user_id);
$$;

-- ---------- clean up: take the Superior items off a member whose Superior ended ----------
-- Only touches the signed-in member. Does nothing while Superior is active.
create or replace function public.superior_cleanup()
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); e public.user_equipped; f boolean; t boolean; th boolean;
begin
    if uid is null then raise exception 'not_signed_in'; end if;
    if public.is_superior(uid) then return json_build_object('cleared', '[]'::json); end if;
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

-- same thing for EVERY expired member at once (for a schedule, see below). Not callable from the site.
create or replace function public.superior_expire_sweep()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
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
grant execute on function public.is_superior_item(uuid) to anon, authenticated;
grant execute on function public.superior_item_live(uuid, uuid) to anon, authenticated;
grant execute on function public.superior_item_ids() to anon, authenticated;
grant execute on function public.superior_owned_items() to authenticated;
grant execute on function public.superior_cleanup() to authenticated;
grant execute on function public.store_equip(uuid) to authenticated;
grant execute on function public.store_equip_title(uuid) to authenticated;
grant execute on function public.store_equip_theme(uuid) to authenticated;
grant execute on function public.frames_for(uuid[]) to anon, authenticated;
grant execute on function public.titles_for(uuid[]) to anon, authenticated;
grant execute on function public.themes_for(uuid[]) to anon, authenticated;
grant execute on function public.my_theme() to authenticated;

-- ---------- one-time cleanup of everybody who is already expired ----------------
select public.superior_expire_sweep() as members_cleaned;

-- ---------- OPTIONAL: run the sweep every hour (Supabase > Database > Extensions > enable pg_cron first) ----------
-- select cron.schedule('superior-expire-sweep', '0 * * * *', $$select public.superior_expire_sweep()$$);

notify pgrst, 'reload schema';
