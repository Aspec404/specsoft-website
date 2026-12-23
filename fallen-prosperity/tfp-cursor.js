// Cursor sparkles, click bursts and the "Custom cursor" switch in Settings. Load after tfp-settings.js.
(() => {
  const KEY = 'tfp-cursor-on';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch {}
  const apply = () => { document.documentElement.classList.toggle('nocur', !on); };
  apply();

  // a popover layer, so sparkles also show on top of open menus
  const layer = Object.assign(document.createElement('div'), { id: 'sparks', popover: 'manual' });
  document.body.append(layer);
  const raise = () => { try { layer.hidePopover(); layer.showPopover(); } catch {} };
  raise();

  function bit(kind, text, x, y, dx, dy, ms) {
    const el = Object.assign(document.createElement('i'), { className: kind, textContent: text });
    el.style.left = x + 'px'; el.style.top = y + 'px';
    layer.append(el);
    el.animate([
      { translate: '-50% -50%', scale: kind === 'ring' ? .2 : 1, opacity: 1 },
      { translate: `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`, scale: kind === 'ring' ? 1.6 : .2, rotate: dx * 4 + 'deg', opacity: 0 }
    ], { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
  const live = e => on && e.pointerType === 'mouse' && !calm();
  let lx = 0, ly = 0;
  addEventListener('pointermove', e => {
    if (!live(e) || Math.hypot(e.clientX - lx, e.clientY - ly) < 22) return;
    lx = e.clientX; ly = e.clientY;
    bit('spark', '✦', lx + 6, ly + 10, Math.random() * 24 - 12, 14 + Math.random() * 18, 550);
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!live(e)) return;
    raise();
    const x = e.clientX, y = e.clientY;
    bit('ring', '', x, y, 0, 0, 450);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      bit('spark', k % 2 ? '♥' : '✦', x, y, Math.cos(a) * 42, Math.sin(a) * 42, 600);
    }
  }, true);

  // the switch (added again if the settings box gets rebuilt)
  const row = document.createElement('label');
  row.id = 'cursor-row';
  row.innerHTML = '<input type="checkbox"> Custom cursor';
  const box = row.firstChild;
  box.checked = on;
  box.onchange = () => {
    on = box.checked; apply();
    if (!on) layer.replaceChildren();
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
  };
  const place = () => {
    const panel = document.querySelector('dialog#settings');
    if (panel && !panel.contains(row)) panel.append(row);
  };
  new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  place();
})();
