-- ============================================================================
-- SPECSOFT® Store: Themes  (equip a theme and the WHOLE site wears it; other members see it on your profile)
-- Run this ONCE in Supabase > SQL Editor, AFTER supabase-store-titles.sql (and the other store SQL files). Safe to re-run.
--
--   THEME  an item with category 'theme' and theme_data like
--          {"v":1,"name":"Neon Tokyo","mode":"dark","bg":"#07060f","card":"#100d1f","text":"#f4f0ff","accent":"#ff4fd8",
--           "bgFill":"gradient","bgColors":["#0b0620","#1b0b3a"],"bgAngle":135,"bgFlow":18,"bgfx":["stars","grid"],
--           "glow":55,"cardStyle":"glass","radius":14,"headFont":"orbitron","headFill":"gradient","headColors":["#ff4fd8","#22d3ee"]}
--   Buy it, equip it, and spec-themes.js restyles every page for you. Profile pages show it to visitors.
--   The two old placeholder themes (Midnight, Paper) are converted into real themes (same name, price and owners).
--   The 'theme' category already exists in store_items_category_check, so that constraint is not touched here.
-- ============================================================================

alter table public.store_items add column if not exists theme_data jsonb;

-- ---------- validator: structure + whitelists + number ranges (the site clamps again when it paints) ----------
create or replace function public.store_theme_ok(f jsonb)
returns boolean language plpgsql immutable as $$
declare
    k text; c jsonb; s text; r record;
    fonts text[] := array['sans','rounded','serif','classic','display','mono','script','comic','engrave','orbitron','audiowide','righteous','bungee','bebas','pixel','vt323','cinzel','playfair','gothic','creepster','pacifico','lobster','caveat','marker','fredoka'];
    fxs   text[] := array['stars','grid','dots','scanlines','vignette','aurora','noise','pulse','sweep','bokeh'];
begin
    if f is null or jsonb_typeof(f) <> 'object' then return false; end if;
    if pg_column_size(f) > 4000 then return false; end if;
    if (f->>'v') is distinct from '1' then return false; end if;

    s := coalesce(f->>'name', '');
    if char_length(btrim(s)) not between 1 and 24 then return false; end if;
    if s ~ '[<>]' or s ~ '[[:cntrl:]]' then return false; end if;

    if (f->>'mode') is not null and (f->>'mode') not in ('dark','light') then return false; end if;
    if (f->>'bgFill') is not null and (f->>'bgFill') not in ('solid','gradient') then return false; end if;
    if (f->>'cardStyle') is not null and (f->>'cardStyle') not in ('solid','glass','outline','neon') then return false; end if;
    if (f->>'headFill') is not null and (f->>'headFill') not in ('solid','gradient') then return false; end if;
    if (f->>'headEffect') is not null and (f->>'headEffect') not in ('none','glow','neon','shimmer','rainbow','pulse') then return false; end if;
    if (f->>'headFont') is not null and not ((f->>'headFont') = any (fonts)) then return false; end if;
    if (f->>'bodyFont') is not null and not ((f->>'bodyFont') = any (fonts)) then return false; end if;

    -- required colors
    foreach k in array array['bg','card','text','accent'] loop
        if (f->>k) is null or (f->>k) !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
    end loop;
    -- optional colors (JSON null is fine)
    foreach k in array array['muted','border','accent2'] loop
        if (f->>k) is not null and (f->>k) !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
    end loop;

    -- color lists
    foreach k in array array['bgColors','headColors'] loop
        if f->k is not null and jsonb_typeof(f->k) <> 'null' then
            if jsonb_typeof(f->k) <> 'array' or jsonb_array_length(f->k) not between 1 and 4 then return false; end if;
            for c in select * from jsonb_array_elements(f->k) loop
                if jsonb_typeof(c) <> 'string' or (c #>> '{}') !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
            end loop;
        end if;
    end loop;

    -- background effects: up to 3, from the list
    if f->'bgfx' is not null and jsonb_typeof(f->'bgfx') <> 'null' then
        if jsonb_typeof(f->'bgfx') <> 'array' or jsonb_array_length(f->'bgfx') > 3 then return false; end if;
        for c in select * from jsonb_array_elements(f->'bgfx') loop
            if jsonb_typeof(c) <> 'string' or not ((c #>> '{}') = any (fxs)) then return false; end if;
        end loop;
    end if;

    -- numbers
    for r in select * from (values
        ('bgAngle', 0::numeric, 360::numeric), ('bgFlow', 0, 60), ('fxStrength', 0, 100), ('fxSpeed', 0.5, 30),
        ('glow', 0, 100), ('radius', 0, 28), ('headWeight', 400, 900), ('headFlow', 0, 12)
    ) as v(k, lo, hi) loop
        if f->r.k is not null and jsonb_typeof(f->r.k) <> 'null' then
            if jsonb_typeof(f->r.k) <> 'number' or (f->>r.k)::numeric not between r.lo and r.hi then return false; end if;
        end if;
    end loop;
    return true;
end $$;

-- ---------- convert the old placeholder themes into real ones (before the rule is added) ----------
alter table public.store_items drop constraint if exists store_items_theme_rules;

update public.store_items set per_user_limit = 1, theme_data = '{"v":1,"name":"Midnight","mode":"dark","bg":"#050816","card":"#0b1226","text":"#e6ecff","muted":"#8d9bc7","border":"#1b2748","accent":"#6ea8ff","accent2":"#a78bfa","bgFill":"gradient","bgColors":["#050816","#0a1330","#050816"],"bgAngle":180,"bgFlow":0,"bgfx":["stars","pulse"],"fxStrength":55,"fxSpeed":6,"glow":28,"cardStyle":"solid","radius":14,"headFont":"sans","bodyFont":"sans","headWeight":700,"headFill":"solid","headColors":["#6ea8ff","#a78bfa"],"headFlow":0,"headEffect":"glow"}'::jsonb
 where category = 'theme' and theme_data is null and name = 'Midnight theme';
update public.store_items set per_user_limit = 1, theme_data = '{"v":1,"name":"Paper","mode":"light","bg":"#f6f4ef","card":"#fffdf8","text":"#1c1b18","muted":"#6b675d","border":"#e3ded2","accent":"#2f6fed","accent2":"#2f6fed","bgFill":"solid","bgColors":["#f6f4ef","#fffdf8"],"bgAngle":135,"bgFlow":0,"bgfx":["noise"],"fxStrength":30,"fxSpeed":8,"glow":0,"cardStyle":"solid","radius":10,"headFont":"playfair","bodyFont":"sans","headWeight":700,"headFill":"solid","headColors":["#2f6fed","#2f6fed"],"headFlow":0,"headEffect":"none"}'::jsonb
 where category = 'theme' and theme_data is null and name = 'Paper theme';
-- any other theme item that never had a design: a plain Midnight look under its own name
update public.store_items i set per_user_limit = 1, theme_data = '{"v":1,"name":"Midnight","mode":"dark","bg":"#050816","card":"#0b1226","text":"#e6ecff","muted":"#8d9bc7","border":"#1b2748","accent":"#6ea8ff","accent2":"#a78bfa","bgFill":"gradient","bgColors":["#050816","#0a1330","#050816"],"bgAngle":180,"bgFlow":0,"bgfx":["stars","pulse"],"fxStrength":55,"fxSpeed":6,"glow":28,"cardStyle":"solid","radius":14,"headFont":"sans","bodyFont":"sans","headWeight":700,"headFill":"solid","headColors":["#6ea8ff","#a78bfa"],"headFlow":0,"headEffect":"glow"}'::jsonb || jsonb_build_object('name', left(btrim(i.name), 24))
 where i.category = 'theme' and i.theme_data is null;

alter table public.store_items add constraint store_items_theme_rules
    check (category <> 'theme' or (public.store_theme_ok(theme_data) and per_user_limit = 1));

-- ---------- equipping ---------------------------------------------------------------
alter table public.user_equipped add column if not exists theme_item uuid references public.store_items(id) on delete set null;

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
    insert into public.user_equipped (user_id, theme_item) values (uid, it.id)
    on conflict (user_id) do update set theme_item = excluded.theme_item, updated_at = now();
    return json_build_object('item', it.id, 'theme', it.theme_data);
end $$;

-- the theme YOU wear (every page asks this once, then caches it on the device)
create or replace function public.my_theme()
returns jsonb language sql stable security definer set search_path = public as $$
    select i.theme_data
      from public.user_equipped e
      join public.store_items i on i.id = e.theme_item
     where e.user_id = auth.uid() and i.category = 'theme' and i.theme_data is not null;
$$;

-- what profile pages use to show another member's theme (public info: only a cosmetic style)
create or replace function public.themes_for(p_ids uuid[])
returns table (user_id uuid, theme_data jsonb)
language sql stable security definer set search_path = public as $$
    select e.user_id, i.theme_data
      from public.user_equipped e
      join public.store_items i on i.id = e.theme_item
     where e.user_id = any (p_ids[1:200]) and i.category = 'theme' and i.theme_data is not null;
$$;

grant execute on function public.store_equip_theme(uuid) to authenticated;
grant execute on function public.my_theme() to authenticated;
grant execute on function public.themes_for(uuid[]) to anon, authenticated;

-- ---------- starter themes (each one is only added if no theme with that name exists) ----------------
insert into public.store_items (name, description, category, rarity, price, emoji, theme_data, per_user_limit, in_rotation, sort)
select v.name, v.descr, 'theme', v.rarity, v.price, v.emoji, v.data, 1, v.rot, v.sort
from (values
    ('Neon Tokyo', 'Pink and cyan neon over a drifting starfield, glass cards and glowing HUD headings.', 'epic', 420, '🌃', '{"v":1,"name":"Neon Tokyo","mode":"dark","bg":"#07060f","card":"#100d1f","text":"#f4f0ff","muted":"#a79cc9","border":"#2a2150","accent":"#ff4fd8","accent2":"#22d3ee","bgFill":"gradient","bgColors":["#0b0620","#1b0b3a","#07243a"],"bgAngle":135,"bgFlow":18,"bgfx":["stars","grid","vignette"],"fxStrength":60,"fxSpeed":8,"glow":55,"cardStyle":"glass","radius":14,"headFont":"orbitron","bodyFont":"sans","headWeight":700,"headFill":"gradient","headColors":["#ff4fd8","#22d3ee"],"headFlow":5,"headEffect":"glow"}'::jsonb, true, 300),
    ('Aurora Night', 'Northern lights that slowly move behind the whole site, with flowing gradient headings.', 'legendary', 650, '🌌', '{"v":1,"name":"Aurora Night","mode":"dark","bg":"#050b14","card":"#0b1624","text":"#e8f4ff","muted":"#8fb1cc","border":"#173049","accent":"#34d399","accent2":"#a78bfa","bgFill":"gradient","bgColors":["#050b14","#0a1f33","#14102e"],"bgAngle":160,"bgFlow":24,"bgfx":["aurora","stars"],"fxStrength":70,"fxSpeed":9,"glow":40,"cardStyle":"glass","radius":16,"headFont":"rounded","bodyFont":"sans","headWeight":700,"headFill":"gradient","headColors":["#34d399","#22d3ee","#a78bfa"],"headFlow":6,"headEffect":"none"}'::jsonb, true, 310),
    ('Sunset Vapor', 'A moving sunset gradient with a light sweep, floating bokeh and shimmering headings.', 'epic', 380, '🌅', '{"v":1,"name":"Sunset Vapor","mode":"dark","bg":"#140826","card":"#210f3d","text":"#fff1f7","muted":"#d8a7c9","border":"#4a2260","accent":"#ff7ab8","accent2":"#ffb347","bgFill":"gradient","bgColors":["#1b0a35","#4a1450","#a02c5c","#ff7a45"],"bgAngle":200,"bgFlow":20,"bgfx":["sweep","bokeh"],"fxStrength":55,"fxSpeed":7,"glow":45,"cardStyle":"glass","radius":18,"headFont":"righteous","bodyFont":"rounded","headWeight":700,"headFill":"gradient","headColors":["#ffb347","#ff7ab8"],"headFlow":4,"headEffect":"shimmer"}'::jsonb, false, 320),
    ('Terminal Green', 'Old-terminal green with scan lines, a neon edge on every card and a pixel-style heading font.', 'rare', 260, '💻', '{"v":1,"name":"Terminal Green","mode":"dark","bg":"#020a04","card":"#06140a","text":"#b9ffcb","muted":"#5fae78","border":"#0f3a1c","accent":"#39ff7a","accent2":"#c6ff3d","bgFill":"solid","bgColors":["#020a04","#06140a"],"bgAngle":135,"bgFlow":0,"bgfx":["scanlines","grid","vignette"],"fxStrength":50,"fxSpeed":10,"glow":60,"cardStyle":"neon","radius":4,"headFont":"vt323","bodyFont":"mono","headWeight":700,"headFill":"solid","headColors":["#39ff7a","#c6ff3d"],"headFlow":0,"headEffect":"neon"}'::jsonb, false, 330),
    ('Sakura Paper', 'A soft light theme in blush pink with a slow warm gradient and floating petals of light.', 'rare', 240, '🌸', '{"v":1,"name":"Sakura Paper","mode":"light","bg":"#fff5f8","card":"#ffffff","text":"#3a1f2b","muted":"#9b6b7d","border":"#f4cfdc","accent":"#e8588c","accent2":"#f59e0b","bgFill":"gradient","bgColors":["#fff5f8","#ffe3ee","#fff0d9"],"bgAngle":140,"bgFlow":26,"bgfx":["bokeh","dots"],"fxStrength":45,"fxSpeed":9,"glow":22,"cardStyle":"solid","radius":20,"headFont":"fredoka","bodyFont":"rounded","headWeight":700,"headFill":"gradient","headColors":["#e8588c","#f59e0b"],"headFlow":5,"headEffect":"none"}'::jsonb, true, 340)
) as v(name, descr, rarity, price, emoji, data, rot, sort)
where not exists (select 1 from public.store_items x where x.category = 'theme' and x.name = v.name);
