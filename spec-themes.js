/* ==========================================================================
   SPECSOFT\u00ae spec-themes.js  -  store themes for the WHOLE site
   Add  <script src="spec-themes.js?v=1"></script>  inside <head> of every page (after seasons.js is fine).
   Needs supabase-js + supabase-config.js on the page to know which theme you wear (cached, so the next page paints instantly).
   Needs supabase-store-themes.sql.

   A theme is DATA, never code:
     {"v":1,"name":"Neon Tokyo","mode":"dark",
      "bg":"#07060f","card":"#100d1f","text":"#f4f0ff","muted":"#a79cc9","border":"#2a2150","accent":"#ff4fd8","accent2":"#22d3ee",
      "bgFill":"gradient","bgColors":["#0b0620","#1b0b3a","#07243a"],"bgAngle":135,"bgFlow":18,
      "bgfx":["stars","grid","vignette"],"fxStrength":60,"fxSpeed":8,
      "glow":55,"cardStyle":"glass","radius":14,
      "headFont":"orbitron","bodyFont":"sans","headWeight":700,
      "headFill":"gradient","headColors":["#ff4fd8","#22d3ee"],"headFlow":5,"headEffect":"glow"}

   Every value is whitelisted or clamped, every color must be #rrggbb and the CSS is built here,
   so a theme can never inject CSS or HTML. A running season (html[data-season]) always wins over a theme.

   Public API (window.SpecThemes)
     FONTS, BGFX, CARD_STYLES, HEAD_FX, LIMITS, TEMPLATES      lists for the editor
     clean(theme)            a safe, clamped copy, or null
     apply(theme)            restyle this whole page now (null removes it)
     preview(theme, label)   try a theme on this page, with a small "Stop preview" bar
     stopPreview()
     setMine(theme)          the member equipped / removed a theme: remember it and repaint
     showFor(userId, name)   profile pages: show another member's theme to the visitor (they can hide it)
     miniPreview(node, theme) paint a small live mock page inside any element (used by the editor)
     swatch(theme)           a tiny still picture of a theme (store cards)
     setEnabled(bool), isEnabled()   "use store themes" on / off for this device
     setLite(bool), isLite()         lite mode for this device: still background, no effects / blur / motion (auto on for weak devices)

   v3 theme fields (all optional): bgType linear|radial|conic|mesh, bgMove slide|rotate|breathe|hue, up to 6 gradient colors, up to 4 bgfx,
     borderFx none|gradient|animated, btnStyle solid|gradient, shine, cursorGlow, tilt, timeTint, intro none|fade|blur
   ========================================================================== */
(function () {
    'use strict';
    if (window.SpecThemes) return;

    var SELF = document.currentScript || null;
    var AUTO = !(SELF && SELF.getAttribute('data-auto') === 'off');
    var KEY_MINE = 'specsoft.theme.mine.v1', KEY_OFF = 'specsoft.theme.off', KEY_PROF_OFF = 'specsoft.theme.profiles.off';
    var root = document.documentElement;

    /* ------------------------------ lists (must match supabase-store-themes.sql) ------------------------------ */
    var FONTS = {
        sans:    ['Clean',      "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"],
        rounded: ['Rounded',    "'Trebuchet MS','Arial Rounded MT Bold','Varela Round',system-ui,sans-serif"],
        serif:   ['Serif',      "Georgia,'Times New Roman',Times,serif"],
        classic: ['Classic',    "'Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif"],
        display: ['Heavy',      "Impact,'Arial Black','Helvetica Neue',sans-serif"],
        mono:    ['Terminal',   "ui-monospace,SFMono-Regular,Menlo,Consolas,'Courier New',monospace"],
        script:  ['Script',     "'Brush Script MT','Segoe Script','Lucida Handwriting',cursive"],
        comic:   ['Playful',    "'Comic Sans MS','Chalkboard SE','Comic Neue',cursive"],
        engrave: ['Engraved',   "Copperplate,'Copperplate Gothic Light','Gill Sans',Optima,fantasy"],
        orbitron:  ['Orbitron (HUD)',        "'Orbitron','Segoe UI',system-ui,sans-serif"],
        audiowide: ['Audiowide (tech)',      "'Audiowide','Segoe UI',system-ui,sans-serif"],
        righteous: ['Righteous (retro)',     "'Righteous','Trebuchet MS',system-ui,sans-serif"],
        bungee:    ['Bungee (signage)',      "'Bungee',Impact,'Arial Black',sans-serif"],
        bebas:     ['Bebas (tall caps)',     "'Bebas Neue',Impact,'Arial Narrow',sans-serif"],
        pixel:     ['Pixel (8-bit)',         "'Press Start 2P',ui-monospace,Menlo,Consolas,monospace"],
        vt323:     ['VT323 (old terminal)',  "'VT323',ui-monospace,Menlo,Consolas,monospace"],
        cinzel:    ['Cinzel (epic)',         "'Cinzel',Georgia,'Times New Roman',serif"],
        playfair:  ['Playfair (fancy)',      "'Playfair Display',Georgia,'Times New Roman',serif"],
        gothic:    ['Gothic (old English)',  "'UnifrakturCook','Old English Text MT',Georgia,serif"],
        creepster: ['Creepster (spooky)',    "'Creepster',Impact,'Arial Black',sans-serif"],
        pacifico:  ['Pacifico (surf script)',"'Pacifico','Brush Script MT','Segoe Script',cursive"],
        lobster:   ['Lobster (bold script)', "'Lobster','Brush Script MT','Segoe Script',cursive"],
        caveat:    ['Caveat (handwriting)',  "'Caveat','Segoe Script','Comic Sans MS',cursive"],
        marker:    ['Marker (graffiti)',     "'Permanent Marker','Comic Sans MS','Chalkboard SE',cursive"],
        fredoka:   ['Fredoka (bubbly)',      "'Fredoka','Trebuchet MS','Arial Rounded MT Bold',system-ui,sans-serif"],
        /* modern UI fonts */
        inter:     ['Inter (modern UI)',     "'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif"],
        outfit:    ['Outfit (geometric)',    "'Outfit','Inter',system-ui,sans-serif"],
        manrope:   ['Manrope (clean)',       "'Manrope','Inter',system-ui,sans-serif"],
        jakarta:   ['Plus Jakarta (smooth)', "'Plus Jakarta Sans','Inter',system-ui,sans-serif"],
        sora:      ['Sora (techy)',          "'Sora','Inter',system-ui,sans-serif"]
    };
    var GFONTS = {
        orbitron: 'Orbitron:wght@400..900', audiowide: 'Audiowide', righteous: 'Righteous', bungee: 'Bungee',
        bebas: 'Bebas+Neue', pixel: 'Press+Start+2P', vt323: 'VT323', cinzel: 'Cinzel:wght@400..900',
        playfair: 'Playfair+Display:wght@400..900', gothic: 'UnifrakturCook:wght@700', creepster: 'Creepster',
        pacifico: 'Pacifico', lobster: 'Lobster', caveat: 'Caveat:wght@400..700', marker: 'Permanent+Marker',
        fredoka: 'Fredoka:wght@300..700',
        inter: 'Inter:wght@300..900', outfit: 'Outfit:wght@300..900', manrope: 'Manrope:wght@300..800',
        jakarta: 'Plus+Jakarta+Sans:wght@300..800', sora: 'Sora:wght@300..800'
    };
    var fontLoaded = {};
    function ensureFont(key) {
        if (!GFONTS[key] || fontLoaded[key]) return;
        fontLoaded[key] = true;
        try {
            var l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + GFONTS[key] + '&display=swap';
            (document.head || root).appendChild(l);
        } catch (e) { /* offline: the fallback font shows */ }
    }
    var BGFX = {
        stars: 'Twinkling stars', grid: 'Drifting grid', dots: 'Dot grid', scanlines: 'Scan lines', vignette: 'Dark vignette',
        aurora: 'Aurora blobs', noise: 'Film grain', pulse: 'Breathing glow', sweep: 'Light sweep', bokeh: 'Floating bokeh', orbs: 'Liquid orbs (big soft colors)',
        rain: 'Rain', snow: 'Snowfall', fireflies: 'Fireflies', petals: 'Falling petals', matrix: 'Matrix code rain', meteors: 'Shooting stars',
        lightning: 'Lightning flashes', ripple: 'Water ripples', confetti: 'Confetti', shapes: 'Floating shapes'
    };
    var BG_TYPES = { linear: 'Linear', radial: 'Radial', conic: 'Conic (color wheel)', mesh: 'Mesh (soft blended color spots)' };
    var BG_MOVES = { slide: 'Slide (drifts around)', rotate: 'Rotate (linear and conic)', breathe: 'Breathe (slow zoom)', hue: 'Hue cycle (colors shift)' };
    var BORDER_FX = { none: 'Normal border', gradient: 'Gradient border', animated: 'Animated gradient border' };
    var BTN_STYLES = { solid: 'Solid accent', gradient: 'Gradient (accent to second accent)' };
    var INTROS = { none: 'None', fade: 'Fade in', blur: 'Blur in' };
    var CARD_STYLES = { solid: 'Solid', glass: 'Glass (blurred)', liquid: 'Liquid glass (smooth, glossy)', tint: 'Gradient tint', outline: 'Outline only', neon: 'Neon edge' };
    var HEAD_FX = { none: 'None', glow: 'Glow', neon: 'Neon', shimmer: 'Shimmer', rainbow: 'Rainbow cycle', pulse: 'Pulse' };
    var LIMITS = {
        bgAngle: [0, 360, 135], bgFlow: [0, 60, 0], fxStrength: [0, 100, 50], fxSpeed: [0.5, 30, 8],
        glow: [0, 100, 30], radius: [0, 28, 12], headWeight: [400, 900, 700], headFlow: [0, 12, 0]
    };
    var COLOR_RE = /^#[0-9a-fA-F]{6}$/;
    var NAME_MAX = 24;

    /* ------------------------------ cleaning ------------------------------ */
    function round2(n) { return Math.round(n * 100) / 100; }
    function num(v, k) {
        var lim = LIMITS[k], n = Number(v);
        if (v === null || v === '' || v === undefined || !isFinite(n)) n = lim[2];
        return round2(Math.min(lim[1], Math.max(lim[0], n)));
    }
    function col(v, dflt) { return typeof v === 'string' && COLOR_RE.test(v) ? v.toLowerCase() : dflt; }
    function cols(a, min, max) {
        var l = (Array.isArray(a) ? a : []).filter(function (c) { return typeof c === 'string' && COLOR_RE.test(c); }).map(function (c) { return c.toLowerCase(); }).slice(0, max);
        return l.length >= min ? l : null;
    }
    function cleanName(t) {
        var s = String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
        return Array.from(s).slice(0, NAME_MAX).join('');
    }
    function clean(f) {
        if (!f || typeof f !== 'object') return null;
        var name = cleanName(f.name);
        if (!name) return null;
        var bg = col(f.bg, null), card = col(f.card, null), text = col(f.text, null), accent = col(f.accent, null);
        if (!bg || !card || !text || !accent) return null;
        var bgColors = cols(f.bgColors, 2, 6);
        var headColors = cols(f.headColors, 2, 6);
        var fx = [];
        (Array.isArray(f.bgfx) ? f.bgfx : []).forEach(function (k) { if (BGFX[k] && fx.indexOf(k) < 0 && fx.length < 4) fx.push(k); });
        return {
            v: 1, name: name,
            mode: f.mode === 'light' ? 'light' : 'dark',
            bg: bg, card: card, text: text,
            muted: col(f.muted, null), border: col(f.border, null),
            accent: accent, accent2: col(f.accent2, null),
            bgFill: f.bgFill === 'gradient' && bgColors ? 'gradient' : 'solid',
            bgType: BG_TYPES[f.bgType] ? f.bgType : 'linear', bgMove: BG_MOVES[f.bgMove] ? f.bgMove : 'slide',
            bgColors: bgColors || [bg, card],
            bgAngle: num(f.bgAngle, 'bgAngle'), bgFlow: num(f.bgFlow, 'bgFlow'),
            bgfx: fx, fxStrength: num(f.fxStrength, 'fxStrength'), fxSpeed: num(f.fxSpeed, 'fxSpeed'),
            glow: num(f.glow, 'glow'),
            cardStyle: CARD_STYLES[f.cardStyle] ? f.cardStyle : 'solid',
            radius: num(f.radius, 'radius'),
            headFont: FONTS[f.headFont] ? f.headFont : 'sans',
            bodyFont: FONTS[f.bodyFont] ? f.bodyFont : 'sans',
            headWeight: Math.round(num(f.headWeight, 'headWeight') / 100) * 100,
            headFill: f.headFill === 'gradient' && headColors ? 'gradient' : 'solid',
            headColors: headColors || [accent, f.accent2 && COLOR_RE.test(f.accent2) ? f.accent2.toLowerCase() : accent],
            headFlow: num(f.headFlow, 'headFlow'),
            headEffect: HEAD_FX[f.headEffect] ? f.headEffect : 'none',
            borderFx: BORDER_FX[f.borderFx] ? f.borderFx : 'none',
            btnStyle: BTN_STYLES[f.btnStyle] ? f.btnStyle : 'solid',
            cursorGlow: f.cursorGlow === true, tilt: f.tilt === true, shine: f.shine === true, timeTint: f.timeTint === true,
            intro: INTROS[f.intro] ? f.intro : 'none'
        };
    }

    /* ------------------------------ css building ------------------------------ */
    function mix(a, pct, b) { return 'color-mix(in srgb,' + a + ' ' + pct + '%,' + b + ')'; }
    function alpha(c, pct) { return 'color-mix(in srgb,' + c + ' ' + pct + '%,transparent)'; }
    function stack(key) { return FONTS[key][1]; }
    var EMOJI = ",'Apple Color Emoji','Segoe UI Emoji','Segoe UI Symbol','Noto Color Emoji','Twemoji Mozilla'";

    function vars(f) {
        var muted = f.muted || mix(f.text, 62, f.bg), border = f.border || mix(f.text, 14, f.bg), a2 = f.accent2 || f.accent;
        var g = round2(f.glow / 100);
        return {
            '--bg-base': f.bg, '--bg-card': f.card, '--bg-card-hover': mix(f.card, 90, f.text),
            '--text-primary': f.text, '--text-secondary': muted, '--text-tertiary': mix(f.text, 38, f.bg),
            '--border-subtle': border, '--border-hover': mix(f.accent, 55, border),
            '--accent': f.accent, '--accent-dim': alpha(f.accent, 10), '--accent-glow': alpha(f.accent, 22), '--accent-strong': alpha(f.accent, 55),
            '--grid-line': alpha(f.accent, 6), '--grid-line-bright': alpha(f.accent, 24), '--glow-color': alpha(f.accent, 9), '--ambient-glow': alpha(a2, 14),
            '--code-bg': mix(f.card, 80, f.bg), '--code-header-bg': mix(f.card, 60, f.bg),
            '--font-sans': stack(f.bodyFont) + EMOJI,
            '--spth-accent2': a2, '--spth-glow': String(g), '--spth-radius': f.radius + 'px',
            '--spth-head': stack(f.headFont), '--spth-hw': String(f.headWeight),
            '--spth-fs': String(round2(f.fxStrength / 100)), '--spth-sp': f.fxSpeed + 's', '--spth-flow': f.bgFlow + 's', '--spth-hflow': f.headFlow + 's'
        };
    }
    function varsCss(f) {
        var v = vars(f), s = '';
        Object.keys(v).forEach(function (k) { s += k + ':' + v[k] + ';'; });
        return s;
    }
    var MESH = ['10% 15%', '88% 10%', '72% 88%', '12% 82%', '50% 48%', '96% 56%'];
    function bgGradient(f, still) {
        var c = f.bgColors, move = (f.bgFlow > 0 && !still) ? f.bgMove : 'none', stops = c.slice();
        if (move === 'slide' || move === 'rotate' || f.bgType === 'conic') stops.push(c[0]);       // wrap around: no seam
        if (f.bgType === 'radial') return 'radial-gradient(circle at 30% 25%,' + stops.join(',') + ')';
        if (f.bgType === 'conic') return 'conic-gradient(from ' + (move === 'rotate' ? 'var(--spth-ang)' : f.bgAngle + 'deg') + ' at 50% 50%,' + stops.join(',') + ')';
        if (f.bgType === 'mesh') return c.map(function (x, i) { return 'radial-gradient(at ' + MESH[i] + ',' + alpha(x, 78) + ' 0,transparent 58%)'; }).join(',') + ',' + f.bg;
        return 'linear-gradient(' + (move === 'rotate' ? 'calc(var(--spth-ang) + ' + f.bgAngle + 'deg)' : f.bgAngle + 'deg') + ',' + stops.join(',') + ')';
    }
    function bgSize(f) {
        if (f.bgFlow <= 0 || f.bgType === 'conic') return '100% 100%';
        if (f.bgType === 'mesh') return f.bgMove === 'slide' ? '170% 170%' : '100% 100%';
        return f.bgMove === 'slide' ? '300% 300%' : '100% 100%';
    }
    function headGradient(f) {
        var stops = f.headColors.slice();
        if (f.headFlow > 0) stops.push(f.headColors[0]);
        return 'linear-gradient(90deg,' + stops.join(',') + ')';
    }

    // "st-card-media", "pf-card-body" ... are parts INSIDE a card, so they are left alone ("st-card--feat" is still a card)
    var INNER = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('').map(function (c) { return '[class*="-card-' + c + '"],[class*="-panel-' + c + '"]'; }).join(',');

    /* the pieces that restyle real page elements, built once per theme.  P = the scope (page: body, mini: the mock page) */
    function rules(f, P, H) {
        var out = [];
        // headings: font, weight, gradient text, effect
        out.push(H + '{font-family:var(--spth-head);font-weight:var(--spth-hw)}');
        if (f.headFill === 'gradient') {
            out.push(H + '{background:' + headGradient(f) + ';background-size:' + (f.headFlow > 0 ? '200% 100%' : '100% 100%') + ';-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent' +
                (f.headFlow > 0 ? ';animation:spthHFlow var(--spth-hflow) linear infinite' : '') + '}');
        } else if (f.headEffect !== 'none') out.push(H + '{color:var(--accent)}');
        var fx = f.headEffect;
        if (fx === 'glow') out.push(H + '{filter:drop-shadow(0 0 .22em var(--accent))}');
        if (fx === 'neon') out.push(H + '{filter:drop-shadow(0 0 .08em var(--accent)) drop-shadow(0 0 .35em var(--accent)) drop-shadow(0 0 .7em var(--spth-accent2));animation:spthFlicker 3.2s linear infinite}');
        if (fx === 'pulse') out.push(H + '{animation:spthPulse 2.4s ease-in-out infinite}');
        if (fx === 'rainbow') out.push(H + '{animation:spthHue 6s linear infinite}');
        if (fx === 'shimmer') out.push(H + '{background-image:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.9) 50%,transparent 65%),' + (f.headFill === 'gradient' ? headGradient(f) : 'linear-gradient(var(--accent),var(--accent))') + ';background-size:250% 100%,100% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:spthShine 3.2s ease-in-out infinite}');
        // cards, panels, dialogs
        var C = P + ' :is([class*="-card"],[class*="-panel"]):not(' + INNER + '),' + P + ' dialog';
        var g = f.glow;
        if (f.radius !== 12) out.push(C + '{border-radius:var(--spth-radius)}');
        if (f.cardStyle === 'glass') out.push(C + '{background:' + alpha(f.card, 55) + '!important;-webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);border-color:' + alpha(f.accent, 28) + '}');
        if (f.cardStyle === 'liquid') {
            var dk = f.mode !== 'light';
            out.push(C + '{background:linear-gradient(135deg,rgba(255,255,255,' + (dk ? '.17' : '.62') + '),rgba(255,255,255,' + (dk ? '.04' : '.24') + ')),' + alpha(f.card, dk ? 38 : 30) + '!important;' +
                '-webkit-backdrop-filter:blur(26px) saturate(185%) brightness(' + (dk ? '1.06' : '1.02') + ');backdrop-filter:blur(26px) saturate(185%) brightness(' + (dk ? '1.06' : '1.02') + ');' +
                'border:1px solid rgba(255,255,255,' + (dk ? '.26' : '.75') + ')!important;' +
                'box-shadow:inset 0 1px 0 rgba(255,255,255,' + (dk ? '.55' : '.95') + '),inset 0 -1px 0 rgba(255,255,255,' + (dk ? '.08' : '.4') + '),inset 0 0 26px rgba(255,255,255,' + (dk ? '.05' : '.28') + '),0 14px 44px ' + (dk ? 'rgba(0,0,0,.38)' : 'rgba(50,70,130,.2)') + (g > 0 ? ',0 0 ' + round2(g * .3) + 'px ' + alpha(f.accent, 16) : '') + ';' +
                'transition:box-shadow .4s ease,transform .4s ease,background .4s ease}');
            out.push(C + ':hover{box-shadow:inset 0 1px 0 rgba(255,255,255,' + (dk ? '.7' : '1') + '),inset 0 0 30px rgba(255,255,255,' + (dk ? '.09' : '.35') + '),0 18px 52px ' + (dk ? 'rgba(0,0,0,.42)' : 'rgba(50,70,130,.26)') + ',0 0 ' + round2(12 + g * .3) + 'px ' + alpha(f.accent, 24) + '}');
        }
        if (f.cardStyle === 'tint') out.push(C + '{background:linear-gradient(135deg,' + alpha(f.accent, 17) + ',' + alpha(f.accent2 || f.accent, 12) + '),var(--bg-card)!important;border-color:' + alpha(f.accent, 32) + '}');
        if (f.cardStyle === 'outline') out.push(C + '{background:transparent!important;border-color:' + alpha(f.accent, 45) + '}');
        if (f.cardStyle === 'neon') out.push(C + '{border-color:var(--accent)!important;box-shadow:0 0 ' + round2(2 + g * .14) + 'px ' + alpha(f.accent, 70) + ',inset 0 0 ' + round2(2 + g * .1) + 'px ' + alpha(f.accent, 30) + '}');
        if (g > 0 && f.cardStyle !== 'neon' && f.cardStyle !== 'liquid') out.push(C + '{box-shadow:0 0 ' + round2(g * .28) + 'px ' + alpha(f.accent, round2(10 + g * .3)) + '}');
        if (f.borderFx !== 'none') {
            var bg2 = f.accent2 || f.accent;
            var bgrad = 'linear-gradient(135deg,' + f.accent + ',' + bg2 + ',' + f.accent + ')';
            out.push(C + '{border:1.5px solid transparent!important;background:linear-gradient(' + mix(f.card, 92, 'transparent') + ',' + mix(f.card, 92, 'transparent') + ') padding-box,' + bgrad + ' border-box!important' +
                (f.borderFx === 'animated' ? ';background-size:100% 100%,300% 300%!important;animation:spthBorder 6s ease-in-out infinite' : '') + '}');
        }
        var B = P + ' :is([class*="btn--primary"],[class*="btn-primary"])';
        var SHINE = 'linear-gradient(110deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%)';
        if (f.btnStyle === 'gradient') {
            out.push(B + '{background:' + (f.shine ? SHINE + ' -120% 0/250% 100% no-repeat,' : '') + 'linear-gradient(135deg,' + f.accent + ',' + (f.accent2 || f.accent) + ')!important;color:#fff!important;border-color:transparent!important;text-shadow:0 1px 2px rgba(0,0,0,.35)' + (f.shine ? ';animation:spthBtnShine2 3.6s ease-in-out infinite' : '') + '}');
        } else if (f.shine) {
            out.push(B + '{background-image:' + SHINE + '!important;background-size:250% 100%!important;background-repeat:no-repeat!important;background-position:120% 0;animation:spthBtnShine 3.6s ease-in-out infinite}');
        }
        if (g > 0) out.push(P + ' :is([class*="btn--primary"],[class*="btn-primary"],.apex-pill){box-shadow:0 0 ' + round2(4 + g * .22) + 'px ' + alpha(f.accent, round2(25 + g * .45)) + '}');
        if (g > 0) out.push(P + ' a:hover{text-shadow:0 0 ' + round2(g * .12) + 'px var(--accent)}');
        return out;
    }

    function keyframes() {
        return [
            '@keyframes spthFlow{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}',
            '@keyframes spthHFlow{to{background-position:200% 0}}',
            '@keyframes spthHue{to{filter:hue-rotate(360deg)}}',
            '@keyframes spthPulse{0%,100%{opacity:1;filter:drop-shadow(0 0 .1em var(--accent))}50%{opacity:.82;filter:drop-shadow(0 0 .4em var(--accent)) brightness(1.2)}}',
            '@keyframes spthFlicker{0%,18%,22%,25%,53%,57%,100%{opacity:1}20%,24%,55%{opacity:.5}}',
            '@keyframes spthShine{0%{background-position:100% 0,0 0}60%,100%{background-position:0% 0,0 0}}',
            '@keyframes spthTwinkle{0%,100%{opacity:.25}50%{opacity:1}}',
            '@keyframes spthDrift{to{background-position:44px 44px}}',
            '@keyframes spthAurora{0%{transform:translate3d(-6%,-4%,0) rotate(0deg) scale(1)}50%{transform:translate3d(6%,5%,0) rotate(12deg) scale(1.15)}100%{transform:translate3d(-6%,-4%,0) rotate(0deg) scale(1)}}',
            '@keyframes spthBreath{0%,100%{opacity:.35;transform:scale(.9)}50%{opacity:1;transform:scale(1.12)}}',
            '@keyframes spthSweep{0%{transform:translateX(-120%)}100%{transform:translateX(120%)}}',
            '@keyframes spthRise{to{background-position:0 -400px}}',
            '@keyframes spthRoll{to{background-position:0 6px}}',
            '@keyframes spthIntro{from{opacity:0}}',
            '@keyframes spthIntroB{from{opacity:0;filter:blur(14px)}}',
            '@keyframes spthSpin{to{--spth-ang:360deg}}',
            '@keyframes spthBreatheG{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}',
            '@keyframes spthBorder{0%,100%{background-position:0 0,0% 50%}50%{background-position:0 0,100% 50%}}',
            '@keyframes spthBtnShine{0%{background-position:120% 0}55%,100%{background-position:-20% 0}}',
            '@keyframes spthBtnShine2{0%{background-position:120% 0,0 0}55%,100%{background-position:-20% 0,0 0}}',
            '@keyframes spthRain{to{background-position:-12px 120px,-8px 70px}}',
            '@keyframes spthSnow{to{background-position:20px 200px,-30px 230px,40px 260px,-20px 190px,30px 220px}}',
            '@keyframes spthPetals{to{background-position:90px 240px,-70px 280px,60px 320px,-50px 200px}}',
            '@keyframes spthConfetti{to{background-position:30px 220px,-40px 250px,50px 280px,-30px 200px,40px 240px}}',
            '@keyframes spthWander{0%{transform:translate(-1.5%,1%)}50%{transform:translate(1.2%,-1.6%)}100%{transform:translate(-.6%,-1%)}}',
            '@keyframes spthMeteor{0%{opacity:0;transform:translate(0,0) rotate(40deg)}6%{opacity:1}22%{opacity:0;transform:translate(-75vh,75vh) rotate(40deg)}100%{opacity:0;transform:translate(-75vh,75vh) rotate(40deg)}}',
            '@keyframes spthBolt{0%,90%,100%{opacity:0}91%{opacity:.95}92%{opacity:.1}93%{opacity:.85}97%{opacity:0}}',
            '@keyframes spthRipple{0%{transform:scale(.15);opacity:.75}100%{transform:scale(2.4);opacity:0}}',
            '@keyframes spthFloatUp{0%{transform:translateY(0) rotate(0);opacity:0}12%{opacity:1}100%{transform:translateY(-125vh) rotate(240deg);opacity:0}}',
            '@keyframes spthOrbs{0%{background-position:10% 20%,90% 10%,40% 90%,80% 80%}50%{background-position:60% 70%,20% 60%,90% 30%,10% 20%}100%{background-position:90% 30%,50% 100%,10% 20%,50% 50%}}'
        ].join('\n');
    }

    /* background layers: shared by the real page (fixed) and the editor's mini page (absolute) */
    var STAR_DOTS = [[12, 18], [48, 70], [90, 30], [130, 110], [170, 52], [22, 140], [74, 168], [118, 12], [156, 150], [190, 100], [60, 118], [102, 76]]
        .map(function (p, i) { return 'radial-gradient(' + (i % 3 === 0 ? 1.6 : 1.1) + 'px ' + (i % 3 === 0 ? 1.6 : 1.1) + 'px at ' + p[0] + 'px ' + p[1] + 'px,#fff,transparent)'; }).join(',');
    var NOISE = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='140' height='140' filter='url(%23n)' opacity='.55'/></svg>\")";
    function layerCss() {
        return [
            '@property --spth-ang{syntax:"<angle>";inherits:false;initial-value:0deg}',
            '.spth-bgwrap{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}',
            '.spth-bgwrap *{position:absolute;inset:0;pointer-events:none}',
            '.spth-g{background-size:300% 300%}',
            '.spth-mv-slide .spth-g{animation:spthFlow var(--spth-flow) ease-in-out infinite}',
            '.spth-mv-rotate .spth-g{animation:spthSpin var(--spth-flow) linear infinite}',
            '.spth-mv-breathe .spth-g{animation:spthBreatheG var(--spth-flow) ease-in-out infinite}',
            '.spth-mv-hue .spth-g{animation:spthHue var(--spth-flow) linear infinite}',
            '.spth-l{opacity:var(--spth-fs)}',
            '.spth-l-stars{background-image:' + STAR_DOTS + ';background-size:200px 200px;animation:spthTwinkle var(--spth-sp) ease-in-out infinite}',
            '.spth-l-grid{background-image:linear-gradient(var(--grid-line-bright) 1px,transparent 1px),linear-gradient(90deg,var(--grid-line-bright) 1px,transparent 1px);background-size:44px 44px;animation:spthDrift calc(var(--spth-sp) * 2) linear infinite;-webkit-mask-image:radial-gradient(ellipse at center,#000 20%,transparent 80%);mask-image:radial-gradient(ellipse at center,#000 20%,transparent 80%)}',
            '.spth-l-dots{background-image:radial-gradient(var(--accent) 1.2px,transparent 1.6px);background-size:24px 24px;opacity:calc(var(--spth-fs) * .35)}',
            '.spth-l-scanlines{background:repeating-linear-gradient(0deg,transparent 0,transparent 2px,rgba(0,0,0,.35) 2px,rgba(0,0,0,.35) 3px);animation:spthRoll calc(var(--spth-sp) * .25) linear infinite}',
            '.spth-l-vignette{background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.75) 100%)}',
            '.spth-l-aurora{inset:-20%;background:radial-gradient(40% 35% at 25% 30%,var(--accent),transparent 70%),radial-gradient(38% 40% at 75% 25%,var(--spth-accent2),transparent 70%),radial-gradient(45% 40% at 55% 80%,var(--accent),transparent 70%);filter:blur(48px);opacity:calc(var(--spth-fs) * .5);animation:spthAurora calc(var(--spth-sp) * 2.2) ease-in-out infinite}',
            '.spth-l-orbs{inset:-10%;background-image:radial-gradient(closest-side,var(--accent),transparent),radial-gradient(closest-side,var(--spth-accent2),transparent),radial-gradient(closest-side,color-mix(in srgb,var(--accent) 50%,var(--spth-accent2)),transparent),radial-gradient(closest-side,color-mix(in srgb,var(--spth-accent2) 60%,#fff),transparent);background-size:55% 55%,48% 48%,60% 60%,42% 42%;background-repeat:no-repeat;filter:blur(34px) saturate(1.35);opacity:calc(var(--spth-fs) * .8);animation:spthOrbs calc(var(--spth-sp) * 3) ease-in-out infinite alternate}',
            '.spth-l-noise{background-image:' + NOISE + ';mix-blend-mode:overlay;opacity:calc(var(--spth-fs) * .55)}',
            '.spth-l-pulse{background:radial-gradient(60% 50% at 50% 100%,var(--accent),transparent 70%);animation:spthBreath var(--spth-sp) ease-in-out infinite;opacity:calc(var(--spth-fs) * .55)}',
            '.spth-l-sweep{background:linear-gradient(100deg,transparent 35%,color-mix(in srgb,var(--spth-accent2) 35%,transparent) 50%,transparent 65%);animation:spthSweep calc(var(--spth-sp) * 1.4) ease-in-out infinite;opacity:calc(var(--spth-fs) * .7)}',
            '.spth-l-bokeh{background-image:radial-gradient(circle,var(--accent) 0,transparent 70%),radial-gradient(circle,var(--spth-accent2) 0,transparent 70%),radial-gradient(circle,var(--accent) 0,transparent 70%),radial-gradient(circle,var(--spth-accent2) 0,transparent 70%),radial-gradient(circle,var(--accent) 0,transparent 70%);background-size:90px 90px,60px 60px,130px 130px,50px 50px,75px 75px;background-position:10% 110%,35% 60%,60% 100%,80% 40%,95% 90%;background-repeat:no-repeat;opacity:calc(var(--spth-fs) * .35);filter:blur(2px);animation:spthRise calc(var(--spth-sp) * 3) linear infinite alternate}',
            '.spth-l-rain{background-image:linear-gradient(104deg,transparent 46%,rgba(190,215,255,.55) 50%,transparent 54%),linear-gradient(104deg,transparent 47%,rgba(190,215,255,.35) 50%,transparent 53%);background-size:36px 120px,22px 70px;animation:spthRain calc(var(--spth-sp) * .1) linear infinite;opacity:calc(var(--spth-fs) * .8)}',
            '.spth-l-snow{background-image:radial-gradient(3px 3px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 90px 120px,#fff,transparent),radial-gradient(4px 4px at 150px 60px,#fff,transparent),radial-gradient(2px 2px at 60px 180px,#fff,transparent),radial-gradient(3px 3px at 180px 150px,#fff,transparent);background-size:200px 200px,230px 230px,260px 260px,190px 190px,220px 220px;animation:spthSnow calc(var(--spth-sp) * 1.4) linear infinite}',
            '.spth-l-petals{background-image:radial-gradient(ellipse 7px 4px at 30px 40px,#ffc2dc 60%,transparent 66%),radial-gradient(ellipse 6px 3.5px at 120px 110px,#ffd6e8 60%,transparent 66%),radial-gradient(ellipse 8px 4.5px at 70px 170px,#ffb3d1 60%,transparent 66%),radial-gradient(ellipse 5px 3px at 180px 60px,#fff0f6 60%,transparent 66%);background-size:240px 240px,280px 280px,320px 320px,200px 200px;animation:spthPetals calc(var(--spth-sp) * 2) linear infinite;opacity:calc(var(--spth-fs) * .9)}',
            '.spth-l-confetti{background-image:radial-gradient(ellipse 3px 6px at 30px 40px,var(--accent) 80%,transparent),radial-gradient(ellipse 3px 6px at 110px 90px,var(--spth-accent2) 80%,transparent),radial-gradient(ellipse 4px 7px at 170px 30px,#ffd166 80%,transparent),radial-gradient(ellipse 3px 5px at 60px 150px,#fff 80%,transparent),radial-gradient(ellipse 4px 6px at 190px 140px,color-mix(in srgb,var(--accent) 50%,var(--spth-accent2)) 80%,transparent);background-size:200px 200px,230px 230px,250px 250px,180px 180px,220px 220px;animation:spthConfetti calc(var(--spth-sp) * .8) linear infinite}',
            '.spth-l-fireflies,.spth-l-fireflies::after{background-image:radial-gradient(7px 7px at 12% 28%,#fff 0,var(--spth-accent2) 2px,transparent 7px),radial-gradient(6px 6px at 34% 70%,#fff 0,var(--spth-accent2) 2px,transparent 6px),radial-gradient(8px 8px at 58% 22%,#fff 0,var(--spth-accent2) 2px,transparent 8px),radial-gradient(6px 6px at 76% 62%,#fff 0,var(--spth-accent2) 2px,transparent 6px),radial-gradient(7px 7px at 90% 18%,#fff 0,var(--spth-accent2) 2px,transparent 7px);animation:spthWander calc(var(--spth-sp) * 1.2) ease-in-out infinite alternate,spthTwinkle calc(var(--spth-sp) * .45) ease-in-out infinite}',
            '.spth-l-fireflies::after{content:"";position:absolute;inset:0;background-image:radial-gradient(6px 6px at 22% 52%,#fff 0,var(--spth-accent2) 2px,transparent 6px),radial-gradient(7px 7px at 48% 40%,#fff 0,var(--spth-accent2) 2px,transparent 7px),radial-gradient(6px 6px at 68% 84%,#fff 0,var(--spth-accent2) 2px,transparent 6px),radial-gradient(7px 7px at 84% 46%,#fff 0,var(--spth-accent2) 2px,transparent 7px);animation-direction:alternate-reverse,normal;animation-delay:-2s,-.7s}',
            '.spth-l-matrix{width:100%;height:100%;opacity:calc(var(--spth-fs) * .8)}',
            '.spth-l-meteors i{inset:auto;top:-12%;left:var(--x);width:2px;height:95px;background:linear-gradient(to bottom,transparent,#fff);box-shadow:0 0 8px var(--spth-accent2);opacity:0;animation:spthMeteor var(--t) linear var(--d) infinite}',
            '.spth-l-lightning{background:radial-gradient(ellipse at 50% 0%,rgba(225,238,255,.95),rgba(150,180,255,.35) 40%,transparent 72%);opacity:0;animation:spthBolt calc(var(--spth-sp) * 1.1) linear infinite}',
            '.spth-l-ripple i{inset:auto;left:27.5%;top:50%;width:45%;aspect-ratio:1;margin-top:-22.5%;border-radius:50%;border:2px solid var(--spth-accent2);opacity:0;animation:spthRipple calc(var(--spth-sp) * .5) ease-out calc(var(--n) * var(--spth-sp) * .17) infinite}',
            '.spth-l-shapes i{inset:auto;left:var(--x);bottom:-14%;width:var(--s);height:var(--s);border-radius:var(--r);border:1.5px solid color-mix(in srgb,var(--accent) 55%,transparent);background:color-mix(in srgb,var(--accent) 8%,transparent);opacity:0;animation:spthFloatUp var(--t) linear var(--d) infinite}',
            '.spth-tint{mix-blend-mode:soft-light;transition:opacity 1s ease,background 1s ease}',
            '.spth-cursor{opacity:0;transition:opacity .35s ease;background:radial-gradient(300px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--accent) 30%,transparent),transparent 70%)}',
            '.spth-cursor.on{opacity:1}',
            '@media (prefers-reduced-motion:reduce){.spth-bgwrap *,[data-sth] :is(h1,h2,h3){animation:none!important}}'
        ].join('\n');
    }
    var MCH = '\u30a2\u30a4\u30a6\u30a8\u30aa\u30ab\u30ad\u30af\u30b1\u30b3\u30b5\u30b7\u30b9\u30bb\u30bd\u30bf\u30c1\u30c4\u30c6\u30c8\u30ca\u30cb\u30cc\u30cd\u30ce0123456789ABCDEFXZ'.split('');
    function reduced() { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } }
    function startMatrix(cv) {
        if (reduced() || !cv.getContext) return;
        var ctx = cv.getContext('2d'), fs = 16, drops = [], w = 0, h = 0, last = 0, color = '#39ff7a';
        function size() {
            w = cv.width = Math.max(1, cv.clientWidth); h = cv.height = Math.max(1, cv.clientHeight);
            drops = []; for (var i = 0, n = Math.ceil(w / fs); i < n; i++) drops.push(Math.random() * -40);
            try { color = getComputedStyle(cv).getPropertyValue('--accent').trim() || color; } catch (e) { /* keep default */ }
        }
        size();
        function loop(t) {
            if (!cv.isConnected) return;                       // the theme was removed: the loop ends by itself
            requestAnimationFrame(loop);
            if (document.hidden || t - last < 55) return;
            last = t;
            if (cv.clientWidth !== w || cv.clientHeight !== h) size();
            ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over'; ctx.font = fs + 'px monospace';
            for (var i = 0; i < drops.length; i++) {
                var y = drops[i] * fs;
                ctx.fillStyle = color; ctx.fillText(MCH[(Math.random() * MCH.length) | 0], i * fs, y - fs);
                ctx.fillStyle = '#ffffff'; ctx.fillText(MCH[(Math.random() * MCH.length) | 0], i * fs, y);
                if (y > h && Math.random() > 0.975) drops[i] = 0;
                drops[i] += 1;
            }
        }
        requestAnimationFrame(loop);
    }
    function mk(tag, cls) { var d = document.createElement(tag); if (cls) d.className = cls; return d; }
    function tintFor(h) {
        if (h >= 5 && h < 8) return ['rgb(255,170,120)', 0.22];
        if (h >= 8 && h < 17) return ['rgb(255,255,255)', 0];
        if (h >= 17 && h < 20) return ['rgb(255,110,60)', 0.26];
        return ['rgb(30,50,150)', 0.32];
    }
    function buildLayers(f, lite) {
        var wrap = mk('div', 'spth-bgwrap' + (f.bgFill === 'gradient' && f.bgFlow > 0 && !lite ? ' spth-mv-' + f.bgMove : ''));
        wrap.setAttribute('aria-hidden', 'true');
        var g = mk('div', 'spth-g');
        g.style.background = f.bgFill === 'gradient' ? bgGradient(f, lite) : f.bg;
        if (f.bgFill === 'gradient') g.style.backgroundSize = lite ? '100% 100%' : bgSize(f);
        wrap.appendChild(g);
        if (lite) return wrap;                                     // lite mode: just the still background, no effects
        f.bgfx.forEach(function (k) {
            var d = mk(k === 'matrix' ? 'canvas' : 'div', 'spth-l spth-l-' + k), i, n;
            if (k === 'meteors') for (i = 0; i < 6; i++) { n = mk('i'); n.style.cssText = '--x:' + (28 + i * 15) + '%;--d:' + (i * 1.9).toFixed(1) + 's;--t:' + (6 + (i % 3)) + 's'; d.appendChild(n); }
            if (k === 'ripple') for (i = 0; i < 3; i++) { n = mk('i'); n.style.setProperty('--n', String(i)); d.appendChild(n); }
            if (k === 'shapes') for (i = 0; i < 8; i++) {
                n = mk('i');
                n.style.cssText = '--x:' + [6, 18, 30, 44, 58, 70, 82, 92][i] + '%;--s:' + (26 + (i * 13) % 46) + 'px;--t:' + (15 + (i * 3) % 9) + 's;--d:-' + (i * 2.4).toFixed(1) + 's;--r:' + ['50%', '10px', '0', '50%', '8px', '50%', '0', '12px'][i];
                d.appendChild(n);
            }
            wrap.appendChild(d);
            if (k === 'matrix') requestAnimationFrame(function () { if (d.isConnected) startMatrix(d); });
        });
        if (f.timeTint) {
            var tn = mk('div', 'spth-tint');
            var upd = function () { var x = tintFor(new Date().getHours()); tn.style.background = x[0]; tn.style.opacity = String(x[1]); };
            upd(); wrap.appendChild(tn);
            var iv = setInterval(function () { if (!wrap.isConnected) { clearInterval(iv); return; } upd(); }, 600000);
        }
        if (f.cursorGlow) wrap.appendChild(mk('div', 'spth-cursor'));
        return wrap;
    }

    /* ------------------------------ applying to the page ------------------------------ */
    var current = null, savedLight = null, previewing = null, shown = null;

    function styleEl() {
        var s = document.getElementById('spth-style');
        if (!s) { s = document.createElement('style'); s.id = 'spth-style'; (document.head || root).appendChild(s); }
        return s;
    }
    function pageCss(f, lite) {
        var S = 'html[data-sth]:not([data-season])';
        var P = S + ' body';
        var sel = S + ' body,' + S + ' body.light-mode';
        var out = [sel + '{' + varsCss(f) + 'color-scheme:' + f.mode + '}',
            S + '{accent-color:' + f.accent + ';scrollbar-color:' + alpha(f.accent, 55) + ' ' + f.bg + '}',
            S + ' ::selection{background:' + alpha(f.accent, 45) + ';color:inherit}'];
        out.push('html[data-season] #spth-bg{display:none}');
        rules(f, P, S + ' :is(h1,h2,h3)').forEach(function (r) { out.push(r); });
        if (f.intro !== 'none' && !lite) out.push(P + '{animation:' + (f.intro === 'blur' ? 'spthIntroB' : 'spthIntro') + ' .8s ease backwards}');
        if (lite) out.push('html[data-sth-lite] *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}\nhtml[data-sth-lite] :is(h1,h2,h3,[class*="btn"],[class*="-card"],[class*="-panel"]){animation:none!important}');
        return out.join('\n') + '\n' + layerCss() + '\n' + keyframes();
    }
    function whenBody(fn) {
        if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true });
    }
    function removeLayers() {
        var o = document.getElementById('spth-bg');
        if (o && o.parentNode) o.parentNode.removeChild(o);
    }
    function restoreMode() {
        whenBody(function () {
            var t = null; try { t = localStorage.getItem('specsoft-theme'); } catch (e) { /* ignore */ }
            document.body.classList.toggle('light-mode', t === 'light');
        });
    }
    /* per-device lite mode: no effects, no blur, no motion (slow phones). Default: on for devices with <= 2 GB RAM or <= 2 cores */
    var KEY_LITE = 'specsoft.theme.lite';
    function isLite() {
        try { var v = localStorage.getItem(KEY_LITE); if (v === '1') return true; if (v === '0') return false; } catch (e) { /* ignore */ }
        var m = navigator.deviceMemory, c = navigator.hardwareConcurrency;
        return !!((m && m <= 2) || (c && c <= 2));
    }
    function setLite(on) {
        try { localStorage.setItem(KEY_LITE, on ? '1' : '0'); } catch (e) { /* ignore */ }
        if (current) apply(current);
    }

    /* pointer features: cursor glow and card tilt (one listener for the whole page) */
    var CARD_TOKEN = /(^|-)(card|panel)(--[\w-]+)?$/;
    function cardOf(n) {
        for (var i = 0; n && n !== document.body && i < 7; i++, n = n.parentNode) {
            if (n.nodeType === 1 && n.classList) for (var j = 0; j < n.classList.length; j++) if (CARD_TOKEN.test(n.classList[j])) return n;
        }
        return null;
    }
    var tilted = null, moveQ = null, mx = 0, my = 0, hooked = false;
    function untilt() { if (tilted) { tilted.style.transform = ''; tilted = null; } }
    function paintCursor() {
        moveQ = null;
        var d = document.querySelector('#spth-bg .spth-cursor'); if (!d) return;
        d.style.setProperty('--mx', mx + 'px'); d.style.setProperty('--my', my + 'px'); d.classList.add('on');
    }
    function onMove(e) {
        var f = current;
        if (!f || (!f.cursorGlow && !f.tilt) || isLite() || reduced() || root.hasAttribute('data-season')) { untilt(); return; }
        if (f.cursorGlow) { mx = e.clientX; my = e.clientY; if (!moveQ) moveQ = requestAnimationFrame(paintCursor); }
        if (f.tilt && e.pointerType === 'mouse') {
            var c = cardOf(e.target);
            if (c !== tilted) {
                untilt();
                if (c) {
                    var r0 = c.getBoundingClientRect();
                    if (r0.width > 720 || r0.height > 640 || c.closest('dialog')) return;     // big panels do not tilt
                    tilted = c; c.style.transition = 'transform .12s ease-out';
                }
            }
            if (tilted) {
                var r = tilted.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
                tilted.style.transform = 'perspective(900px) rotateX(' + (-py * 8).toFixed(2) + 'deg) rotateY(' + (px * 8).toFixed(2) + 'deg)';
            }
        }
    }
    function hook() {
        if (hooked) return; hooked = true;
        document.addEventListener('pointermove', onMove, { passive: true });
        root.addEventListener('mouseleave', function () { untilt(); var d = document.querySelector('#spth-bg .spth-cursor'); if (d) d.classList.remove('on'); });
    }

    function apply(theme) {
        var f = clean(theme);
        if (!f) {
            current = null; root.removeAttribute('data-sth'); root.removeAttribute('data-sth-lite'); untilt();
            var s0 = document.getElementById('spth-style'); if (s0 && s0.parentNode) s0.parentNode.removeChild(s0);
            removeLayers(); if (savedLight !== null) { restoreMode(); savedLight = null; }
            return null;
        }
        current = f;
        var lite = isLite();
        ensureFont(f.headFont); ensureFont(f.bodyFont);
        styleEl().textContent = pageCss(f, lite);
        root.setAttribute('data-sth', '1');
        if (lite) root.setAttribute('data-sth-lite', '1'); else root.removeAttribute('data-sth-lite');
        if (!lite && (f.cursorGlow || f.tilt)) hook();
        whenBody(function () {
            if (current !== f) return;
            savedLight = savedLight === null ? document.body.classList.contains('light-mode') : savedLight;
            if (!root.hasAttribute('data-season')) document.body.classList.toggle('light-mode', f.mode === 'light');
            removeLayers();
            var w = buildLayers(f, lite); w.id = 'spth-bg';
            document.body.insertBefore(w, document.body.firstChild);
        });
        return f;
    }

    /* ------------------------------ cache + "my theme" ------------------------------ */
    var _sb = null;
    function client() {
        if (_sb) return _sb;
        var CFG = window.SPECSOFT_CONFIG || {};
        try {
            _sb = window.getSupabaseClient ? window.getSupabaseClient() : (
                (window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null);
        } catch (e) { _sb = null; }
        return _sb;
    }
    function isEnabled() { try { return localStorage.getItem(KEY_OFF) !== '1'; } catch (e) { return true; } }
    function setEnabled(on) {
        try { if (on) localStorage.removeItem(KEY_OFF); else localStorage.setItem(KEY_OFF, '1'); } catch (e) { /* ignore */ }
        paintMine();
    }
    function readCache() { try { var c = JSON.parse(localStorage.getItem(KEY_MINE) || 'null'); return c && clean(c.theme) ? clean(c.theme) : null; } catch (e) { return null; } }
    function writeCache(f) { try { if (f) localStorage.setItem(KEY_MINE, JSON.stringify({ theme: f, at: Date.now() })); else localStorage.removeItem(KEY_MINE); } catch (e) { /* ignore */ } }
    var mine = null;
    function paintMine() {
        if (previewing || shown) return;
        apply(isEnabled() ? mine : null);
    }
    function setMine(theme) {
        mine = clean(theme); writeCache(mine);
        stopPreview(true); hideShown(true);
        paintMine();
    }
    function loadMine() {
        var sb = client();
        if (!sb) return;
        Promise.resolve(sb.auth.getSession()).then(function (r) {
            var user = r && r.data && r.data.session ? r.data.session.user : null;
            if (!user) { mine = null; writeCache(null); paintMine(); return null; }
            return sb.rpc('my_theme').then(function (res) {
                if (res && res.error) return;           // SQL not installed yet: keep whatever is cached
                mine = clean(res && res.data); writeCache(mine); paintMine();
            });
        }).catch(function () { /* offline: the cached theme stays */ });
    }

    /* ------------------------------ floating bar (preview / viewing another member) ------------------------------ */
    function barStyles() {
        if (document.getElementById('spth-bar-style')) return;
        var s = document.createElement('style'); s.id = 'spth-bar-style';
        s.textContent = '.spth-bar{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100000;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:8px 10px 8px 14px;border-radius:99px;background:rgba(18,18,22,.92);color:#f4f4f5;border:1px solid rgba(255,255,255,.18);box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 13px/1.2 system-ui,sans-serif;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}' +
            '.spth-bar span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
            '.spth-bar button{flex:none;min-height:32px;padding:0 14px;border-radius:99px;border:1px solid rgba(255,255,255,.28);background:#fff;color:#111;font:700 12px system-ui,sans-serif;cursor:pointer}' +
            '.spth-bar button.is-ghost{background:transparent;color:#f4f4f5}';
        (document.head || root).appendChild(s);
    }
    function bar(id, text, buttons) {
        barStyles();
        var old = document.getElementById(id); if (old) old.remove();
        var b = document.createElement('div'); b.className = 'spth-bar'; b.id = id; b.setAttribute('role', 'status');
        var t = document.createElement('span'); t.textContent = text; b.appendChild(t);
        buttons.forEach(function (x) { var k = document.createElement('button'); k.type = 'button'; k.textContent = x[0]; if (x[2]) k.className = 'is-ghost'; k.onclick = x[1]; b.appendChild(k); });
        whenBody(function () { document.body.appendChild(b); });
    }
    function preview(theme, label) {
        var f = clean(theme); if (!f) return;
        previewing = f; apply(f);
        bar('spth-preview', 'Previewing "' + (label || f.name) + '"', [['Stop preview', function () { stopPreview(); }]]);
    }
    function stopPreview(quiet) {
        var b = document.getElementById('spth-preview'); if (b) b.remove();
        if (!previewing) return;
        previewing = null;
        if (!quiet) paintMine();
    }
    function hideShown(quiet) {
        var b = document.getElementById('spth-shown'); if (b) b.remove();
        if (!shown) return;
        shown = null;
        if (!quiet) paintMine();
    }
    // profile pages: wear the member's theme while you look at their profile
    function showFor(userId, name) {
        var sb = client();
        if (!sb || !userId) return;
        try { if (localStorage.getItem(KEY_PROF_OFF) === '1') return; } catch (e) { /* ignore */ }
        Promise.resolve(sb.rpc('themes_for', { p_ids: [String(userId)] })).then(function (res) {
            if (!res || res.error) return;
            var row = (res.data || [])[0], f = row ? clean(row.theme_data) : null;
            if (!f || previewing) return;
            if (mine && JSON.stringify(mine) === JSON.stringify(f)) return;   // it is your own theme already
            shown = f; apply(f);
            bar('spth-shown', (name ? name + "'s" : 'Their') + ' theme: ' + f.name, [
                ['Hide', function () { hideShown(); }, true],
                ['Never show', function () { try { localStorage.setItem(KEY_PROF_OFF, '1'); } catch (e) { /* ignore */ } hideShown(); }, true]]);
        }).catch(function () { /* ignore */ });
    }

    /* ------------------------------ mini live preview (for the editor) ------------------------------ */
    var miniStyled = false;
    function miniStyles() {
        if (miniStyled) return; miniStyled = true;
        var s = document.createElement('style'); s.id = 'spth-mini-style';
        s.textContent = layerCss() + '\n' + keyframes() + '\n.spth-mini .spth-bgwrap{position:absolute}\n' +
            '.spth-mini{position:relative;overflow:hidden;min-height:230px;border-radius:12px;background:var(--bg-base);color:var(--text-primary);font-family:var(--font-sans);isolation:isolate;text-align:left}' +
            '.spth-mini-in{position:relative;z-index:2;padding:16px;display:grid;gap:12px}' +
            '.spth-mini-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:8px;border-bottom:1px solid var(--border-subtle);font-size:12px;color:var(--text-secondary)}' +
            '.spth-mini h4{margin:0;font-size:22px;line-height:1.1}' +
            '.spth-mini p{margin:0;font-size:12.5px;color:var(--text-secondary)}' +
            '.spth-mini-card{padding:12px 14px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--spth-radius)}' +
            '.spth-mini-card strong{display:block;margin-bottom:3px;font-size:13px}' +
            '.spth-mini-btn{display:inline-flex;align-items:center;margin-top:8px;min-height:30px;padding:0 14px;border-radius:99px;background:var(--accent);color:var(--bg-base);font-size:12px;font-weight:700}' +
            '.spth-mini-btn.is-ghost{background:transparent;color:var(--accent);border:1px solid var(--accent);margin-left:6px}' +
            '.spth-mini-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}';
        (document.head || root).appendChild(s);
    }
    function miniPreview(node, theme) {
        var f = clean(theme);
        if (!node) return;
        miniStyles();
        node.textContent = '';
        if (!f) { node.textContent = 'Fill in the colors first.'; return; }
        ensureFont(f.headFont); ensureFont(f.bodyFont);
        var box = document.createElement('div'); box.className = 'spth-mini';
        box.setAttribute('data-sth', '1');
        box.style.cssText = varsCss(f);
        // per-preview scope so several previews on one page do not fight
        var id = 'spthm' + Math.random().toString(36).slice(2, 8);
        box.className += ' ' + id;
        var st = document.createElement('style');
        st.textContent = rules(f, '.' + id, '.' + id + ' :is(h4,h3)').join('\n');
        box.appendChild(st);
        var layers = buildLayers(f); layers.id = ''; box.appendChild(layers);
        var inn = document.createElement('div'); inn.className = 'spth-mini-in';
        inn.innerHTML = '<div class="spth-mini-top"><span>SPECSOFT\u00ae</span><span>Home \u00b7 Store \u00b7 Profile</span></div>' +
            '<h4></h4><p>This is how headings, body text, cards and buttons will look on every page.</p>' +
            '<div class="spth-mini-row"><div class="spth-mini-card"><strong>A card</strong><p>Soft text and borders.</p><span class="spth-mini-btn">Primary</span></div>' +
            '<div class="spth-mini-card"><strong>Another card</strong><p>Glow, radius and style.</p><span class="spth-mini-btn is-ghost">Ghost</span></div></div>';
        inn.querySelector('h4').textContent = f.name;
        box.appendChild(inn);
        node.appendChild(box);
    }

    /* ------------------------------ swatch: a tiny still picture of a theme (store cards) ------------------------------ */
    var swStyled = false;
    function swatch(theme) {
        var f = clean(theme), n = document.createElement('span');
        n.className = 'spth-sw';
        if (!f) return n;
        if (!swStyled) {
            swStyled = true;
            var s = document.createElement('style'); s.id = 'spth-sw-style';
            s.textContent = '.spth-sw{position:relative;display:block;width:100%;height:100%;min-height:74px;overflow:hidden;border-radius:12px;border:1px solid var(--sw-edge);background:var(--sw-bg);color:var(--sw-text);font-family:var(--sw-font)}' +
                '.spth-sw-bar{position:absolute;left:10%;right:10%;top:14%;height:12%;border-radius:99px;background:var(--sw-acc);opacity:.9;box-shadow:0 0 12px var(--sw-acc)}' +
                '.spth-sw-card{position:absolute;left:10%;bottom:12%;width:46%;height:38%;border-radius:8px;background:var(--sw-card);border:1px solid var(--sw-edge);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
                '.spth-sw-aa{position:absolute;right:10%;bottom:12%;font-size:30px;line-height:1;font-weight:700;background:var(--sw-head);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}';
            (document.head || root).appendChild(s);
        }
        ensureFont(f.headFont);
        var st = n.style;
        var swBase = f.bgFill === 'gradient' ? bgGradient(f, true) : f.bg;
        if (f.bgfx.indexOf('orbs') >= 0) swBase = 'radial-gradient(circle at 18% 28%,' + alpha(f.accent, 80) + ',transparent 46%),radial-gradient(circle at 84% 72%,' + alpha(f.accent2 || f.accent, 80) + ',transparent 48%),' + swBase;
        st.setProperty('--sw-bg', swBase);
        st.setProperty('--sw-text', f.text); st.setProperty('--sw-acc', f.accent); st.setProperty('--sw-card', (f.cardStyle === 'liquid' || f.cardStyle === 'glass') ? 'rgba(255,255,255,' + (f.mode === 'light' ? '.55' : '.2') + ')' : f.card);
        st.setProperty('--sw-edge', alpha(f.accent, 45)); st.setProperty('--sw-font', stack(f.headFont));
        st.setProperty('--sw-head', f.headFill === 'gradient' ? 'linear-gradient(90deg,' + f.headColors.join(',') + ')' : 'linear-gradient(' + f.accent + ',' + f.accent + ')');
        var bar = document.createElement('i'); bar.className = 'spth-sw-bar';
        var card = document.createElement('i'); card.className = 'spth-sw-card';
        var aa = document.createElement('b'); aa.className = 'spth-sw-aa'; aa.textContent = 'Aa';
        n.appendChild(bar); n.appendChild(card); n.appendChild(aa);
        return n;
    }

    /* ------------------------------ templates ------------------------------ */
    function T(id, name, o) { o.name = name; return { id: id, name: name, theme: clean(o) }; }
    var TEMPLATES = [
        T('neon', 'Neon Tokyo', { mode: 'dark', bg: '#07060f', card: '#100d1f', text: '#f4f0ff', muted: '#a79cc9', border: '#2a2150', accent: '#ff4fd8', accent2: '#22d3ee',
            bgFill: 'gradient', bgColors: ['#0b0620', '#1b0b3a', '#07243a'], bgAngle: 135, bgFlow: 18, bgfx: ['stars', 'grid', 'vignette'], fxStrength: 60, fxSpeed: 8,
            glow: 55, cardStyle: 'glass', radius: 14, headFont: 'orbitron', bodyFont: 'sans', headWeight: 700, headFill: 'gradient', headColors: ['#ff4fd8', '#22d3ee'], headFlow: 5, headEffect: 'glow' }),
        T('aurora', 'Aurora Night', { mode: 'dark', bg: '#050b14', card: '#0b1624', text: '#e8f4ff', muted: '#8fb1cc', border: '#173049', accent: '#34d399', accent2: '#a78bfa',
            bgFill: 'gradient', bgColors: ['#050b14', '#0a1f33', '#14102e'], bgAngle: 160, bgFlow: 24, bgfx: ['aurora', 'stars'], fxStrength: 70, fxSpeed: 9,
            glow: 40, cardStyle: 'glass', radius: 16, headFont: 'rounded', bodyFont: 'sans', headWeight: 700, headFill: 'gradient', headColors: ['#34d399', '#22d3ee', '#a78bfa'], headFlow: 6, headEffect: 'none' }),
        T('vapor', 'Sunset Vapor', { mode: 'dark', bg: '#140826', card: '#210f3d', text: '#fff1f7', muted: '#d8a7c9', border: '#4a2260', accent: '#ff7ab8', accent2: '#ffb347',
            bgFill: 'gradient', bgColors: ['#1b0a35', '#4a1450', '#a02c5c', '#ff7a45'], bgAngle: 200, bgFlow: 20, bgfx: ['sweep', 'bokeh'], fxStrength: 55, fxSpeed: 7,
            glow: 45, cardStyle: 'glass', radius: 18, headFont: 'righteous', bodyFont: 'rounded', headWeight: 700, headFill: 'gradient', headColors: ['#ffb347', '#ff7ab8'], headFlow: 4, headEffect: 'shimmer' }),
        T('terminal', 'Terminal Green', { mode: 'dark', bg: '#020a04', card: '#06140a', text: '#b9ffcb', muted: '#5fae78', border: '#0f3a1c', accent: '#39ff7a', accent2: '#c6ff3d',
            bgFill: 'solid', bgColors: ['#020a04', '#06140a'], bgAngle: 135, bgFlow: 0, bgfx: ['scanlines', 'grid', 'vignette'], fxStrength: 50, fxSpeed: 10,
            glow: 60, cardStyle: 'neon', radius: 4, headFont: 'vt323', bodyFont: 'mono', headWeight: 700, headFill: 'solid', headColors: ['#39ff7a', '#c6ff3d'], headFlow: 0, headEffect: 'neon' }),
        T('midnight', 'Midnight', { mode: 'dark', bg: '#050816', card: '#0b1226', text: '#e6ecff', muted: '#8d9bc7', border: '#1b2748', accent: '#6ea8ff', accent2: '#a78bfa',
            bgFill: 'gradient', bgColors: ['#050816', '#0a1330', '#050816'], bgAngle: 180, bgFlow: 0, bgfx: ['stars', 'pulse'], fxStrength: 55, fxSpeed: 6,
            glow: 28, cardStyle: 'solid', radius: 14, headFont: 'sans', bodyFont: 'sans', headWeight: 700, headFill: 'solid', headColors: ['#6ea8ff', '#a78bfa'], headFlow: 0, headEffect: 'glow' }),
        T('sakura', 'Sakura Paper', { mode: 'light', bg: '#fff5f8', card: '#ffffff', text: '#3a1f2b', muted: '#9b6b7d', border: '#f4cfdc', accent: '#e8588c', accent2: '#f59e0b',
            bgFill: 'gradient', bgColors: ['#fff5f8', '#ffe3ee', '#fff0d9'], bgAngle: 140, bgFlow: 26, bgfx: ['bokeh', 'dots'], fxStrength: 45, fxSpeed: 9,
            glow: 22, cardStyle: 'solid', radius: 20, headFont: 'fredoka', bodyFont: 'rounded', headWeight: 700, headFill: 'gradient', headColors: ['#e8588c', '#f59e0b'], headFlow: 5, headEffect: 'none' }),
        T('liquid', 'Liquid Glass', { mode: 'dark', bg: '#070b1a', card: '#1a2142', text: '#f5f7ff', muted: '#b4bddb', border: '#3a4575', accent: '#8ab4ff', accent2: '#c4a1ff',
            bgFill: 'gradient', bgColors: ['#0a1030', '#1a1450', '#0b2a4a'], bgAngle: 150, bgFlow: 28, bgfx: ['orbs', 'noise'], fxStrength: 80, fxSpeed: 9,
            glow: 25, cardStyle: 'liquid', radius: 22, headFont: 'outfit', bodyFont: 'inter', headWeight: 600, headFill: 'gradient', headColors: ['#ffffff', '#a9c4ff', '#e0c3ff'], headFlow: 6, headEffect: 'none' }),
        T('frost', 'Frosted Glass', { mode: 'light', bg: '#eaf0ff', card: '#ffffff', text: '#10182e', muted: '#5b6786', border: '#cfd9f5', accent: '#4f7cff', accent2: '#c05cff',
            bgFill: 'gradient', bgColors: ['#dfe9ff', '#f3e6ff', '#e0f7ff'], bgAngle: 140, bgFlow: 30, bgfx: ['orbs'], fxStrength: 70, fxSpeed: 10,
            glow: 15, cardStyle: 'liquid', radius: 22, headFont: 'outfit', bodyFont: 'inter', headWeight: 600, headFill: 'gradient', headColors: ['#1c2b6b', '#4f7cff', '#c05cff'], headFlow: 6, headEffect: 'none' }),
        T('matrix', 'Matrix Core', { mode: 'dark', bg: '#010a03', card: '#04150a', text: '#c8ffd8', muted: '#5fae78', border: '#0f3a1c', accent: '#00ff66', accent2: '#b6ff3d',
            bgFill: 'solid', bgfx: ['matrix', 'scanlines', 'vignette'], fxStrength: 70, fxSpeed: 8, glow: 55, cardStyle: 'neon', radius: 4,
            headFont: 'vt323', bodyFont: 'mono', headWeight: 700, headFill: 'solid', headEffect: 'neon', btnStyle: 'solid', shine: true, intro: 'fade' }),
        T('cyberrain', 'Cyber Rain', { mode: 'dark', bg: '#05060d', card: '#0c0f1d', text: '#e9ecff', muted: '#8b94c4', border: '#232a55', accent: '#00e5ff', accent2: '#ff2bd6',
            bgFill: 'gradient', bgType: 'linear', bgMove: 'slide', bgColors: ['#05060d', '#0b0f2a', '#150a2e'], bgAngle: 170, bgFlow: 30, bgfx: ['rain', 'lightning', 'vignette'], fxStrength: 65, fxSpeed: 8,
            glow: 50, cardStyle: 'glass', radius: 12, headFont: 'orbitron', bodyFont: 'inter', headWeight: 700, headFill: 'gradient', headColors: ['#00e5ff', '#ff2bd6'], headFlow: 5, headEffect: 'neon',
            borderFx: 'gradient', btnStyle: 'gradient', shine: true, cursorGlow: true, intro: 'fade' }),
        T('meshdream', 'Mesh Dream', { mode: 'dark', bg: '#0d0820', card: '#1a1236', text: '#fdf6ff', muted: '#c3b2e6', border: '#43336f', accent: '#ff7ad9', accent2: '#7aa7ff',
            bgFill: 'gradient', bgType: 'mesh', bgMove: 'breathe', bgColors: ['#ff7ad9', '#7aa7ff', '#8dffd0', '#ffc27a', '#b17aff', '#ff7a7a'], bgAngle: 135, bgFlow: 22, bgfx: ['petals', 'noise'], fxStrength: 60, fxSpeed: 9,
            glow: 35, cardStyle: 'tint', radius: 20, headFont: 'sora', bodyFont: 'jakarta', headWeight: 700, headFill: 'gradient', headColors: ['#ff7ad9', '#ffc27a', '#8dffd0', '#7aa7ff'], headFlow: 6, headEffect: 'none',
            borderFx: 'animated', btnStyle: 'gradient', shine: true, tilt: true, intro: 'blur' }),
        T('starfall', 'Starfall', { mode: 'dark', bg: '#04030f', card: '#0c0a24', text: '#efeaff', muted: '#9a93c9', border: '#2b2560', accent: '#9b8cff', accent2: '#4de2ff',
            bgFill: 'gradient', bgType: 'conic', bgMove: 'rotate', bgColors: ['#04030f', '#14083a', '#0a2a4a', '#2a0a3a', '#04030f'], bgAngle: 0, bgFlow: 90, bgfx: ['stars', 'meteors', 'vignette'], fxStrength: 75, fxSpeed: 6,
            glow: 30, cardStyle: 'liquid', radius: 20, headFont: 'outfit', bodyFont: 'inter', headWeight: 600, headFill: 'gradient', headColors: ['#ffffff', '#b9aeff', '#4de2ff'], headFlow: 7, headEffect: 'none',
            btnStyle: 'gradient', cursorGlow: true, timeTint: true, intro: 'blur' }),
        T('paper', 'Paper', { mode: 'light', bg: '#f6f4ef', card: '#fffdf8', text: '#1c1b18', muted: '#6b675d', border: '#e3ded2', accent: '#2f6fed', accent2: '#2f6fed',
            bgFill: 'solid', bgColors: ['#f6f4ef', '#fffdf8'], bgAngle: 135, bgFlow: 0, bgfx: ['noise'], fxStrength: 30, fxSpeed: 8,
            glow: 0, cardStyle: 'solid', radius: 10, headFont: 'playfair', bodyFont: 'sans', headWeight: 700, headFill: 'solid', headColors: ['#2f6fed', '#2f6fed'], headFlow: 0, headEffect: 'none' })
    ];

    window.SpecThemes = {
        FONTS: FONTS, BGFX: BGFX, CARD_STYLES: CARD_STYLES, HEAD_FX: HEAD_FX, BG_TYPES: BG_TYPES, BG_MOVES: BG_MOVES, BORDER_FX: BORDER_FX, BTN_STYLES: BTN_STYLES, INTROS: INTROS, LIMITS: LIMITS, NAME_MAX: NAME_MAX, TEMPLATES: TEMPLATES,
        clean: clean, ensureFont: ensureFont, apply: apply, preview: preview, stopPreview: stopPreview, setMine: setMine, showFor: showFor,
        miniPreview: miniPreview, swatch: swatch, setEnabled: setEnabled, isEnabled: isEnabled, setLite: setLite, isLite: isLite
    };

    /* ------------------------------ start ------------------------------ */
    if (AUTO) {
        mine = readCache();
        paintMine();                                   // instant: the last theme this device saw, no flash
        var go = function () { loadMine(); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(go, 0); }); else setTimeout(go, 0);
    }
})();
