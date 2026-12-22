/* ==========================================================================
   SPECSOFT® Spectra AI — modern revamp helpers (spectra-modern.js)
   Load AFTER spectra-ai.js. Small and standalone, nothing in spectra-ai.js changes.
   1) Logo files: tries the next path in data-alts if one is missing (see LOGO in the html)
   2) Paperclip button opens the same file picker the "+" menu uses
   3) "Upgrade to Superior" card hides itself for people who already have Superior
   4) Model selector in the message box (same models + same saved choice 'sa.model' as the "+" menu and Academics)
   5) Send button looks dim while the box is empty
   ========================================================================== */
(function () {
  'use strict';

  /* ---- 1) logo fallback chain ---- */
  function next(img) {
    var list = (img.getAttribute('data-alts') || '').split('|').filter(Boolean);
    if (!list.length) return;
    var src = list.shift();
    img.setAttribute('data-alts', list.join('|'));
    // generic logo reused for light mode: flip it to dark so it still shows
    if (/specsoft-logo\.png$/.test(src)) {
      if (img.hasAttribute('data-inv')) img.classList.add('inv');
      var br = img.closest('.sa-brand'); if (br) br.classList.add(img.classList.contains('sa-bi-l') ? 'full-l' : 'full-d');   // old wide logo for that theme: drop the text label
    }
    img.src = src;
  }
  document.querySelectorAll('.sa-logo img[data-alts]').forEach(function (img) {
    img.addEventListener('error', function () { next(img); });
    if (img.complete && img.naturalWidth === 0) next(img);   // it already failed before this script ran
  });

  /* ---- 2) paperclip -> attach picker (spectra-ai.js already handles the change event) ---- */
  var clip = document.getElementById('saClip'), file = document.getElementById('saFile');
  if (clip && file) clip.addEventListener('click', function () { file.click(); });

  /* ---- 3) Superior upgrade card ---- */
  var up = document.getElementById('saUp');
  if (up) {
    var CFG = window.SPECSOFT_CONFIG || {}, sb = null, timer = 0;
    var client = function () {
      if (sb) return sb;
      try {
        sb = window.getSupabaseClient ? window.getSupabaseClient()
          : ((window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null);
      } catch (e) { sb = null; }
      return sb;
    };
    var check = function () {
      if (document.body.classList.contains('sp-superior')) { up.hidden = true; return; }   // superior.js already knows
      var c = client(); if (!c) return;
      Promise.resolve(c.rpc('my_membership')).then(function (r) {
        var m = r && !r.error && r.data;
        up.hidden = !!(m && m.active);
      }).catch(function () { /* not signed in or function missing: keep the card visible */ });
    };
    var later = function () { clearTimeout(timer); timer = setTimeout(check, 500); };
    check();
    var c0 = client();
    if (c0 && c0.auth && c0.auth.onAuthStateChange) c0.auth.onAuthStateChange(later);
    new MutationObserver(function () { if (document.body.classList.contains('sp-superior')) up.hidden = true; })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---- 4) model selector ---- */
  var mb = document.getElementById('saModel'), mp = document.getElementById('saMPop'), mn = document.getElementById('saModelName');
  if (mb && mp && mn) {
    var FALL = [{ id: '2.5', n: 'Spectrum 2.5', d: 'Fastest', g: 'Spectrum Series' }, { id: '3', n: 'Spectrum 3', d: 'Balanced', g: 'Spectrum Series' }, { id: '3.5', n: 'Spectrum 3.5', d: 'Smartest', g: 'Spectrum Series' }, { id: 'lumen4', n: 'Lumen 4', d: 'Reliable', g: 'Lumen Series' }, { id: 'lumen4.5', n: 'Lumen 4.5', d: 'Reliable+', g: 'Lumen Series' }, { id: 'lumen5', n: 'Lumen 5', d: 'Early Access', g: 'Lumen Series', sup: true }];
    var models = function () { try { if (typeof MODELS !== 'undefined' && MODELS && MODELS.length) return MODELS; } catch (e) { } return FALL; };
    var curId = function () { try { var v = JSON.parse(localStorage.getItem('sa.model')); return v == null ? '3.5' : String(v); } catch (e) { return '3.5'; } };
    var cur = function () { var L = models(); return L.filter(function (m) { return m.id === curId(); })[0] || L.filter(function (m) { return m.id === '3.5'; })[0] || L[0]; };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var draw = function () {
      var now = cur(), g = '', h = '';
      mn.textContent = now.n;
      models().forEach(function (m) {
        if (m.g !== g) { g = m.g; h += '<b>' + esc(g) + '</b>'; }
        h += '<button type="button" data-m="' + esc(m.id) + '" class="' + (m.id === now.id ? 'on' : '') + (m.sup ? ' sa-gold' : '') + '"><span>' + esc(m.n) + (m.sup ? '<svg class="sa-crown" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7zM5 19.5h14V21H5z"/></svg>' : '') + '</span><small>' + esc(m.d) + '</small></button>';
      });
      mp.innerHTML = h;
    };
    // Lumen 5 is Superior only (the server enforces it too)
    var isSup = false;
    var say = function (text) { var e = document.getElementById('saToast'); if (!e) return; e.textContent = text; e.classList.add('on'); setTimeout(function () { e.classList.remove('on'); }, 2200); };
    var askSup = function () {
      try {
        var c = window.getSupabaseClient && window.getSupabaseClient(); if (!c) return;
        Promise.resolve(c.rpc('my_membership')).then(function (r) { isSup = !!(r && !r.error && r.data && r.data.active); }).catch(function () { });
      } catch (e) { }
    };
    askSup();
    var close = function () { mp.classList.remove('open'); mb.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
    draw();
    mb.addEventListener('click', function (e) {
      e.stopPropagation(); askSup();
      var open = !mp.classList.contains('open'); draw();
      var pm = document.getElementById('saPMenu'); if (pm) pm.classList.remove('open');   // only one menu at a time
      mp.classList.toggle('open', open); mb.classList.toggle('open', open); mb.setAttribute('aria-expanded', String(open));
    });
    mp.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      e.stopPropagation();
      var picked = models().filter(function (m) { return m.id === b.getAttribute('data-m'); })[0];
      if (picked && picked.sup && !isSup) { close(); return say('Lumen 5 is Early Access for Superior'); }
      try { localStorage.setItem('sa.model', JSON.stringify(b.getAttribute('data-m'))); } catch (x) { }
      draw(); close();
      try { if (typeof drawP === 'function') drawP(); } catch (x) { }
      say(cur().n + ' on');
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('#saMPop') && !e.target.closest('#saModel')) close();
      setTimeout(draw, 80);                                  // picked a model from the "+" menu? keep this label in sync
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'sa.model') draw(); });
  }

  /* ---- 5) send button dims while there is nothing to send ---- */
  var inp = document.getElementById('saInput'), snd = document.getElementById('saSend'), att = document.getElementById('saAtt');
  if (inp && snd) {
    var sync = function () { snd.classList.toggle('empty', !inp.value.trim() && !(att && !att.hidden && att.querySelector('.sa-ac:not(.mode)'))); };
    inp.addEventListener('input', sync);
    setInterval(sync, 300);                                  // the chat clears the box from code after sending, which fires no event
    sync();
  }

  /* ---- 6) sidebar "More" group: opens / closes Assets, Library, Search (works in modern AND legacy UI) ---- */
  var mo = document.getElementById('saMore'), ml = document.getElementById('saMoreList');
  if (mo && ml) {
    var setMore = function (on, keep) {
      ml.classList.toggle('open', on); mo.setAttribute('aria-expanded', String(on));
      if (!keep) { try { localStorage.setItem('sa.more', on ? '1' : '0'); } catch (e) { } }
    };
    var saved = false; try { saved = localStorage.getItem('sa.more') === '1'; } catch (e) { }
    setMore(saved, true);
    mo.addEventListener('click', function () {
      var app = document.getElementById('saApp');
      if (app && app.classList.contains('min') && innerWidth > 850) { app.classList.remove('min'); try { localStorage.setItem('sa.min', 'false'); } catch (e) { } setMore(true); return; }   // collapsed bar: widen it first
      setMore(!ml.classList.contains('open'));
    });
  }

  /* ---- 7) "+" menu in categories: Tools / Interactives / Persona (also drops the old "Model" row) ----
     Gift / Bond / Journal / Headpat rows are added by other scripts, so this sorts whatever is in the menu
     and re-sorts when something gets added later. Works in the modern AND legacy UI. */
  var pm = document.getElementById('saPMenu');
  if (pm) {
    var busy = false;
    var shutList = function () { try { return JSON.parse(localStorage.getItem('sa.pcat') || '[]') || []; } catch (e) { return []; } };
    var paintShut = function () {                                   // which categories are folded (remembered)
      var s = shutList();
      pm.setAttribute('data-shut', s.join(' '));
      Array.prototype.forEach.call(pm.querySelectorAll('.sa-ch'), function (h) {
        var on = s.indexOf(h.dataset.cat) > -1; h.classList.toggle('shut', on); h.setAttribute('aria-expanded', String(!on));
      });
    };
    var flip = function (h) {
      var s = shutList(), k = h.dataset.cat, i = s.indexOf(k);
      if (i > -1) s.splice(i, 1); else s.push(k);
      try { localStorage.setItem('sa.pcat', JSON.stringify(s)); } catch (e) { }
      paintShut();
    };
    pm.addEventListener('click', function (e) { var h = e.target.closest('.sa-ch'); if (h) { e.stopPropagation(); flip(h); } });
    pm.addEventListener('keydown', function (e) {
      var h = e.target.closest && e.target.closest('.sa-ch');
      if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(h); }
    });
    var organize = function () {
      if (busy || !pm.children.length) return;
      if (pm.querySelector('[data-back]')) return;                       // persona / model sub-view: leave it alone
      busy = true; obs.disconnect();
      try {
        var tools = [], inter = [], pers = [], kids = Array.prototype.slice.call(pm.children);
        kids.forEach(function (el) {
          if (el.classList.contains('sa-sep') || el.classList.contains('sa-ch') || el.classList.contains('sa-h')) { el.remove(); return; }
          var d = el.dataset || {};
          if (d.model) { el.remove(); return; }                          // old "Model: ..." row
          if (d.t) tools.push(el); else if (d.persona) pers.push(el); else inter.push(el);
        });
        var add = function (name, key, list) {
          if (!list.length) return;
          var h = document.createElement('div'); h.className = 'sa-h sa-ch'; h.dataset.cat = key;
          h.setAttribute('role', 'button'); h.tabIndex = 0;
          h.innerHTML = '<span>' + name + '</span><svg class="sa-chv" aria-hidden="true"><use href="#i-chev"/></svg>';
          pm.appendChild(h);
          list.forEach(function (el) { el.dataset.cat = key; pm.appendChild(el); });   // not wrapped in a div on purpose: other scripts insert rows next to these buttons
        };
        add('Tools', 'tools', tools); add('Interactives', 'inter', inter); add('Persona', 'persona', pers);
        paintShut();
      } finally { busy = false; obs.observe(pm, { childList: true }); }
    };
    var obs = new MutationObserver(function () { Promise.resolve().then(organize); });
    obs.observe(pm, { childList: true });
    organize();
  }
})();
