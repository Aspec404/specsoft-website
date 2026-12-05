-- ============================================================================
-- SPECSOFT® Store: Themes v3  (more gradients, 10 new background effects, cool features)
-- Run this ONCE in Supabase > SQL Editor, AFTER supabase-store-themes.sql and supabase-store-themes-v2.sql. Safe to re-run.
--
--   - gradients:   up to 6 colors; types linear / radial / conic / mesh; movement slide / rotate / breathe / hue
--   - effects:     up to 4 background effects (21 to pick from: rain, snow, fireflies, petals, matrix, meteors, lightning, ripple, confetti, shapes...)
--   - cards:       'tint' card style, gradient / animated gradient borders, gradient buttons, button shine
--   - features:    cursorGlow, tilt, timeTint, page intro (fade / blur)
--   - starters:    Matrix Core, Cyber Rain, Mesh Dream, Starfall (each only added if it does not exist yet)
-- Every older theme stays valid.
-- ============================================================================

create or replace function public.store_theme_ok(f jsonb)
returns boolean language plpgsql immutable as $$
declare
    k text; c jsonb; s text; r record;
    fonts text[] := array['sans','rounded','serif','classic','display','mono','script','comic','engrave','orbitron','audiowide','righteous','bungee','bebas','pixel','vt323','cinzel','playfair','gothic','creepster','pacifico','lobster','caveat','marker','fredoka','inter','outfit','manrope','jakarta','sora'];
    fxs   text[] := array['stars','grid','dots','scanlines','vignette','aurora','noise','pulse','sweep','bokeh','orbs','rain','snow','fireflies','petals','matrix','meteors','lightning','ripple','confetti','shapes'];
begin
    if f is null or jsonb_typeof(f) <> 'object' then return false; end if;
    if pg_column_size(f) > 5500 then return false; end if;
    if (f->>'v') is distinct from '1' then return false; end if;

    s := coalesce(f->>'name', '');
    if char_length(btrim(s)) not between 1 and 24 then return false; end if;
    if s ~ '[<>]' or s ~ '[[:cntrl:]]' then return false; end if;

    if (f->>'mode') is not null and (f->>'mode') not in ('dark','light') then return false; end if;
    if (f->>'bgFill') is not null and (f->>'bgFill') not in ('solid','gradient') then return false; end if;
    if (f->>'cardStyle') is not null and (f->>'cardStyle') not in ('solid','glass','liquid','tint','outline','neon') then return false; end if;
    if (f->>'headFill') is not null and (f->>'headFill') not in ('solid','gradient') then return false; end if;
    if (f->>'headEffect') is not null and (f->>'headEffect') not in ('none','glow','neon','shimmer','rainbow','pulse') then return false; end if;
    if (f->>'bgType') is not null and (f->>'bgType') not in ('linear','radial','conic','mesh') then return false; end if;
    if (f->>'bgMove') is not null and (f->>'bgMove') not in ('slide','rotate','breathe','hue') then return false; end if;
    if (f->>'borderFx') is not null and (f->>'borderFx') not in ('none','gradient','animated') then return false; end if;
    if (f->>'btnStyle') is not null and (f->>'btnStyle') not in ('solid','gradient') then return false; end if;
    if (f->>'intro') is not null and (f->>'intro') not in ('none','fade','blur') then return false; end if;
    foreach k in array array['cursorGlow','tilt','shine','timeTint'] loop
        if f->k is not null and jsonb_typeof(f->k) not in ('boolean','null') then return false; end if;
    end loop;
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
            if jsonb_typeof(f->k) <> 'array' or jsonb_array_length(f->k) not between 1 and 6 then return false; end if;
            for c in select * from jsonb_array_elements(f->k) loop
                if jsonb_typeof(c) <> 'string' or (c #>> '{}') !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
            end loop;
        end if;
    end loop;

    -- background effects: up to 3, from the list
    if f->'bgfx' is not null and jsonb_typeof(f->'bgfx') <> 'null' then
        if jsonb_typeof(f->'bgfx') <> 'array' or jsonb_array_length(f->'bgfx') > 4 then return false; end if;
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

insert into public.store_items (name, description, category, rarity, price, emoji, theme_data, per_user_limit, in_rotation, sort)
select v.name, v.descr, 'theme', v.rarity, v.price, v.emoji, v.data, 1, v.rot, v.sort
from (values
    ('Matrix Core', 'Falling green code over scan lines, a neon edge on every card, a pixel-terminal heading font and shining buttons.', 'rare', 320, '🟩', '{"v":1,"name":"Matrix Core","mode":"dark","bg":"#010a03","card":"#04150a","text":"#c8ffd8","muted":"#5fae78","border":"#0f3a1c","accent":"#00ff66","accent2":"#b6ff3d","bgFill":"solid","bgType":"linear","bgMove":"slide","bgColors":["#010a03","#04150a"],"bgAngle":135,"bgFlow":0,"bgfx":["matrix","scanlines","vignette"],"fxStrength":70,"fxSpeed":8,"glow":55,"cardStyle":"neon","radius":4,"headFont":"vt323","bodyFont":"mono","headWeight":700,"headFill":"solid","headColors":["#00ff66","#b6ff3d"],"headFlow":0,"headEffect":"neon","borderFx":"none","btnStyle":"solid","cursorGlow":false,"tilt":false,"shine":true,"timeTint":false,"intro":"fade"}'::jsonb, false, 370),
    ('Cyber Rain', 'Rain and lightning over a moving night gradient, gradient borders, neon headings and a light that follows your cursor.', 'legendary', 560, '🌧️', '{"v":1,"name":"Cyber Rain","mode":"dark","bg":"#05060d","card":"#0c0f1d","text":"#e9ecff","muted":"#8b94c4","border":"#232a55","accent":"#00e5ff","accent2":"#ff2bd6","bgFill":"gradient","bgType":"linear","bgMove":"slide","bgColors":["#05060d","#0b0f2a","#150a2e"],"bgAngle":170,"bgFlow":30,"bgfx":["rain","lightning","vignette"],"fxStrength":65,"fxSpeed":8,"glow":50,"cardStyle":"glass","radius":12,"headFont":"orbitron","bodyFont":"inter","headWeight":700,"headFill":"gradient","headColors":["#00e5ff","#ff2bd6"],"headFlow":5,"headEffect":"neon","borderFx":"gradient","btnStyle":"gradient","cursorGlow":true,"tilt":false,"shine":true,"timeTint":false,"intro":"fade"}'::jsonb, true, 380),
    ('Mesh Dream', 'A six-color mesh gradient that breathes, drifting petals, tinted cards with animated gradient borders and cards that tilt.', 'legendary', 620, '🌈', '{"v":1,"name":"Mesh Dream","mode":"dark","bg":"#0d0820","card":"#1a1236","text":"#fdf6ff","muted":"#c3b2e6","border":"#43336f","accent":"#ff7ad9","accent2":"#7aa7ff","bgFill":"gradient","bgType":"mesh","bgMove":"breathe","bgColors":["#ff7ad9","#7aa7ff","#8dffd0","#ffc27a","#b17aff","#ff7a7a"],"bgAngle":135,"bgFlow":22,"bgfx":["petals","noise"],"fxStrength":60,"fxSpeed":9,"glow":35,"cardStyle":"tint","radius":20,"headFont":"sora","bodyFont":"jakarta","headWeight":700,"headFill":"gradient","headColors":["#ff7ad9","#ffc27a","#8dffd0","#7aa7ff"],"headFlow":6,"headEffect":"none","borderFx":"animated","btnStyle":"gradient","cursorGlow":false,"tilt":true,"shine":true,"timeTint":false,"intro":"blur"}'::jsonb, true, 390),
    ('Starfall', 'A slowly spinning color wheel with twinkling stars and shooting stars, liquid glass cards, cursor glow and a time-of-day tint.', 'legendary', 680, '🌠', '{"v":1,"name":"Starfall","mode":"dark","bg":"#04030f","card":"#0c0a24","text":"#efeaff","muted":"#9a93c9","border":"#2b2560","accent":"#9b8cff","accent2":"#4de2ff","bgFill":"gradient","bgType":"conic","bgMove":"rotate","bgColors":["#04030f","#14083a","#0a2a4a","#2a0a3a","#04030f"],"bgAngle":0,"bgFlow":60,"bgfx":["stars","meteors","vignette"],"fxStrength":75,"fxSpeed":6,"glow":30,"cardStyle":"liquid","radius":20,"headFont":"outfit","bodyFont":"inter","headWeight":600,"headFill":"gradient","headColors":["#ffffff","#b9aeff","#4de2ff"],"headFlow":7,"headEffect":"none","borderFx":"none","btnStyle":"gradient","cursorGlow":true,"tilt":false,"shine":false,"timeTint":true,"intro":"blur"}'::jsonb, true, 400)
) as v(name, descr, rarity, price, emoji, data, rot, sort)
where not exists (select 1 from public.store_items x where x.category = 'theme' and x.name = v.name);
