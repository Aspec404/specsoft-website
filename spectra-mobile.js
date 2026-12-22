/* ==========================================================================
   SPECSOFT® Spectra AI — mobile app shell (spectra-mobile.js)
   Pairs with spectra-ai-mobile.css. Load AFTER spectra-ai.js.
   - blocks pinch / double-tap zoom (iOS ignores user-scalable=no)
   - image viewer with real pinch-zoom, pan, double-tap zoom, swipe-down to close
   - keyboard-aware layout (--sa-vh + .sa-kbd on <html>)
   - burger icon + "new chat" button in the top bar
   - theme-color follows light / dark, tiny haptics on Android
   ========================================================================== */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var isMob = function () { return window.innerWidth <= 850; };
  var coarse = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;

  /* ---------- 1. NO ZOOM (the image viewer handles its own zoom) ---------- */
  if (coarse || 'ontouchstart' in window) {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
      doc.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
    });
    doc.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    /* iOS double-tap zoom on non-interactive areas (touch-action:manipulation covers the rest) */
    var lastEnd = 0;
    doc.addEventListener('touchend', function (e) {
      var n = Date.now(), t = e.target;
      if (n - lastEnd < 280 && !(t.closest && t.closest('button,a,input,textarea,select,label,[role=button],.sa-lb'))) e.preventDefault();
      lastEnd = n;
    }, { passive: false });
  }

  /* ---------- 2. TOP BAR: burger icon + new chat button ---------- */
  function svg(d) {
    return '<svg class="sa-m-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  function topBar() {
    var burger = doc.getElementById('saBurger'), top = doc.querySelector('.sa-top');
    if (burger && !burger.dataset.m) {
      burger.dataset.m = '1';
      burger.innerHTML = svg('<path d="M4 8h16M4 16h10"/>');
      burger.setAttribute('aria-label', 'Open menu');
    }
    if (top && !doc.getElementById('saMNew')) {
      var b = doc.createElement('button');
      b.type = 'button'; b.id = 'saMNew'; b.className = 'sa-m-new'; b.setAttribute('aria-label', 'New chat');
      b.innerHTML = svg('<path d="M12 20h8"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>');
      b.addEventListener('click', function () { var n = doc.getElementById('saNew'); if (n) n.click(); });
      top.appendChild(b);
    }
  }

  /* ---------- 2b. CREDITS CHIP: lives in the top bar on phones, back on <body> on desktop ---------- */
  function placeChip() {
    var c = doc.getElementById('saCredits'), top = doc.querySelector('.sa-top');
    if (!c || !top) return;
    if (isMob()) {
      if (c.parentNode !== top) { var n = doc.getElementById('saMNew'); top.insertBefore(c, n || null); }
    } else if (c.parentNode !== doc.body) doc.body.appendChild(c);
  }
  new MutationObserver(placeChip).observe(doc.body, { childList: true });
  window.addEventListener('resize', placeChip);

  /* ---------- 2c. BOND METER ("Lv 16"): pulled into the top bar on phones so the header can't cut it ---------- */
  var bondEl = null, bondHome = null;
  function findBond() {
    var all = doc.querySelectorAll('.sa-app *, body > *'), leaf = null;
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.children.length === 0 && /^\s*Lv\.?\s*\d+/i.test(e.textContent) && !(e.closest && e.closest('.sa-msg,.sa-side,.sa-card'))) { leaf = e; break; }
    }
    if (!leaf) return null;
    var n = leaf, root = null;
    for (var k = 0; k < 6 && n && n !== doc.body; k++, n = n.parentElement) {
      var pos = getComputedStyle(n).position;
      if (pos === 'fixed' || pos === 'absolute' || pos === 'sticky') { root = n; break; }
    }
    if (!root) root = leaf.closest('button,[role=button]') || leaf.parentElement;
    if (!root || root.classList.contains('sa-app') || root.classList.contains('sa-top') || root.querySelector('textarea') || (root.textContent || '').length > 60) return null;
    return root;
  }
  function placeBond() {
    var top = doc.querySelector('.sa-top'); if (!top) return;
    if (!bondEl || !bondEl.isConnected) { bondEl = findBond(); bondHome = bondEl ? { p: bondEl.parentNode, n: bondEl.nextSibling } : null; }
    if (!bondEl) return;
    if (isMob()) {
      if (bondEl.parentNode !== top) { bondEl.classList.add('sa-m-bond'); top.insertBefore(bondEl, doc.getElementById('saMNew')); }
    } else if (bondHome && bondEl.parentNode === top) {
      bondEl.classList.remove('sa-m-bond'); bondHome.p.insertBefore(bondEl, bondHome.n && bondHome.n.parentNode === bondHome.p ? bondHome.n : null);
    }
  }
  var bondT = 0;
  new MutationObserver(function () { clearTimeout(bondT); bondT = setTimeout(placeBond, 200); }).observe(doc.body, { childList: true, subtree: true });
  window.addEventListener('resize', placeBond);

  /* ---------- 3. KEYBOARD / VIEWPORT FIT ---------- */
  var vv = window.visualViewport;
  function fit() {
    if (!isMob()) { root.style.removeProperty('--sa-vh'); root.classList.remove('sa-kbd'); return; }
    var h = vv ? vv.height : window.innerHeight;
    root.style.setProperty('--sa-vh', Math.round(h) + 'px');
    /* iOS slides the page up when the keyboard opens; pin it back to the top */
    if (vv && (vv.offsetTop > 0 || window.scrollY > 0)) window.scrollTo(0, 0);
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });

  function kbd() {
    var inp = doc.getElementById('saInput');
    if (!inp) return;
    inp.addEventListener('focus', function () { if (isMob()) root.classList.add('sa-kbd'); });
    inp.addEventListener('blur', function () { setTimeout(function () { root.classList.remove('sa-kbd'); }, 60); });
  }

  /* ---------- 4. THEME COLOR (status bar) follows light / dark ---------- */
  function theme() {
    var m = doc.querySelector('meta[name="theme-color"]');
    if (!m) return;
    var sync = function () { m.setAttribute('content', doc.body.classList.contains('light-mode') ? '#fafafa' : '#0a0a0a'); };
    sync();
    new MutationObserver(sync).observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- 5. TINY HAPTICS (Android; iOS Safari has no vibrate API) ---------- */
  function haptics() {
    if (!navigator.vibrate || !coarse) return;
    doc.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      if (e.target.closest && e.target.closest('.sa-nav,.sa-sug,.sa-send,.sa-persona,.sa-item,.sa-m-new,.sa-menu-btn')) { try { navigator.vibrate(6); } catch (x) { } }
    }, { passive: true });
  }

  /* ---------- 6. IMAGE VIEWER ---------- */
  var lb, stage, img, hint, st = { s: 1, x: 0, y: 0 }, ptrs = new Map(), g = null, lastTap = { t: 0, x: 0, y: 0 }, prevFocus = null;
  var MAX = 6;

  function build() {
    if (lb) return;
    lb = doc.createElement('div'); lb.className = 'sa-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
    lb.innerHTML = '<div class="sa-lb-stage"><img class="sa-lb-img" alt="" draggable="false"></div>' +
      '<button class="sa-lb-x" type="button" aria-label="Close image">\u00D7</button>' +
      '<div class="sa-lb-hint">Pinch or double-tap to zoom \u00B7 swipe down to close</div>';
    doc.body.appendChild(lb);
    stage = lb.querySelector('.sa-lb-stage'); img = lb.querySelector('.sa-lb-img'); hint = lb.querySelector('.sa-lb-hint');
    lb.querySelector('.sa-lb-x').addEventListener('click', close);
    stage.addEventListener('click', function (e) { if (e.target === stage && st.s <= 1.01) close(); });
    stage.addEventListener('pointerdown', down);
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, st.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18), false);
    }, { passive: false });
    stage.addEventListener('dblclick', function (e) { if (e.pointerType === 'mouse' || !coarse) toggleZoom(e.clientX, e.clientY); });
  }

  function size() { return { w: img.offsetWidth, h: img.offsetHeight, vw: stage.clientWidth, vh: stage.clientHeight }; }
  function clampXY(s, x, y) {
    var z = size(), mx = Math.max(0, (z.w * s - z.vw) / 2), my = Math.max(0, (z.h * s - z.vh) / 2);
    return { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  }
  function paint(anim) {
    img.classList.toggle('anim', !!anim);
    img.style.transform = 'translate3d(' + st.x + 'px,' + st.y + 'px,0) scale(' + st.s + ')';
  }
  function zoomAt(cx, cy, ns, anim) {
    ns = Math.min(MAX, Math.max(1, ns));
    var r = stage.getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2;
    var qx = (px - st.x) / st.s, qy = (py - st.y) / st.s;
    var c = clampXY(ns, px - ns * qx, py - ns * qy);
    st.s = ns; st.x = ns === 1 ? 0 : c.x; st.y = ns === 1 ? 0 : c.y; paint(anim);
  }
  function toggleZoom(cx, cy) { zoomAt(cx, cy, st.s > 1.05 ? 1 : 2.6, true); }

  function open(src, alt) {
    build();
    prevFocus = doc.activeElement;
    st = { s: 1, x: 0, y: 0 }; ptrs.clear(); g = null;
    img.src = src; img.alt = alt || ''; paint(false);
    lb.style.background = ''; lb.classList.add('on');
    hint.classList.remove('off'); clearTimeout(hint._t); hint._t = setTimeout(function () { hint.classList.add('off'); }, 2600);
    lb.querySelector('.sa-lb-x').focus({ preventScroll: true });
  }
  function close() {
    if (!lb || !lb.classList.contains('on')) return;
    lb.classList.remove('on'); img.removeAttribute('src'); ptrs.clear(); g = null;
    if (prevFocus && prevFocus.focus && prevFocus !== doc.body) { try { prevFocus.blur(); } catch (e) { } }
  }

  function pt(e) { return { x: e.clientX, y: e.clientY }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  function down(e) {
    if (e.target.closest('.sa-lb-x')) return;
    stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, pt(e));
    img.classList.remove('anim');
    if (ptrs.size === 2) {
      var p = Array.from(ptrs.values()), m = mid(p[0], p[1]), r = stage.getBoundingClientRect();
      var px = m.x - r.left - r.width / 2, py = m.y - r.top - r.height / 2;
      g = { mode: 'pinch', d0: dist(p[0], p[1]) || 1, s0: st.s, qx: (px - st.x) / st.s, qy: (py - st.y) / st.s };
    } else if (ptrs.size === 1) {
      g = { mode: st.s > 1.01 ? 'pan' : 'drag', x0: e.clientX, y0: e.clientY, tx: st.x, ty: st.y, moved: false, t0: Date.now() };
    }
  }
  function move(e) {
    if (!ptrs.has(e.pointerId) || !g) return;
    ptrs.set(e.pointerId, pt(e));
    if (g.mode === 'pinch' && ptrs.size >= 2) {
      var p = Array.from(ptrs.values()), m = mid(p[0], p[1]), r = stage.getBoundingClientRect();
      var ns = Math.min(MAX, Math.max(1, g.s0 * dist(p[0], p[1]) / g.d0));
      var px = m.x - r.left - r.width / 2, py = m.y - r.top - r.height / 2;
      var c = clampXY(ns, px - ns * g.qx, py - ns * g.qy);
      st.s = ns; st.x = c.x; st.y = c.y; paint(false);
    } else if (g.mode === 'pan') {
      var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
      var c2 = clampXY(st.s, g.tx + dx, g.ty + dy); st.x = c2.x; st.y = c2.y; paint(false);
    } else if (g.mode === 'drag') {
      var ddx = e.clientX - g.x0, ddy = e.clientY - g.y0;
      if (Math.abs(ddx) + Math.abs(ddy) > 4) g.moved = true;
      /* only follow downward swipes; fade the backdrop as it goes */
      var dy2 = Math.max(0, ddy);
      st.x = ddx * 0.25; st.y = dy2; paint(false);
      lb.style.background = 'rgba(0,0,0,' + (0.96 * Math.max(0.25, 1 - dy2 / 420)) + ')';
    }
  }
  function up(e) {
    var had = ptrs.has(e.pointerId);
    ptrs.delete(e.pointerId);
    if (!had || !g) return;
    if (g.mode === 'pinch') {
      if (st.s < 1.02) { st.s = 1; st.x = 0; st.y = 0; paint(true); }
      g = ptrs.size === 1 ? (function () { var p = Array.from(ptrs.values())[0]; return { mode: st.s > 1.01 ? 'pan' : 'drag', x0: p.x, y0: p.y, tx: st.x, ty: st.y, moved: true, t0: Date.now() }; })() : null;
      return;
    }
    var info = g; g = null;
    if (info.mode === 'drag') {
      if (st.y > 110) { close(); return; }
      lb.style.background = ''; st.x = 0; st.y = 0; paint(true);
    }
    /* double-tap to zoom */
    if (!info.moved && Date.now() - info.t0 < 320) {
      var n = Date.now();
      if (n - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36) { toggleZoom(e.clientX, e.clientY); lastTap.t = 0; }
      else lastTap = { t: n, x: e.clientX, y: e.clientY };
    }
  }

  doc.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || !t.closest) return;
    if (t.closest('.sa-lb')) return;
    if (!t.closest('.sa-msg')) return;
    if (t.classList.contains('sa-emo') || t.classList.contains('sa-av') || t.classList.contains('sa-face')) return;
    var r = t.getBoundingClientRect();
    if (r.width < 48 || r.height < 48) return;           /* tiny icons / emoji never open */
    var src = t.currentSrc || t.src;
    if (!src) return;
    e.preventDefault(); open(src, t.alt);
  }, true);

  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('popstate', close);

  window.SpectraImageViewer = { open: open, close: close };


  /* ---------- 7b. "..." menu opens upward when there is no room below it ---------- */
  function flipPops() {
    var sc = doc.getElementById('saScroll'), lim = sc ? sc.getBoundingClientRect().bottom : window.innerHeight;
    doc.querySelectorAll('.sa-pop.open').forEach(function (p) {
      p.classList.remove('up');
      if (p.getBoundingClientRect().bottom > lim - 8) p.classList.add('up');
    });
  }
  function popFlip() {
    /* click-driven (NOT an observer: changing the class we watch re-triggered itself and froze the page) */
    doc.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-a=more]')) setTimeout(flipPops, 0);
    });
  }

  /* ---------- 7. COLOUR-CODED NOTICES (red = failed, yellow = warning, green = success) ---------- */
  var RULES = [
    ['error', /fail|error|couldn.?t|could not|can.?t |cannot|unable|denied|not available|expired|invalid|wrong|went wrong|rejected|blocked|missing|not found/i],
    ['warn', /unavailable|out of quota|quota|uses (extra|the most) credits|warning|careful|low\b|slow|busy|offline|almost|retry|try again|limit|max \d|too big|unsupported|use jpg|high demand|traffic|come back/i],
    ['success', /saved|copied|done|success|sent|added|accepted|complete|renamed|deleted|pinned|restored|cleared|updated|unlocked|thank|gifted|received|welcome back/i]
  ];
  function kind(t) { for (var i = 0; i < RULES.length; i++) if (RULES[i][1].test(t || '')) return RULES[i][0]; return ''; }

  function toastColours() {
    var t = doc.getElementById('saToast'); if (!t) return;
    new MutationObserver(function () {
      if (!t.classList.contains('on')) return;
      var k = kind(t.textContent); if (k) t.setAttribute('data-t', k); else t.removeAttribute('data-t');
    }).observe(t, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
  }
  function errCards() {
    var m = doc.getElementById('saMsgs'); if (!m) return;
    var tm = 0;
    function scan() {
      m.querySelectorAll('.sa-msg.err .sa-b:not([data-t])').forEach(function (b) {
        var k = /usage limit|come back|slow down|too fast|busy|traffic|high demand|try again|wait/i.test(b.textContent) ? 'warn' : 'error';
        b.setAttribute('data-t', k);
      });
    }
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(scan, 120); }).observe(m, { childList: true, subtree: true });
    scan();
  }

  /* modal card: SpectraAlert.error / warn / success(title, message, {ok:'Got it', cancel:'Cancel', onOk, onCancel}) */
  var ICON = { error: '\u2715', warn: '!', success: '\u2713' };
  function showAlert(type, title, msg, o) {
    o = o || {}; type = ICON[type] ? type : 'error';
    var el = doc.createElement('div'); el.className = 'sa-al'; el.setAttribute('data-t', type); el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    var card = doc.createElement('div'); card.className = 'sa-al-card';
    var h = doc.createElement('div'); h.className = 'sa-al-h';
    var ic = doc.createElement('span'); ic.className = 'sa-al-ic'; ic.textContent = ICON[type];
    var tt = doc.createElement('div'); tt.className = 'sa-al-t'; tt.textContent = title || '';
    h.appendChild(ic); h.appendChild(tt); card.appendChild(h);
    if (msg) { var p = doc.createElement('p'); p.className = 'sa-al-m'; p.textContent = msg; card.appendChild(p); }
    var bar = doc.createElement('div'); bar.className = 'sa-al-b';
    function done(cb) { el.remove(); if (cb) cb(); }
    if (o.cancel) { var c = doc.createElement('button'); c.type = 'button'; c.textContent = o.cancel; c.addEventListener('click', function () { done(o.onCancel); }); bar.appendChild(c); }
    var ok = doc.createElement('button'); ok.type = 'button'; ok.className = 'ok'; ok.textContent = o.ok || 'Got it'; ok.addEventListener('click', function () { done(o.onOk); }); bar.appendChild(ok);
    card.appendChild(bar); el.appendChild(card); doc.body.appendChild(el);
    el.addEventListener('click', function (e) { if (e.target === el && !o.cancel) done(o.onOk); });
    ok.focus({ preventScroll: true });
  }
  window.SpectraAlert = {
    show: showAlert,
    error: function (t, m, o) { showAlert('error', t, m, o); },
    warn: function (t, m, o) { showAlert('warn', t, m, o); },
    success: function (t, m, o) { showAlert('success', t, m, o); }
  };


  /* ---------- go ---------- */
  function init() { topBar(); placeChip(); placeBond(); setTimeout(placeBond, 800); setTimeout(placeBond, 2500); toastColours(); errCards(); popFlip(); kbd(); theme(); haptics(); fit(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
