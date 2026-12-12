-- Fixes frames, titles and themes showing up as plain "Items" (or missing) in your inventory.
-- Cause: items that are switched off in the store are hidden from normal members, so the
-- profile could not read them even though the member owns them. This returns YOUR items only.
-- Run once. Safe to re-run.
create or replace function public.my_owned_items()
returns json language sql stable security definer set search_path = public as $$
    select coalesce(json_agg(to_json(i)), '[]'::json)
      from public.store_items i
     where auth.uid() is not null
       and exists (select 1 from public.store_purchases p where p.user_id = auth.uid() and p.item_id = i.id);
$$;
grant execute on function public.my_owned_items() to authenticated;
notify pgrst, 'reload schema';
