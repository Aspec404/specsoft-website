// The counter TV: live match stats on the screen painted into tfp-counter.webp. Red glitch when Akira is down to 1 card.
(() => {
  const tv = document.createElement('aside');
  tv.id = 'tv';
  tv.setAttribute('aria-label', 'Match stats');
  // a cut-out of the painted TV sits above Akira, so she walks behind it instead of over it
  const shell = Object.assign(document.createElement('div'), { id: 'tv-art' });
  shell.setAttribute('aria-hidden', 'true');
  document.body.prepend(shell, tv);

  // on narrow screens the painted TV is off screen or behind Akira, so a small one takes over
  function place() {
    const artW = Math.max(innerHeight, innerWidth * .5632) * 1.04 * 1456 / 819;
    tv.classList.toggle('mini', (innerWidth - artW) / 2 + artW * .1906 < 4);
    shell.hidden = tv.classList.contains('mini');
  }
  let shown = '';
  function update() {
    const t = (en, fil) => (SET.lang === 'fil' ? fil : en);
    tv.hidden = !$('hall').hidden;
    const playing = started && you && akira && !document.body.classList.contains('lobby');
    const danger = !!playing && akira.length === 1;
    let html = `<b class="title">PROSPERITY TV</b><p class="wait">${t('WAITING FOR A PLAYER', 'NAGHIHINTAY NG MANLALARO')}</p>`;
    if (playing) {
      const [limit] = tier();
      const count = (name, n) => `<p class="count${n >= limit - 3 ? ' full' : ''}"><span>${name}</span><b>${n}/${limit}</b><i style="--fill:${Math.min(100, n / limit * 100)}%"></i></p>`;
      html = `<b class="title">${danger ? t('⚠ AKIRA: 1 CARD ⚠', '⚠ AKIRA: 1 BARAHA ⚠') : `LEVEL ${level}/20`}</b>`
        + count(t('YOU', 'IKAW'), you.length) + count('AKIRA', akira.length)
        + `<p><span>${t('WIN', 'PANALO')} ${wins}/${need()} ${'♥'.repeat(Math.max(0, 3 - losses))}</span><span>✝ ${cross}</span></p>`
        + `<p><span>${stack ? `+${stack}!` : SUITS[color]?.join(' ') ?? ''}</span><span>${coins} ${t('COINS', 'BARYA')}</span></p>`;
    }
    tv.classList.toggle('danger', danger);
    if (html !== shown) tv.innerHTML = shown = html;
  }
  // text follows the screen size
  new ResizeObserver(() => { tv.style.fontSize = Math.min(tv.offsetWidth * .078, tv.offsetHeight * .095) + 'px'; }).observe(tv);
  addEventListener('resize', place);
  place();
  update();
  setInterval(update, 250); // only redraws when a number changes
})();

// ---------- Akira's walk to the counter (replaces the plain slide in tfp.js) ----------
arrive = async function () {
  if (!document.body.classList.contains('empty')) return;
  sayId++;
  const her = $('sprite');
  her.src = 'tfp-akira-smirk.webp';
  her.classList.remove('mad');
  $('say').className = ''; $('say').textContent = '';
  document.body.classList.add('walking');
  scene(true, false);
  if (!calm()) {
    const steps = 6, time = 2400, from = -(innerWidth / 2 + 260);
    const frames = Array.from({ length: 73 }, (_, i) => {
      const p = i / 72, near = 1 - (1 - p) ** 1.7; // she slows down as she reaches you
      const swing = Math.sin(p * steps * Math.PI), lift = Math.abs(swing), fade = 1 - p * .55;
      const x = from * (1 - near), y = -18 * lift * fade, size = .9 + .1 * near;
      return { transform: `translate(${x}px,${y}px) rotate(${(swing * 2.4 + 2 * (1 - p)) * (p < 1)}deg) scale(${size},${size * (1 - (1 - lift) * .025 * (p < 1))})` };
    });
    her.style.transformOrigin = '50% 100%'; // she sways from her feet
    // soft footsteps, one each time a foot lands
    const taps = Array.from({ length: steps }, (_, k) => setTimeout(() => beep(95, .07, 'sine'), time * (k + 1) / steps));
    await her.animate(frames, { duration: time }).finished.catch(() => {});
    taps.forEach(clearTimeout);
    // a little settle as she leans on the counter
    await her.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.025,.965)' }, { transform: 'scale(.99,1.015)' }, { transform: 'scale(1,1)' }],
      { duration: 380, easing: 'ease-out' }).finished.catch(() => {});
    her.style.transformOrigin = '';
  }
  document.body.classList.remove('walking');
};
