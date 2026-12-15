/* ==========================================================================
   SPECSOFT® chats-app.js  (make chats feel like a real app)
   Load AFTER chats-mobile.js:   <script src="chats-app.js?v=1"></script>

   1. The "+" menu next to the message box (phones / the SPECSOFT app).
      It just presses the buttons that already exist (attach, GIF, code, bug),
      so nothing in chats.js had to change.
   2. Swipe navigation (touch only, screens 1100px wide and smaller):
        - chat list:  swipe RIGHT  -> the side menu follows your finger
        - chat list:  swipe LEFT   -> the open chat slides in (only if a chat is open)
        - in a chat:  swipe RIGHT from the top bar or the very left edge -> back to the chat list
        - side menu open: swipe LEFT -> it follows your finger and closes
      Swiping a message to the right still replies (chats-mobile.js), nothing changed there.
   ========================================================================== */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var root = document.documentElement;
    var mqPhone = window.matchMedia ? window.matchMedia('(max-width: 700px)') : null;
    var mqPager = window.matchMedia ? window.matchMedia('(max-width: 1100px)') : null;

    /* ---- app mode: phones + the SPECSOFT app get the new composer ---- */
    function syncMode() {
        var on = root.classList.contains('in-app') || !!(mqPhone && mqPhone.matches);
        root.classList.toggle('ch-appmode', on);
        if (!on) closePlus();
    }

    /* ======================================================================
       1. THE "+" MENU
       ====================================================================== */
    var plusBtn = null, plusMenu = null;

    function closePlus() {
        if (!plusMenu || plusMenu.hidden) return;
        plusMenu.hidden = true;
        if (plusBtn) plusBtn.setAttribute('aria-expanded', 'false');
    }

    var toastTimer = null;
    function toast(msg) {
        var t = $('chToast');
        if (!t) return;
        var host = document.querySelector('dialog[open]') || document.body;
        if (t.parentNode !== host) host.appendChild(t);
        t.textContent = msg;
        void t.offsetWidth;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
    }

    function openPlus() {
        // tidy the other pop-ups first
        var dev = $('chDevMenu');
        if (dev && !dev.hidden) { dev.hidden = true; if ($('chDevBtn')) $('chDevBtn').setAttribute('aria-expanded', 'false'); }
        var em = $('chEmoji');
        if (em && !em.hidden && em.parentNode === plusMenu.parentNode) {
            em.hidden = true;
            if ($('chEmojiBtn')) $('chEmojiBtn').setAttribute('aria-expanded', 'false');
        }
        var gif = $('chGif');
        if (gif && !gif.hidden && $('chGifBtn')) $('chGifBtn').click();          // toggles the GIF panel closed
        plusMenu.hidden = false;
        plusBtn.setAttribute('aria-expanded', 'true');
    }

    function initPlus() {
        plusBtn = $('chPlusBtn');
        plusMenu = $('chPlusMenu');
        if (!plusBtn || !plusMenu) return;
        var attach = $('chAttachBtn');

        plusBtn.addEventListener('click', function () {
            if (plusBtn.disabled) return;
            if (plusMenu.hidden) openPlus(); else closePlus();
        });

        plusMenu.addEventListener('click', function (e) {
            var item = e.target.closest ? e.target.closest('[data-act]') : null;
            if (!item) return;
            var act = item.getAttribute('data-act');
            var file = $('chFileInput');
            closePlus();

            if (act === 'images' || act === 'files') {
                if (file) { if (act === 'images') file.accept = 'image/*,video/*'; else file.removeAttribute('accept'); }
                if (attach) attach.click();                                       // opens the file picker (chats.js already handles what comes back)
                if (file) file.removeAttribute('accept');                         // the picker has read it; the PC attach button stays unrestricted
            } else if (act === 'gif') {
                setTimeout(function () { if ($('chGifBtn')) $('chGifBtn').click(); }, 0);
            } else if (act === 'code') {
                setTimeout(function () { if ($('chDevCode')) $('chDevCode').click(); }, 0);
            } else if (act === 'bug') {
                setTimeout(function () { if ($('chDevBug')) $('chDevBug').click(); }, 0);
            } else if (act === 'poll') {
                toast('Polls are coming soon');
            }
        });

        // tap anywhere else, or press Escape, to close it
        document.addEventListener('click', function (e) {
            if (plusMenu.hidden) return;
            if (plusMenu.contains(e.target) || plusBtn.contains(e.target)) return;
            closePlus();
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePlus(); });

        // the "+" locks and unlocks together with the old attach button (chats.js disables it when a chat is read-only)
        function syncLock() {
            plusBtn.disabled = !!(attach && attach.disabled);
            if (plusBtn.disabled) closePlus();
        }
        if (attach && window.MutationObserver) {
            new MutationObserver(syncLock).observe(attach, { attributes: true, attributeFilter: ['disabled'] });
        }
        syncLock();

        // leaving the chat (or switching screens) closes it
        var app = $('chApp');
        if (app && window.MutationObserver) {
            new MutationObserver(closePlus).observe(app, { attributes: true, attributeFilter: ['data-view'] });
        }
    }

    /* ======================================================================
       2. SWIPE NAVIGATION
       ====================================================================== */
    function initPager() {
        var app = $('chApp'), list = $('chList'), main = $('chMain'), side = $('chSide'), scrim = $('chScrim');
        if (!app || !list || !main || !side || !scrim) return;

        var PARALLAX = 28;          // % the chat list moves while the chat covers it (matches chats-app.css)
        var EDGE = 22;              // px: chats-mobile.js ignores reply-swipes that start left of this, so this strip is ours
        var SKIP = 'input, textarea, select, video, audio, pre, [contenteditable="true"], .ch-notes-scroll, .ch-imgtray-row, .ch-emoji, .ch-gif, .ch-quick, .ch-members, .ch-viewer';
        var G = null;

        function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
        function view() { return app.dataset.view || 'list'; }
        function convoOpen() { var c = $('chConvo'); return !!c && !c.hidden; }

        function blocked() {
            if (!mqPager || !mqPager.matches) return true;                       // PC layout: no swiping
            if (document.querySelector('dialog[open]')) return true;             // a dialog or the image viewer is open
            var gate = $('chGate'); if (gate && !gate.hidden) return true;       // loading / locked screen
            var mem = $('chMembers'); if (mem && !mem.hidden) return true;
            var emo = $('chEmoji'); if (emo && !emo.hidden) return true;
            if (plusMenu && !plusMenu.hidden) return true;
            return false;
        }

        function clearInline() {
            [list, main].forEach(function (el) { el.style.transform = ''; el.style.opacity = ''; el.style.visibility = ''; });
            side.style.transform = ''; side.style.visibility = ''; side.style.boxShadow = '';
            scrim.style.opacity = '';
        }

        function paint() {
            var w = G.w, dx = G.dx, p, x;
            if (G.mode === 'back') {
                p = clamp(dx / w, 0, 1);
                main.style.transform = 'translate3d(' + (p * w) + 'px,0,0)';
                list.style.visibility = 'visible';
                list.style.opacity = String(0.35 + 0.65 * p);
                list.style.transform = 'translate3d(' + (-PARALLAX * (1 - p)) + '%,0,0)';
            } else if (G.mode === 'to-chat') {
                p = clamp(-dx / w, 0, 1);
                main.style.visibility = 'visible';
                main.style.transform = 'translate3d(' + ((1 - p) * w) + 'px,0,0)';
                list.style.transform = 'translate3d(' + (-PARALLAX * p) + '%,0,0)';
                list.style.opacity = String(1 - 0.65 * p);
            } else if (G.mode === 'drawer-open') {
                x = clamp(dx, 0, G.sw);
                p = x / G.sw;
                side.style.visibility = 'visible';
                side.style.boxShadow = '18px 0 50px rgba(0,0,0,0.5)';
                side.style.transform = 'translate3d(' + (x - G.sw * 1.02) + 'px,0,0)';
                scrim.style.opacity = String(p);
            } else {                                                              // drawer-close
                x = clamp(dx, -G.sw, 0);
                p = -x / G.sw;
                side.style.transform = 'translate3d(' + x + 'px,0,0)';
                scrim.style.opacity = String(1 - p);
            }
            G.p = p;
        }

        function speed(g) {                                                       // px per ms in the direction of the action
            var s = g.samples, last = s[s.length - 1], first = last;
            for (var i = s.length - 1; i >= 0; i--) { if (last.t - s[i].t <= 100) first = s[i]; else break; }
            var vx = (last.x - first.x) / ((last.t - first.t) || 1);
            return (g.mode === 'back' || g.mode === 'drawer-open') ? vx : -vx;
        }

        function swallowClick() {                                                 // the finger lifting must not also "tap" what is underneath
            function stop(ev) { if (ev.isTrusted === false) return; ev.stopPropagation(); ev.preventDefault(); }   // only real taps, never our own programmatic clicks
            window.addEventListener('click', stop, true);
            setTimeout(function () { window.removeEventListener('click', stop, true); }, 350);
        }

        document.addEventListener('pointerdown', function (e) {
            if (G || e.pointerType === 'mouse' || !e.isPrimary || blocked()) return;
            var t = e.target;
            if (!t || !t.closest || !app.contains(t)) return;

            var mode;
            if (app.classList.contains('is-drawer')) {
                if (!(t.closest('.ch-side') || t.closest('.ch-scrim'))) return;
                mode = 'drawer-close';
            } else if (view() === 'list') {
                if (!t.closest('.ch-list') || t.closest(SKIP)) return;
                mode = 'list';                                                    // right = side menu, left = open chat (decided once the finger moves)
            } else {
                var atEdge = e.clientX < EDGE;
                if (!atEdge && !t.closest('.ch-convo-head')) return;
                if (!atEdge && t.closest(SKIP)) return;
                mode = 'back';
            }
            G = { mode: mode, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, p: 0, locked: false, w: 1, sw: 1, samples: [{ x: e.clientX, t: Date.now() }] };
        }, { passive: true });

        document.addEventListener('pointermove', function (e) {
            if (!G || e.pointerId !== G.id) return;
            var dx = e.clientX - G.x0, dy = e.clientY - G.y0;

            if (!G.locked) {
                if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
                if (Math.abs(dy) > Math.abs(dx) * 0.8) { G = null; return; }      // it is a scroll
                var m = G.mode;
                if (m === 'list') {
                    if (dx > 0) m = 'drawer-open';
                    else if (convoOpen()) m = 'to-chat';
                    else { G = null; return; }
                } else if (m === 'back' && dx < 0) { G = null; return; }
                else if (m === 'drawer-close' && dx > 0) { G = null; return; }
                G.mode = m;
                G.locked = true;
                G.w = app.clientWidth || window.innerWidth;
                G.sw = side.offsetWidth || 300;
                app.classList.add('is-paging');
                try { app.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
                var ae = document.activeElement;
                if (ae && ae !== document.body && ae.blur && (G.mode === 'back' || G.mode === 'to-chat')) ae.blur();
            }

            G.dx = dx;
            G.samples.push({ x: e.clientX, t: Date.now() });
            if (G.samples.length > 12) G.samples.shift();
            paint();
        });

        function release(e) {
            if (!G || e.pointerId !== G.id) return;
            var g = G;
            G = null;
            if (!g.locked) return;
            try { app.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }

            var commit = e.type !== 'pointercancel' && (g.p > 0.38 || (g.p > 0.06 && speed(g) > 0.5));

            // clear the finger-following numbers; the normal CSS transitions finish the move from where the finger left it
            clearInline();
            app.classList.remove('is-paging');

            if (commit) {
                if (g.mode === 'back') { var b = $('chBack'); if (b) b.click(); else app.dataset.view = 'list'; }
                else if (g.mode === 'to-chat') { app.dataset.view = 'chat'; }
                else if (g.mode === 'drawer-open') { var mb = $('chMenuBtn'); if (mb) mb.click(); }
                else if (g.mode === 'drawer-close') { var sc = $('chSideClose'); if (sc) sc.click(); else scrim.click(); }
            }
            swallowClick();
        }
        document.addEventListener('pointerup', release);
        document.addEventListener('pointercancel', release);
    }

    /* ---------- start ---------- */
    function init() {
        syncMode();
        if (mqPhone && mqPhone.addEventListener) mqPhone.addEventListener('change', syncMode);
        else if (mqPhone && mqPhone.addListener) mqPhone.addListener(syncMode);
        initPlus();
        initPager();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
