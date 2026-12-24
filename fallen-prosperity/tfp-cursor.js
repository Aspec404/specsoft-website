// Jelly cursor, sparkles, click bursts and the cursor options in Settings. Load after tfp-settings.js.
(() => {
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const keep = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  let on = load('tfp-cursor-on', '1') !== '0';
  let tilt = +load('tfp-cursor-tilt', 45) || 0; // degrees it leans while resting

  // a popover layer, so the cursor and sparkles also show on top of open menus
  const layer = Object.assign(document.createElement('div'), { id: 'sparks', popover: 'manual' });
  document.body.append(layer);
  const raise = () => { try { layer.hidePopover(); layer.showPopover(); } catch {} };
  raise();

  // ---------- the shapes: [colors, outline path, hotspot in a 32x32 box] ----------
  const ARROW = 'M4 3 L27 17 Q28 18 26.5 18.3 L17 19 L12 28 Q11 29 10.5 27.5 Z';
  const HEART = 'M16 27 C6 20 3 15 4 10 C5 4 13 3 16 9 C19 3 27 4 28 10 C29 15 26 20 16 27 Z';
  const BEAM = 'M10 4 H22 V8 H18 V24 H22 V28 H10 V24 H14 V8 H10 Z';
  const SHAPES = {
    arrow: ['#e9d5ff', '#7c3aed', ARROW, 4, 3], point: ['#ffc1dd', '#d61a75', ARROW, 4, 3], off: ['#a7a3b3', '#35313f', ARROW, 4, 3],
    grab: ['#ff8cc0', '#6d28d9', HEART, 16, 16], hold: ['#ff4f9a', '#3b0764', HEART, 16, 16], text: ['#e9d5ff', '#6d28d9', BEAM, 16, 16]
  };
  const jelly = Object.assign(document.createElement('div'), { id: 'jelly', hidden: true });
  jelly.innerHTML = '<div class="body">' + Object.entries(SHAPES).map(([name, [light, dark, path]]) =>
    `<svg class="${name}" viewBox="0 0 32 32"><linearGradient id="jg-${name}" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".75" stop-color="${dark}"/></linearGradient>`
    + `<path d="${path}" fill="url(#jg-${name})" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`
    + (path === ARROW ? '<path d="M7 8 L19 15.5 L12.5 17 Z" fill="#fff" opacity=".6"/>' : path === HEART ? '<ellipse cx="10" cy="10.5" rx="3.5" ry="2" transform="rotate(-35 10 10.5)" fill="#fff" opacity=".8"/>' : '')
    + (name === 'point' ? '<path d="M25 2 L26.5 6.5 L31 8 L26.5 9.5 L25 14 L23.5 9.5 L19 8 L23.5 6.5 Z" fill="#ffd54a"/>' : '')
    + '</svg>').join('') + '</div>';
  layer.append(jelly);
  const body = jelly.firstChild;

  function kindOf(t) {
    if (document.body.matches('.aiming,.selfaim') || t.closest?.('.card.grab')) return 'hold';
    if (!t.closest) return 'arrow';
    if (t.closest('button:disabled,#hand .card[aria-disabled=true]')) return 'off';
    if (t.closest('input:not([type]),input[type=text],input[type=email],input[type=password],textarea')) return 'text';
    if (t.closest('#view,#hand .card,#tray button')) return down ? 'hold' : 'grab';
    if (t.closest('button,a[href],label,select,summary,input,#cut')) return 'point';
    return 'arrow';
  }

  // ---------- movement: springs, and the loop sleeps once everything is still ----------
  let x = 0, y = 0, kind = 'arrow', down = false, moving = false, rest;
  let angle = 0, spin = 0, stretch = 0, wobble = 0, pull = 0, heading = 0, frame = 0, last = 0;
  function draw() {
    const [, , , hx, hy] = SHAPES[kind], s = 38 / 32;
    jelly.style.transform = `translate3d(${x - hx * s}px,${y - hy * s}px,0)`;
    body.style.transformOrigin = `${hx * s}px ${hy * s}px`; // bends around the tip, so aiming stays exact
    body.style.transform = `rotate(${heading}deg) scale(${1 + stretch},${1 - stretch * .7}) rotate(${angle - heading}deg)`;
  }
  function step(now) {
    const steps = Math.min(3, Math.max(1, Math.round((now - last) / 16.7))); // same feel on 60Hz and 144Hz
    last = now;
    const lean = !moving && !down && !calm() && (kind === 'arrow' || kind === 'point') ? tilt : 0;
    for (let i = 0; i < steps; i++) {
      spin = (spin + (lean - angle) * (moving ? .2 : .09)) * (moving ? .6 : .8); angle += spin;
      wobble = (wobble + (pull - stretch) * .22) * .76; stretch += wobble;
      pull *= .8;
    }
    draw();
    const still = Math.abs(lean - angle) < .1 && Math.abs(spin) < .05 && Math.abs(stretch) < .002 && Math.abs(wobble) < .001 && pull < .002;
    frame = still ? 0 : requestAnimationFrame(step);
  }
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };

  const hide = () => { jelly.hidden = true; document.documentElement.classList.remove('jelly'); };
  function track(e) {
    if (!on || e.pointerType !== 'mouse') return hide();
    const dx = e.clientX - x, dy = e.clientY - y;
    x = e.clientX; y = e.clientY; kind = kindOf(e.target);
    if (jelly.hidden) { jelly.hidden = false; document.documentElement.classList.add('jelly'); }
    jelly.dataset.kind = kind;
    if (e.type === 'pointermove' && !calm()) {
      const speed = Math.hypot(dx, dy);
      if (speed > 1) { heading = Math.atan2(dy, dx) * 180 / Math.PI; pull = Math.max(pull, Math.min(.28, speed / 130)); }
      moving = true;
      clearTimeout(rest);
      rest = setTimeout(() => { moving = false; wake(); }, 350);
    }
    draw();
    wake();
  }

  // ---------- sparkles (capped, so fast mice stay smooth) ----------
  function bit(kindName, text, px, py, dx, dy, ms) {
    if (layer.childElementCount > 30) return;
    const el = Object.assign(document.createElement('i'), { className: kindName, textContent: text });
    el.style.left = px + 'px'; el.style.top = py + 'px';
    layer.prepend(el); // under the cursor
    el.animate([
      { translate: '-50% -50%', scale: kindName === 'ring' ? .2 : 1, opacity: 1 },
      { translate: `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`, scale: kindName === 'ring' ? 1.6 : .2, opacity: 0 }
    ], { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
  let lx = 0, ly = 0;
  addEventListener('pointermove', e => {
    track(e);
    if (!on || e.pointerType !== 'mouse' || calm() || Math.hypot(e.clientX - lx, e.clientY - ly) < 34) return;
    lx = e.clientX; ly = e.clientY;
    bit('spark', '✦', lx + 6, ly + 10, Math.random() * 24 - 12, 14 + Math.random() * 18, 500);
  }, { passive: true, capture: true });
  addEventListener('pointerdown', e => {
    down = true;
    track(e);
    if (!on || e.pointerType !== 'mouse' || calm()) return;
    wobble = .12; // squish on click
    bit('ring', '', x, y, 0, 0, 450);
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2;
      bit('spark', k % 2 ? '♥' : '✦', x, y, Math.cos(a) * 40, Math.sin(a) * 40, 550);
    }
  }, true);
  addEventListener('pointerup', e => { down = false; track(e); if (!calm()) { wobble = -.08; wake(); } }, true);
  addEventListener('pointercancel', () => { down = false; }, true);
  addEventListener('pointerover', e => { if (!jelly.hidden) track(e); }, true);
  document.documentElement.addEventListener('pointerleave', hide);
  addEventListener('blur', () => { down = false; hide(); });

  // ---------- the settings (added again if the settings box gets rebuilt) ----------
  Object.assign(T, { 'Custom cursor': 'Sariling cursor', 'Cursor tilt': 'Tagilid ng cursor' });
  const make = (id, html) => Object.assign(document.createElement('label'), { id, innerHTML: html });
  const toggle = make('cursor-row', '<input type="checkbox"> <span data-t>Custom cursor</span>');
  const slider = make('tilt-row', '<span data-t>Cursor tilt</span> <input type="range" min="-180" max="180" step="5"> <b></b>');
  const box = toggle.querySelector('input'), range = slider.querySelector('input'), degrees = slider.querySelector('b');
  box.checked = on; range.value = tilt; degrees.textContent = tilt + '°';
  box.onchange = () => {
    on = box.checked; keep('tfp-cursor-on', on ? '1' : '0');
    if (!on) { hide(); layer.querySelectorAll('i').forEach(i => i.remove()); }
  };
  range.oninput = () => { tilt = +range.value; degrees.textContent = tilt + '°'; keep('tfp-cursor-tilt', tilt); wake(); };
  const place = () => {
    const panel = document.querySelector('dialog#settings');
    if (panel && !panel.contains(toggle)) {
      panel.append(toggle, slider);
      panel.querySelectorAll('#cursor-row [data-t],#tilt-row [data-t]').forEach(el => { el.dataset.en = el.textContent; el.textContent = tr(el.textContent); });
    }
  };
  place();
  // a newly opened menu would cover the cursor, so lift the layer back on top
  new MutationObserver(list => {
    place();
    if (list.some(m => m.attributeName === 'open')) raise();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
})();
