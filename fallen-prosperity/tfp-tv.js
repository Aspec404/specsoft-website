// The counter TV: live match stats, red glitch when Akira is down to 1 card. Load after tfp-hold.js.
(() => {
  const tv = document.createElement('aside');
  tv.id = 'tv';
  tv.setAttribute('aria-label', 'Match stats');
  tv.innerHTML = '<div class="screen"><h4></h4><p class="big"><span>YOU</span><b></b></p><p class="big"><span>AKIRA</span><b></b></p><p></p><p></p><p></p></div>';
  document.body.append(tv);
  const title = tv.querySelector('h4'), [mine, hers] = tv.querySelectorAll('.big b');
  const rows = [...tv.querySelectorAll('p:not(.big)')];
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; }; // only redraw what changed
  function update() {
    tv.hidden = !started || !you || !akira;
    if (tv.hidden) return;
    const [limit] = tier(), danger = akira.length === 1;
    tv.classList.toggle('danger', danger);
    tv.classList.toggle('full', you.length >= limit - 3);
    put(title, danger ? '⚠ 1 CARD ⚠' : `LEVEL ${level}`);
    put(mine, `${you.length}/${limit}`);
    put(hers, `${akira.length}/${limit}`);
    put(rows[0], `WIN ${wins}/${need()} · ${'♥'.repeat(Math.max(0, 3 - losses))}`);
    put(rows[1], `${coins} COINS${cross ? ' · ✚' + cross : ''}`);
    put(rows[2], stack ? `INCOMING +${stack}` : `${SUITS[color]?.join(' ') ?? ''}`);
  }
  setInterval(update, 300);
  update();
})();
