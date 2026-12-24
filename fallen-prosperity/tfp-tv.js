// The counter TV: live match stats on the screen painted into tfp-counter.webp. Red glitch when Akira is down to 1 card.
(() => {
  const tv = document.createElement('aside');
  tv.id = 'tv';
  tv.setAttribute('aria-label', 'Match stats');
  document.body.prepend(tv); // first in the page, so Akira and the cards stay in front of it

  // on narrow screens the painted TV is off screen or behind Akira, so a small one takes over
  function place() {
    const artW = Math.max(innerHeight, innerWidth * .5632) * 1.04 * 1456 / 819;
    tv.classList.toggle('mini', (innerWidth - artW) / 2 + artW * .1906 < 4);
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
