/* ==========================================================================
   SPECSOFT® chats-appfix2.js  (app look, batch 2)
   Load AFTER chats-appfix.js:  <script src="chats-appfix2.js?v=1"></script>
   1. "Set Quick Reaction": the thumbs up and the heart show a real ICON (the other emoji stay emoji).
      Same for the thumbs-up / heart button in the composer.
   2. Little vibration (phones that support it) when a toggle is flipped.
   It does NOT touch chats.js: it watches the screen and swaps things, so nothing in chats.js has to change.
   ========================================================================== */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var THUMB = '<svg class="cha-thumb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';
    var HEART = '<svg class="cha-heart" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
    var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var ICONS = { '\uD83D\uDC4D': THUMB, '\u2764': HEART };      /* 👍  and  ❤ (the ❤️ with its invisible variation selector is cleaned first) */

    function norm(s) { return String(s || '').replace(/\uFE0F/g, '').trim(); }
    function glyph(node, e) {
        var svg = ICONS[norm(e)];
        if (svg) node.innerHTML = svg; else node.textContent = e;
    }

    /* ---------- 1a. the composer button (thumbs up / heart / other emoji) ---------- */
    function fixLike() {
        var b = $('chLikeBtn');
        if (!b) return;
        if (!b.querySelector('svg') && norm(b.textContent) === '\u2764') b.innerHTML = HEART;
        b.classList.toggle('cha-like-heart', !!b.querySelector('.cha-heart'));
    }
    function watchLike() {
        var b = $('chLikeBtn');
        if (!b || !window.MutationObserver) return;
        new MutationObserver(fixLike).observe(b, { childList: true, characterData: true, subtree: true });
        fixLike();
    }

    /* ---------- 1b. chat settings > Options: quick reaction row, picker, create-group form ---------- */
    function bindOpen(node, cls, owner) {
        function sync() {
            var open = node.style.display !== 'none';
            node.classList.toggle('cha-open', open);
            if (owner) owner.classList.toggle('cha-qr-open', open);
            if (owner) owner.setAttribute('aria-expanded', String(open));
        }
        if (!node.dataset.chaObs && window.MutationObserver) {
            node.dataset.chaObs = '1';
            node.classList.add(cls);
            new MutationObserver(sync).observe(node, { attributes: true, attributeFilter: ['style'] });
        }
        sync();
    }

    function processOptions() {
        var box = $('setOptions');
        if (!box) return;

        var qrRow = null;
        Array.prototype.forEach.call(box.querySelectorAll('button.ch-menu-item'), function (b) {
            var s = b.lastChild;
            if (s && /^Set Quick Reaction/.test(s.textContent || '')) qrRow = b;
        });

        if (qrRow) {
            qrRow.classList.add('cha-qr-row');
            var sp = qrRow.lastChild;
            if (!sp.childElementCount) {                         /* chats.js just wrote plain text: "Set Quick Reaction  ❤️" */
                var m = /^Set Quick Reaction\s+(.+)$/.exec(sp.textContent.trim());
                if (m) {
                    sp.dataset.cur = m[1];
                    sp.textContent = '';
                    var lab = document.createElement('span'); lab.className = 'cha-qr-lab'; lab.textContent = 'Set Quick Reaction';
                    var cur = document.createElement('span'); cur.className = 'cha-qr-cur'; glyph(cur, m[1]);
                    var chev = document.createElement('span'); chev.className = 'cha-qr-chev'; chev.innerHTML = CHEV;
                    sp.appendChild(lab); sp.appendChild(cur); sp.appendChild(chev);
                }
            }
            var picks = qrRow.nextElementSibling;
            if (picks) {
                bindOpen(picks, 'cha-picks', qrRow);
                var current = norm(sp.dataset.cur);
                var i = 0;
                Array.prototype.forEach.call(picks.querySelectorAll('button[aria-label^="Use "]'), function (b) {
                    var e = b.getAttribute('aria-label').slice(4);
                    if (!b.dataset.chaDone) {
                        b.dataset.chaDone = '1';
                        b.style.setProperty('--i', String(i));
                        glyph(b, e);
                    }
                    i++;
                    b.classList.toggle('is-on', norm(e) === current);
                });
            }
        }

        var form = box.querySelector('form');
        if (form) bindOpen(form, 'cha-form', null);
    }

    var queued = false;
    function queue() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () { queued = false; processOptions(); });
    }
    function watchOptions() {
        var box = $('setOptions');
        if (!box || !window.MutationObserver) return;
        new MutationObserver(queue).observe(box, { childList: true, subtree: true, characterData: true });
        processOptions();
    }

    /* ---------- 2. tiny tick when a toggle flips (Android / browsers with vibrate) ---------- */
    document.addEventListener('change', function (e) {
        var t = e.target;
        if (t && t.matches && t.matches('.ch-check input') && navigator.vibrate) { try { navigator.vibrate(8); } catch (x) {} }
    });

    function init() { watchLike(); watchOptions(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
