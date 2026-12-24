// Fit the game to the part of the screen you can really see (phone toolbars eat the bottom). Load last.
(() => {
  const view = window.visualViewport;
  const fit = () => {
    // skip while pinch-zoomed or typing, so the table does not jump around
    if (view && view.scale > 1.01 || document.activeElement?.id === 'chat-text') return;
    document.documentElement.style.setProperty('--app-h', (view ? view.height : innerHeight) + 'px');
    if (typeof fitTable === 'function') fitTable();
  };
  (view || window).addEventListener('resize', fit);
  addEventListener('load', fit);
  fit();
})();

// the deck tucks itself away after you use a card or tap somewhere else
(() => {
  const close = () => { if ($('tray').classList.contains('open')) $('deck-tab').click(); };
  let dragging = false;
  addEventListener('pointerdown', e => {
    dragging = !!e.target.closest?.('#tray button');
    if (!e.target.closest?.('#tray, #deck-tab, dialog')) close();
  }, true);
  addEventListener('pointerup', () => { if (dragging) setTimeout(close); dragging = false; });
})();

// freeze rescue: if the table stays locked with nothing happening, unlock it and say why
(() => {
  let lastError = '', seen = '', since = Date.now();
  addEventListener('error', e => { lastError = e.message; });
  addEventListener('unhandledrejection', e => { lastError = String(e.reason?.message || e.reason); });
  setInterval(() => {
    const waiting = document.hidden || !started || !$('hall').hidden || !$('uno').hidden ||
      document.body.classList.contains('lobby') || document.querySelector('dialog[open], #cut');
    if (waiting) { since = Date.now(); return; }
    // unlocked but still drawn as locked: just redraw
    if (!busy) { since = Date.now(); if ($('draw').disabled) render(); return; }
    const now = [sayId, played.length, you.length, akira.length].join();
    if (now !== seen) { seen = now; since = Date.now(); return; }
    if (Date.now() - since < 12000) return;
    since = Date.now();
    busy = false;
    render();
    $('info').textContent = 'Unstuck! ' + (lastError || 'No error caught.');
  }, 1000);
})();

// full screen for phones held sideways (browsers only allow it from a tap)
(() => {
  const page = document.documentElement;
  const enter = page.requestFullscreen || page.webkitRequestFullscreen;
  if (!enter) return; // this browser can't do it (iPhone Safari), so no button
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  const b = document.createElement('button');
  b.id = 'fs'; b.type = 'button'; b.className = 'orb'; b.textContent = '⛶';
  b.setAttribute('aria-label', 'Full screen');
  b.onclick = async () => {
    try { await (isFull() ? leave.call(document) : enter.call(page)); }
    catch (err) { console.log('Full screen failed:', err); }
  };
  document.body.append(b);
  const label = () => b.setAttribute('aria-label', isFull() ? 'Exit full screen' : 'Full screen');
  document.addEventListener('fullscreenchange', label);
  document.addEventListener('webkitfullscreenchange', label);
  // turning the phone upright leaves full screen
  matchMedia('(orientation: portrait)').addEventListener('change', async e => {
    if (e.matches && isFull()) try { await leave.call(document); } catch {}
  });
})();
