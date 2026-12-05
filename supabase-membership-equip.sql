-- ============================================================================
-- SPECSOFT® Superior equip popup (Phase 4)
-- Run AFTER supabase-membership.sql, supabase-membership-rewards.sql and
-- supabase-store.sql. Safe to run again.
--
-- Returns the Superior items (the ones staff listed in the Store Manager's
-- "Superior items" panel) that the signed-in member OWNS, whether the item is
-- on sale or switched off. Only for active Superior members. The welcome popup
-- uses it to offer "Equip your Superior title, frame and theme".
-- ============================================================================
create or replace function public.superior_equip_items()
returns json language sql stable security definer set search_path = public as $$
    select coalesce(json_agg(json_build_object('id', i.id, 'name', i.name, 'category', i.category)), '[]'::json)
      from public.membership_items mi
      join public.store_items i on i.id = mi.item_id
     where public.is_superior(auth.uid())
       and exists (select 1 from public.store_purchases p where p.user_id = auth.uid() and p.item_id = i.id);
$$;

grant execute on function public.superior_equip_items() to authenticated;

notify pgrst, 'reload schema';
