// Lobby music + the 6/9 flip. Load after tfp-deck.js.

// ---------- lobby music: plays in the hall, stops at the counter ----------
(() => {
  const KEY = 'tfp-lobby', song = new Audio('tfp-lobby.mp3');
  let set = { on: true, vol: 50 };
  try { set = { ...set, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  song.loop = true;
  const sync = () => {
    song.volume = set.vol / 100;
    song.muted = ost.muted;
    const inLobby = !$('hall').hidden || document.getElementById('spirit')?.hidden === false; // spirit hall too
    const want = set.on && inLobby && ost.paused && !document.hidden;
    if (!want) song.pause();
    else if (song.paused) song.play().catch(() => {}); // browsers wait for your first tap
  };
  new MutationObserver(sync).observe($('hall'), { attributeFilter: ['hidden'] });
  ['play', 'pause'].forEach(type => ost.addEventListener(type, sync));
  document.addEventListener('visibilitychange', sync);
  addEventListener('pointerdown', sync);
  addEventListener('click', sync);
  sync();

  const box = document.createElement('section');
  box.id = 'lobby-row';
  box.innerHTML = '<h3>Volume</h3><label><input type="checkbox"> Lobby music</label><label>Lobby volume <input type="range" min="0" max="100"></label>';
  const [toggle, slider] = box.querySelectorAll('input');
  toggle.checked = set.on; slider.value = set.vol;
  box.oninput = () => {
    set = { on: toggle.checked, vol: +slider.value };
    try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {}
    sync();
  };
  const place = () => {
    const panel = document.querySelector('dialog#settings');
    if (panel && !panel.contains(box)) panel.append(box);
  };
  new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  place();
})();

// ---------- flip a 6 into a 9 (and back) ----------
(() => {
  const can = card => !busy && /^[69]$/.test(card?.v) && you?.includes(card);
  function flipButton(card) {
    const b = Object.assign(document.createElement('button'), { className: 'flip-btn', textContent: `⟲ Flip to ${card.v === '6' ? 9 : 6}` });
    b.onpointerdown = b.onpointerup = e => e.stopPropagation();
    b.onclick = e => {
      e.stopPropagation();
      b.remove(); $('view').hidden = true;
      if (!can(card)) return;
      card.v = card.v === '6' ? '9' : '6';
      card.flip = false;
      render(); // this also checks for 911
    };
    return b;
  }
  const clear = () => document.querySelectorAll('body > .flip-btn').forEach(b => b.remove());
  // phone: hold the card. computer: right click also works
  const look = inspect;
  inspect = card => {
    look(card);
    clear();
    if (can(card)) $('view').append(flipButton(card));
  };
  // computer: hover shows the button above the card
  $('hand').addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('.card');
    if (!el) return;
    clear();
    if (!can(el.card)) return;
    const r = el.getBoundingClientRect(), b = flipButton(el.card);
    b.style.left = r.left + r.width / 2 + 'px';
    b.style.top = r.top + 'px';
    document.body.append(b);
  });
  addEventListener('pointerdown', e => { if (!e.target.closest('.flip-btn')) clear(); }, true);
  addEventListener('pointerover', e => { if (!e.target.closest('#hand, .flip-btn')) clear(); });
  $('hand').addEventListener('scroll', clear);
})();
