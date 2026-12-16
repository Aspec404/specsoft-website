/* ==========================================================================
   SPECSOFT® chats-mobile.js  (mobile overhaul)
   1. Swipe a message to reply:  SOMEONE ELSE'S message = swipe RIGHT,  YOUR message = swipe LEFT.
   2. Image viewer: pinch to zoom, double-tap to zoom, drag to pan,
      swipe sideways for the next/previous image, swipe down to close.
   3. The emoji "+" picker gets a dark backdrop on phones (tap it to close).

   Needs the three small edits in chats.js (chReplyToMessage + the picker fix).
   Load AFTER chats.js:   <script src="chats-mobile.js"></script>
   Mouse users are not affected: every gesture here ignores the mouse.
   ========================================================================== */
(function () {
    'use strict';

    var ICON_REPLY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>';

    function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } }

    /* ======================================================================
       1. SWIPE TO REPLY
       ====================================================================== */
    function initSwipeReply() {
        var feed = document.getElementById('chFeed');
        if (!feed) return;

        var TRIGGER = 64;           // how far to drag before it counts
        var MAX = 96;               // the most the message can move
        var EDGE = 22;              // ignore swipes that start at the very left edge (iPhone "back" gesture)
        var st = null;

        // which way a message is swiped to reply:  1 = RIGHT (someone else's message),  -1 = LEFT (your own message)
        // (chats-app.ts relies on this: a right swipe on YOUR message is free, so it can mean "back to the chat list")
        function dirOf(node) { return node.classList.contains('ch-msg--own') ? -1 : 1; }

        function pull(dx) { return dx <= TRIGGER ? dx : Math.min(MAX, TRIGGER + (dx - TRIGGER) * 0.25); }

        function settle(node, ico) {
            node.style.transition = 'transform 0.22s ease';
            node.style.transform = '';
            setTimeout(function () {
                node.classList.remove('is-swiping');
                node.style.transition = '';
                if (ico && ico.parentNode) ico.remove();
            }, 240);
        }

        feed.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' || !e.isPrimary) return;
            if (e.target.closest && e.target.closest('input, textarea, select, video, audio, pre, [contenteditable="true"]')) return;
            var node = e.target.closest && e.target.closest('.ch-msg');
            if (!node || node.classList.contains('is-pending') || !node.dataset.id) return;
            var dir = dirOf(node);
            if (dir === 1) {
                if (e.clientX < EDGE) return;                                                    // the very left edge belongs to "back"
                if (!e.target.closest('.ch-msg-body, .ch-msg-av')) return;                       // blank space beside someone's message = "back", not reply
            } else if (e.clientX > window.innerWidth - EDGE) return;
            st = { id: e.pointerId, x: e.clientX, y: e.clientY, node: node, dir: dir, ico: null, active: false, armed: false, dx: 0 };
        });

        feed.addEventListener('pointermove', function (e) {
            if (!st || e.pointerId !== st.id) return;
            var dx = (e.clientX - st.x) * st.dir, dy = e.clientY - st.y;                      // dx > 0 always means "the reply direction"

            if (!st.active) {
                if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; }          // it is a scroll
                if (dx < -10) { st = null; return; }                                                  // left swipes are not used
                if (dx > 12 && dx > Math.abs(dy) * 1.4) {
                    st.active = true;
                    st.node.classList.add('is-swiping');
                    st.node.classList.remove('is-pressing');
                    st.ico = document.createElement('span');
                    st.ico.className = 'ch-swipe-ico';
                    st.ico.innerHTML = ICON_REPLY;
                    if (st.dir === -1) st.ico.classList.add('is-right');
                    st.node.appendChild(st.ico);
                    try { feed.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
                } else return;
            }

            st.dx = Math.max(0, dx);
            var x = pull(st.dx);
            var p = Math.min(1, x / TRIGGER);
            st.node.style.transform = 'translate3d(' + (x * st.dir) + 'px,0,0)';
            if (st.ico) {
                st.ico.style.opacity = String(p);
                st.ico.style.transform = 'scale(' + (0.6 + 0.4 * p) + ')';
            }
            var armed = st.dx >= TRIGGER;
            if (armed !== st.armed) {
                st.armed = armed;
                if (st.ico) st.ico.classList.toggle('is-armed', armed);
                if (armed) vibrate(10);
            }
        });

        function end(e) {
            if (!st || e.pointerId !== st.id) return;
            var s = st;
            st = null;
            if (!s.active) return;
            try { feed.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
            var go = s.armed && e.type !== 'pointercancel';
            settle(s.node, s.ico);
            if (go && typeof window.chReplyToMessage === 'function') window.chReplyToMessage(s.node.dataset.id);
        }
        feed.addEventListener('pointerup', end);
        feed.addEventListener('pointercancel', end);
    }

    /* ======================================================================
       2. IMAGE VIEWER ZOOM
       ====================================================================== */
    function initViewer(dlg) {
        if (dlg.__chZoom) return;
        dlg.__chZoom = true;

        var stage = dlg.querySelector('.ch-viewer-stage');
        var img = dlg.querySelector('.ch-viewer-img');
        if (!stage || !img) return;

        var MAX_SCALE = 5, DOUBLE_TAP_SCALE = 2.5;
        var s = 1, tx = 0, ty = 0;
        var pts = new Map();
        var pinch = null, drag = null, lastTap = null, lastTouchAt = 0;

        function apply(anim) {
            img.style.transition = anim ? 'transform 0.2s ease' : 'none';
            img.style.transform = (s === 1 && tx === 0 && ty === 0) ? '' : 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + s + ')';
        }
        function fade(v) { dlg.style.opacity = v >= 1 ? '' : String(v); }
        function reset(anim) { s = 1; tx = 0; ty = 0; fade(1); apply(anim); }

        // the picture's centre when it is not moved (the transform only scales around the centre and then translates)
        function base() {
            var r = img.getBoundingClientRect();
            return { x: r.left + r.width / 2 - tx, y: r.top + r.height / 2 - ty };
        }
        function clampPan() {
            var sr = stage.getBoundingClientRect();
            var mx = Math.max(0, (img.offsetWidth * s - sr.width) / 2);
            var my = Math.max(0, (img.offsetHeight * s - sr.height) / 2);
            tx = Math.max(-mx, Math.min(mx, tx));
            ty = Math.max(-my, Math.min(my, ty));
        }
        function zoomAbout(b, fx, fy, ns) {
            tx = fx - b.x - (fx - b.x - tx) * (ns / s);
            ty = fy - b.y - (fy - b.y - ty) * (ns / s);
            s = ns;
        }
        function two() {
            var a = Array.from(pts.values());
            return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        }
        function startDrag(p) { drag = { x0: p.x, y0: p.y, tx0: tx, ty0: ty, moved: false, axis: '', t: Date.now() }; }

        stage.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse') return;
            lastTouchAt = Date.now();
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
            apply(false);
            if (pts.size === 2) {
                var t = two();
                pinch = { d0: t.d, s0: s, prev: { x: t.x, y: t.y }, b: base() };
                drag = null;
            } else if (pts.size === 1) {
                startDrag(pts.get(e.pointerId));
            }
        });

        stage.addEventListener('pointermove', function (e) {
            if (!pts.has(e.pointerId)) return;
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (pinch && pts.size >= 2) {
                var t = two();
                var ns = Math.max(0.8, Math.min(MAX_SCALE, pinch.s0 * t.d / pinch.d0));
                zoomAbout(pinch.b, pinch.prev.x, pinch.prev.y, ns);       // zoom around where the fingers were,
                tx += t.x - pinch.prev.x; ty += t.y - pinch.prev.y;       // then follow the fingers
                pinch.prev = { x: t.x, y: t.y };
                apply(false);
                return;
            }
            if (!drag || pts.size !== 1) return;

            var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
            if (!drag.moved && Math.hypot(dx, dy) > 8) {
                drag.moved = true;
                drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
            }
            if (!drag.moved) return;

            if (s > 1.02) {
                tx = drag.tx0 + dx; ty = drag.ty0 + dy;
            } else if (drag.axis === 'x') {
                tx = dx * 0.9; ty = 0;
            } else {
                tx = 0; ty = dy;
                fade(1 - Math.min(0.55, Math.abs(dy) / 480));
            }
            apply(false);
        });

        function finish(e) {
            if (!pts.has(e.pointerId)) return;
            var p = pts.get(e.pointerId);
            pts.delete(e.pointerId);
            try { stage.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }

            if (pinch) {
                if (pts.size < 2) {
                    pinch = null;
                    if (s < 1.05) { s = 1; tx = 0; ty = 0; } else clampPan();
                    apply(true);
                    if (pts.size === 1) startDrag(pts.values().next().value); else drag = null;
                }
                return;
            }
            if (!drag) return;
            var d = drag;
            drag = null;
            var dx = p.x - d.x0, dy = p.y - d.y0;

            if (!d.moved) {                                                // a tap: two quick ones zoom
                var now = Date.now();
                if (e.type !== 'pointercancel' && lastTap && now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 36) {
                    lastTap = null;
                    if (s > 1.05) { reset(true); }
                    else { zoomAbout(base(), p.x, p.y, DOUBLE_TAP_SCALE); clampPan(); apply(true); }
                } else lastTap = { t: now, x: p.x, y: p.y };
                return;
            }

            if (s > 1.02) { clampPan(); apply(true); return; }

            // not zoomed: swipe down closes, swipe sideways goes to the next / previous image
            if (e.type !== 'pointercancel' && d.axis === 'y' && Math.abs(dy) > 110) { dlg.close(); return; }
            if (e.type !== 'pointercancel' && d.axis === 'x' && Math.abs(dx) > 70) {
                var nav = dlg.querySelector(dx < 0 ? '.ch-viewer-nav--next' : '.ch-viewer-nav--prev');
                if (nav && !nav.hidden) { reset(false); nav.click(); return; }
            }
            reset(true);
        }
        stage.addEventListener('pointerup', finish);
        stage.addEventListener('pointercancel', finish);

        // a tap on the picture must not also trigger the old "click to zoom" toggle from chats.js
        dlg.addEventListener('click', function (e) {
            if (e.target === img && Date.now() - lastTouchAt < 700) { e.stopPropagation(); e.preventDefault(); }
        }, true);

        img.addEventListener('load', function () { reset(false); });
        dlg.addEventListener('close', function () { pts.clear(); pinch = null; drag = null; lastTap = null; reset(false); });
    }

    function watchViewer() {
        var have = document.querySelector('dialog.ch-viewer');
        if (have) initViewer(have);
        new MutationObserver(function (list) {
            list.forEach(function (m) {
                m.addedNodes.forEach(function (n) {
                    if (n.nodeType === 1 && n.matches && n.matches('dialog.ch-viewer')) initViewer(n);
                });
            });
        }).observe(document.body, { childList: true });
    }

    /* ======================================================================
       3. EMOJI PICKER BACKDROP (phones)
       ====================================================================== */
    function initEmojiScrim() {
        var box = document.getElementById('chEmoji');
        var app = document.querySelector('.ch-app');
        if (!box || !app || !window.matchMedia) return;
        var scrim = null;

        function sync() {
            var shown = !box.hidden && box.parentNode && box.parentNode.id !== 'stEmojiHost' && matchMedia('(max-width: 1100px)').matches;
            if (shown && !scrim) {
                scrim = document.createElement('div');
                scrim.className = 'ch-emoji-scrim';
                scrim.addEventListener('click', function (e) {
                    e.stopPropagation();
                    box.hidden = true;
                    var b = document.getElementById('chEmojiBtn');
                    if (b) b.setAttribute('aria-expanded', 'false');
                });
                app.appendChild(scrim);
            } else if (!shown && scrim) {
                scrim.remove();
                scrim = null;
            }
        }
        new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ['hidden'] });
    }

    function init() {
        initSwipeReply();
        watchViewer();
        initEmojiScrim();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
