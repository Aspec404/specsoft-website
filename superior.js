/* ==========================================================================
   SPECSOFT® — Superior cosmetics (superior.js)
   Needs: supabase-config.js, supabase-membership.sql + supabase-membership-cosmetics.sql,
          avatar-frames.js and name-titles.js (load those FIRST), superior.css.
   Add to any page that shows avatars or names (chats.html, profile.html, ...):
       <script src="superior.js" defer></script>

   What it does for every member whose Superior is active:
     - golden profile frame      (only when they have NOT equipped a frame of their own)
     - SUPERIOR profile title    (only when they have NOT equipped a title of their own)
     - golden chat bubbles with a crown   (chats: needs the one-line data-uid edit in chats.js)
     - gold interface accents    (for the signed-in Superior member only; they can switch it off)
     - gold crown on the account chip in the top bar (HUD bar + mobile header), on every page
     - a welcome popup that offers to equip the member's Superior frame / title / theme. It appears when staff grant or
       extend Superior (even while the member is already on the site) or add new items; Cancel keeps it quiet until the
       next grant, "Do not show me this again" turns it off

   Public API (window.SpecSuperior)
     has(userId)        true if that member is known to be Superior
     forUsers([ids])    Promise, fills the cache for those members
     mine()             true if the signed-in member is Superior
     setGoldUi(on)      turn the gold interface accents on / off for this browser
   ========================================================================== */
(function () {
    'use strict';
    if (window.SpecSuperior) return;

    var CFG = window.SPECSOFT_CONFIG || {};
    var TTL = 5 * 60 * 1000;
    var UI_KEY = 'specsoft.superior.goldUi';

    var GOLD_FRAME = null, DEFAULT_FRAME = {
        v: 2, shape: 'circle', avatarShape: false,
        layers: [
            { type: 'gradient', colors: ['#fff1b8', '#f5c542', '#b8860b', '#f5c542'], dir: 1, width: 3.5, gap: 1, arc: 100, speed: 7 },
            { type: 'sparkles', colors: ['#fff3b0', '#f5c542', '#ffffff'], dir: 1, size: 7, count: 5, gap: 3, speed: 12, pulseSpeed: 2 },
            { type: 'glow', colors: ['#f5c542'], dir: 1, width: 1, blur: 10, gap: 1, opacity: 55 }
        ]
    };
    var GOLD_TITLE = {
        v: 1, text: 'SUPERIOR', font: 'engrave', caps: true, spacing: 2, weight: 700,
        fill: 'gradient', colors: ['#fff1b8', '#f5c542', '#b8860b'], angle: 90, flow: 4,
        effect: 'shimmer', speed: 3, left: '\u265b'
    };

    var sb = null;
    function client() {
        if (sb) return sb;
        try {
            sb = window.getSupabaseClient ? window.getSupabaseClient()
                : ((window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null);
        } catch (e) { sb = null; }
        return sb;
    }

    /* ---------- who is Superior (batched + cached) ---------- */
    var cache = new Map();             // userId -> { at, on }
    var myId = null;

    function fresh(id) { var c = cache.get(id); return c && Date.now() - c.at < TTL ? c : null; }
    function norm(id) { return String(id || '').toLowerCase(); }
    var mineOn = false;                 // set from my_membership, which works even if superior_ids is missing
    function has(id) { id = norm(id); if (mineOn && id && id === myId) return true; var c = cache.get(id); return !!(c && c.on); }

    function forUsers(ids) {
        var c = client();
        var want = Array.from(new Set((ids || []).map(norm).filter(Boolean))).filter(function (id) { return !fresh(id); });
        if (!c || !want.length) return Promise.resolve();
        var chunks = [];
        for (var i = 0; i < want.length; i += 200) chunks.push(want.slice(i, i + 200));
        return Promise.all(chunks.map(function (chunk) {
            return Promise.resolve(c.rpc('superior_ids', { p_ids: chunk })).then(function (res) {
                var now = Date.now(), on = new Set();
                if (res && !res.error) (res.data || []).forEach(function (r) { on.add(norm(typeof r === 'object' && r ? (r.superior_ids || r.user_id) : r)); });
                var failed = !!(res && res.error);
                if (failed && !forUsers.warned) { forUsers.warned = true; console.warn('[superior] superior_ids failed (run supabase-membership-cosmetics.sql in Supabase):', res.error.message); }
                // on an error remember "not Superior" for only 30s so a missing SQL file does not hammer the server
                chunk.forEach(function (id) { cache.set(id, { at: failed ? now - TTL + 30000 : now, on: on.has(id) }); });
            }).catch(function () {
                chunk.forEach(function (id) { cache.set(id, { at: Date.now() - TTL + 30000, on: false }); });
            });
        }));
    }

    /* ---------- apply the cosmetics ---------- */
    var pending = new Set();
    var timer = null;

    function queue(node) {
        if (!node || node.nodeType !== 1) return;
        pending.add(node);
        if (!timer) timer = setTimeout(run, 60);
    }

    function collect(root) {
        if (!root || root.nodeType !== 1) return;
        if (root.matches && root.matches('[data-sf-uid],[data-spt-uid],.ch-msg[data-uid]')) queue(root);
        if (root.querySelectorAll) root.querySelectorAll('[data-sf-uid],[data-spt-uid],.ch-msg[data-uid]').forEach(queue);
    }

    function uidOf(node) { return norm(node.getAttribute('data-sf-uid') || node.getAttribute('data-spt-uid') || node.getAttribute('data-uid')); }

    // the Superior frame staff picked in the store (an uploaded image frame); falls back to the built-in gold one
    var framePromise = null;
    function loadFrame() {
        if (framePromise) return framePromise;
        var c = client();
        framePromise = !c ? Promise.resolve() : Promise.resolve(c.rpc('superior_frame')).then(function (res) {
            var f = res && !res.error && res.data && window.SpecFrames ? window.SpecFrames.clean(res.data) : null;
            if (f) GOLD_FRAME = f;
        }).catch(function () { /* keep the built-in frame */ });
        return framePromise;
    }

    function run() {
        timer = null;
        var nodes = Array.from(pending); pending.clear();
        var ids = nodes.map(uidOf);
        Promise.all([forUsers(ids), loadFrame()]).then(function () {
            // give avatar-frames.js / name-titles.js a moment to put a member's OWN frame or title first
            var wait = (window.SpecFrames && window.SpecFrames.forUsers) ? window.SpecFrames.forUsers(ids) : Promise.resolve();
            var wait2 = (window.SpecTitles && window.SpecTitles.forUsers) ? window.SpecTitles.forUsers(ids) : Promise.resolve();
            return Promise.all([wait, wait2]);
        }).then(function () { return new Promise(function (r) { setTimeout(r, 160); }); }).then(function () {
            nodes.forEach(decorate);
        });
    }

    function decorate(node) {
        if (!node.isConnected) return;
        var id = uidOf(node);
        if (!has(id)) {
            if (node.classList.contains('ch-msg')) node.removeAttribute('data-superior');
            return;
        }
        if (node.hasAttribute('data-sf-uid') && window.SpecFrames && !node.classList.contains('sf-has')) {
            window.SpecFrames.apply(node, GOLD_FRAME || DEFAULT_FRAME);
        }
        if (node.hasAttribute('data-spt-uid') && window.SpecTitles && !node.classList.contains('spt-has')) {
            window.SpecTitles.apply(node, GOLD_TITLE);
        }
        if (node.classList.contains('ch-msg')) node.setAttribute('data-superior', '1');
    }

    function start() {
        collect(document.body);
        new MutationObserver(function (list) {
            list.forEach(function (m) {
                if (m.type === 'childList') { m.addedNodes.forEach(collect); crownSoon(); }
                // a member took off their own frame / title: put the gold one back
                else if (m.type === 'attributes' && m.target.matches && m.target.matches('[data-sf-uid],[data-spt-uid]')) queue(m.target);
            });
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        loadMine();
        watchAuth();
    }

    /* ---------- the signed-in member: gold interface accents ---------- */
    function goldUiOn() { try { return localStorage.getItem(UI_KEY) !== 'off'; } catch (e) { return true; } }
    var CROWN_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7zm2.6 13h12.8v1.5H5.6V20z"/></svg>';
    // a small gold crown on the signed-in member's account chip (made by main.js: .sp-chip), so it shows on every page
    function crownChips() {
        var on = has(myId);
        document.querySelectorAll('.sp-chip').forEach(function (chip) {
            var cur = chip.querySelector('.sp-crown');
            if (!on) { if (cur) cur.remove(); return; }
            if (cur) return;
            var c = document.createElement('span');
            c.className = 'sp-crown';
            c.title = 'SPECSOFT Superior member';
            c.setAttribute('role', 'img');
            c.setAttribute('aria-label', 'SPECSOFT Superior member');
            c.innerHTML = CROWN_SVG;
            (chip.querySelector('.sp-av-wrap') || chip).appendChild(c);
        });
    }
    var crownTimer = null;
    function crownSoon() { if (!crownTimer) crownTimer = setTimeout(function () { crownTimer = null; crownChips(); }, 30); }
    function paintUi() { document.body.classList.toggle('sp-superior', has(myId) && goldUiOn()); crownChips(); }
    function setGoldUi(on) {
        try { localStorage.setItem(UI_KEY, on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
        paintUi();
    }
    /* ---------- welcome popup: equip your Superior frame / title / theme ---------- */
    var ICON_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    var SLOT_INFO = {
        // title = name tag, frame = picture frame with a person, theme = paint palette
        title: { label: 'Title', rpc: 'store_equip_title', col: 'title_item',
            icon: ICON_OPEN + '<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9z" transform="translate(0 0.5) scale(0.96)"/><circle cx="7.6" cy="7.6" r="1.4" fill="currentColor" stroke="none"/></svg>' },
        frame: { label: 'Frame', rpc: 'store_equip', col: 'frame_item',
            icon: ICON_OPEN + '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="10" r="3"/><path d="M6.5 19c.9-2.6 3-4 5.5-4s4.6 1.4 5.5 4"/></svg>' },
        theme: { label: 'Theme', rpc: 'store_equip_theme', col: 'theme_item',
            icon: ICON_OPEN + '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-.9-.6-1.4-.6-2.2 0-.9.7-1.5 1.7-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1.1" fill="currentColor" stroke="none"/><circle cx="10" cy="7" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="7" r="1.1" fill="currentColor" stroke="none"/></svg>' }
    };
    var SLOT_ORDER = ['title', 'frame', 'theme'];
    var busy = false, pollStarted = false, lastCheck = 0, why = 'not checked yet';     // why = the reason the popup did or did not show (SpecSuperior.diagnose())

    // per-member, per-browser memory: equipSeen = the item set already offered, equipExp = the Superior end date
    // already seen (a change means staff granted or extended Superior), equipNever = "do not show me this again"
    function ls(name) { try { return localStorage.getItem('specsoft.superior.' + name + '.' + myId) || ''; } catch (e) { return ''; } }
    function lsSet(name, v) { try { localStorage.setItem('specsoft.superior.' + name + '.' + myId, v); } catch (e) { /* storage blocked */ } }

    // Superior ended: drop the Superior frame / title / theme this member still has on (the server already hides them from everyone).
    // Checked at most every 6 hours per browser, so normal members do not pay for it on every page.
    var cleanedAt = 0;
    function expireCleanup() {
        var c = client();
        if (!c || !myId || has(myId)) return Promise.resolve();
        var last = Number(ls('cleanAt')) || 0;
        if (Date.now() - Math.max(last, cleanedAt) < 6 * 3600 * 1000) return Promise.resolve();
        cleanedAt = Date.now(); lsSet('cleanAt', String(cleanedAt));
        return Promise.resolve(c.rpc('superior_cleanup')).then(function (res) {
            var gone = (res && !res.error && res.data && res.data.cleared) || [];
            if (gone.indexOf('frame') >= 0 && window.SpecFrames && window.SpecFrames.setMine) window.SpecFrames.setMine(myId, null);
            if (gone.indexOf('title') >= 0 && window.SpecTitles && window.SpecTitles.setMine) window.SpecTitles.setMine(myId, null);
            if (gone.indexOf('theme') >= 0 && window.SpecThemes && window.SpecThemes.setMine) window.SpecThemes.setMine(null);
        }).catch(function () { /* superior_cleanup not installed yet: run supabase-membership-expiry.sql */ });
    }

    // Asks my_membership: also keeps the gold look in sync, so a staff grant shows up WITHOUT a refresh.
    function checkGrant(force, live) {
        var c = client();
        if (!c || !myId) { why = 'not signed in on this page'; return Promise.resolve(); }
        if (busy) { why = 'a check is already running, try again in a few seconds'; return Promise.resolve(); }
        busy = true; lastCheck = Date.now();
        return Promise.resolve(c.rpc('my_membership')).then(function (res) {
            var m = res && !res.error && res.data;
            if (!m) { why = 'my_membership failed: ' + (res && res.error ? res.error.message : 'no data'); return; }
            var active = !!m.active;
            mineOn = active;
            if (!active) cache.set(myId, { at: Date.now(), on: false });
            paintUi();
            if (active) { cleanedAt = 0; try { localStorage.removeItem('specsoft.superior.cleanAt.' + myId); } catch (e) { /* ignore */ } }
            if (!active) { why = 'my_membership says Superior is NOT active on this account'; return expireCleanup(); }
            var exp = String(m.expires_at || '');
            var granted = ls('equipExp') !== exp;           // new Superior, or staff added days since this browser last saw it
            return offerEquip(c, exp, granted, !!force, !!live);
        }).catch(function (e) { why = 'check crashed: ' + (e && e.message); }).then(function () { busy = false; });
    }

    function offerEquip(c, exp, granted, force, live) {
        if (document.getElementById('spEquipPop')) { why = 'the popup is already open'; return Promise.resolve(); }
        if (!force && ls('equipNever') === '1') { why = 'you pressed "Do not show me this again" in this browser (run SpecSuperior.setEquipPrompt(true) to undo)'; return Promise.resolve(); }
        // a grant noticed while the member is already on the page: staff give the items one by one right after the days,
        // so wait a moment first. On a normal page load there is no wait.
        return new Promise(function (r) { setTimeout(r, live && granted && !force ? 4000 : 0); }).then(function () {
            return Promise.all([
                Promise.resolve(c.rpc('superior_equip_items')),       // new: every Superior item the member owns (supabase-membership-equip.sql)
                Promise.resolve(c.from('user_equipped').select('frame_item,title_item,theme_item').eq('user_id', myId).maybeSingle()),
                Promise.resolve(c.rpc('superior_owned_items'))        // older: owned Superior items that are switched off in the store
            ]);
        }).then(function (r) {
            var a = (r[0] && !r[0].error && Array.isArray(r[0].data)) ? r[0].data : [];
            var b = (r[2] && !r[2].error && Array.isArray(r[2].data)) ? r[2].data : [];
            var seenIds = {}, owned = [];
            a.concat(b).forEach(function (i) { if (i && i.id && !seenIds[i.id]) { seenIds[i.id] = true; owned.push(i); } });
            var worn = (r[1] && !r[1].error && r[1].data) || {};
            if (r[0] && r[0].error && r[2] && r[2].error) { why = 'both item lookups failed. superior_equip_items (' + r[0].status + '): ' + r[0].error.message + ' | superior_owned_items (' + r[2].status + '): ' + r[2].error.message + ' (run supabase-membership-equip.sql)'; return; }
            if (r[1] && r[1].error) console.warn('[superior] user_equipped lookup failed:', r[1].error.message);
            var rows = [];
            SLOT_ORDER.forEach(function (slot) {
                var it = owned.filter(function (i) { return i && i.id && i.category === slot; })[0];
                if (it) rows.push({ slot: slot, item: it, on: worn[SLOT_INFO[slot].col] === it.id });
            });
            var sig = rows.map(function (x) { return x.item.id; }).sort().join(',');
            if (!rows.length) { why = 'found ' + owned.length + ' Superior item(s) you own, none with category frame/title/theme' + (owned.length ? ' (categories: ' + owned.map(function (i) { return i && i.category; }).join(', ') + ')' : (r[0] && r[0].error ? ' (superior_equip_items is missing: run supabase-membership-equip.sql. Also staff must give you the items and list them in the Superior items panel)' : ' (staff must give you the items with Give Superior items, and list them in the Store Manager Superior items panel)')); if (!force) lsSet('equipExp', exp); return; }
            if (rows.every(function (x) { return x.on; })) { why = 'you already have every Superior item equipped'; if (!force) { lsSet('equipSeen', sig); lsSet('equipExp', exp); } return; }
            if (!force && !granted && ls('equipSeen') === sig) { why = 'nothing new since the popup was last shown or cancelled (it comes back after the next staff grant)'; return; }
            why = 'popup shown';
            showEquipPopup(c, rows, sig, exp);
        }).catch(function (e) { why = 'popup check crashed: ' + (e && e.message); });
    }

    function showEquipPopup(c, rows, sig, exp) {
        if (document.getElementById('spEquipPop')) return;
        var changed = false;
        var back = document.createElement('div');
        back.id = 'spEquipPop';
        back.className = 'sp-pop';
        back.innerHTML = '<div class="sp-pop-card" role="dialog" aria-modal="true" aria-labelledby="spPopT">' +
            '<div class="sp-pop-crown">' + CROWN_SVG + '</div>' +
            '<h3 id="spPopT">Welcome to Superior!</h3>' +
            '<p class="sp-pop-sub">Your Superior items are ready. Equip them to wear them everywhere on SPECSOFT.</p>' +
            '<div class="sp-pop-rows"></div>' +
            '<p class="sp-pop-msg" role="status" aria-live="polite"></p>' +
            '<div class="sp-pop-foot"><button type="button" class="sp-pop-all">Equip all</button><button type="button" class="sp-pop-later">Cancel</button></div>' +
            '<button type="button" class="sp-pop-never">Do not show me this again</button></div>';
        var list = back.querySelector('.sp-pop-rows'), msg = back.querySelector('.sp-pop-msg');
        var all = back.querySelector('.sp-pop-all'), later = back.querySelector('.sp-pop-later'), never = back.querySelector('.sp-pop-never');

        function equip(row, btn) {
            btn.disabled = true;
            return Promise.resolve(c.rpc(SLOT_INFO[row.slot].rpc, { p_item: row.item.id })).then(function (res) {
                if (res && res.error) throw new Error(res.error.message || 'failed');
                row.on = true; changed = true;
                btn.textContent = 'Equipped'; btn.classList.add('is-done');
                return true;
            }).catch(function () {
                btn.disabled = false;
                msg.textContent = 'Could not equip the ' + SLOT_INFO[row.slot].label.toLowerCase() + '. You can still do it from the Store.';
                return false;
            });
        }
        var btns = [];
        rows.forEach(function (row) {
            var d = document.createElement('div'); d.className = 'sp-pop-row';
            var ic = document.createElement('span'); ic.className = 'sp-pop-ic'; ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = SLOT_INFO[row.slot].icon;
            var tx = document.createElement('span'); tx.className = 'sp-pop-tx';
            var s1 = document.createElement('small'); s1.textContent = SLOT_INFO[row.slot].label;
            var s2 = document.createElement('strong'); s2.textContent = row.item.name || ('Superior ' + SLOT_INFO[row.slot].label.toLowerCase());
            tx.appendChild(s1); tx.appendChild(s2);
            var b = document.createElement('button'); b.type = 'button'; b.className = 'sp-pop-btn';
            if (row.on) { b.textContent = 'Equipped'; b.disabled = true; b.classList.add('is-done'); }
            else { b.textContent = 'Equip'; b.addEventListener('click', function () { equip(row, b); }); }
            btns.push({ row: row, btn: b });
            d.appendChild(ic); d.appendChild(tx); d.appendChild(b); list.appendChild(d);
        });

        function close(forever) {
            lsSet('equipSeen', sig); lsSet('equipExp', exp);       // Cancel: quiet until staff grant or add something new
            if (forever === true) lsSet('equipNever', '1');         // Do not show me this again: never
            document.removeEventListener('keydown', onKey, true);
            back.remove();
            if (changed) location.reload();          // so the new frame, title and theme show up right away
        }
        function onKey(e) { if (e.key === 'Escape') close(); }
        all.addEventListener('click', function () {
            all.disabled = true;
            var todo = btns.filter(function (x) { return !x.row.on; });
            todo.reduce(function (p, x) { return p.then(function () { return equip(x.row, x.btn); }); }, Promise.resolve()).then(function () {
                if (btns.every(function (x) { return x.row.on; })) { msg.textContent = 'All equipped!'; setTimeout(close, 900); }
                else all.disabled = false;
            });
        });
        later.addEventListener('click', function () { close(); });
        never.addEventListener('click', function () { close(true); });
        back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
        document.addEventListener('keydown', onKey, true);
        document.body.appendChild(back);
        (btns.filter(function (x) { return !x.row.on; })[0] || { btn: later }).btn.focus();
    }

    // re-check now and then, so a staff grant shows up while the member is already on the site
    function startPoll() {
        if (pollStarted) return;
        pollStarted = true;
        setInterval(function () { if (!document.hidden) checkGrant(false, true); }, 60000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastCheck > 15000) checkGrant(false, true); });
    }

    function loadMine() {
        var c = client();
        if (!c) return;
        c.auth.getSession().then(function (s) {
            var u = s && s.data && s.data.session && s.data.session.user;
            if (!u) { myId = null; mineOn = false; paintUi(); return; }
            myId = norm(u.id);
            return forUsers([myId]).then(function () {
                if (has(myId)) return;
                // superior_ids is missing or says no: ask my_membership (this only ever reads the member's OWN row)
                return Promise.resolve(c.rpc('my_membership')).then(function (r) {
                    mineOn = !!(r && !r.error && r.data && r.data.active);
                }).catch(function () { /* keep false */ });
            }).then(paintUi).then(expireCleanup).then(function () { setTimeout(checkGrant, 1200); startPoll(); });
        }).catch(function () { /* signed out */ });
    }
    function watchAuth() {
        var c = client();
        if (c && c.auth && c.auth.onAuthStateChange) c.auth.onAuthStateChange(function () { setTimeout(loadMine, 0); });
    }

    window.SpecSuperior = {
        offerEquip: function () { return checkGrant(true); },                            // show the equip popup now
        diagnose: function () { return checkGrant(true).then(function () { return why; }); },   // tells you why the popup did or did not show
        setEquipPrompt: function (on) { if (myId) lsSet('equipNever', on ? '' : '1'); },   // false = never show it again, true = allow it again
        has: has, forUsers: forUsers, mine: function () { return has(myId); }, setGoldUi: setGoldUi };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
