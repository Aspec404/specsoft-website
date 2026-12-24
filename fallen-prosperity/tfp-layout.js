// Keeps the deck and pile above your hand's text on any screen size. Load last.
const tableBox = document.querySelector('.table'), handBox = $('hand').parentElement;
function fitTable() {
  const root = document.documentElement.style;
  // hand card size follows the screen
  root.setProperty('--k', Math.max(.7, Math.min(1.4, innerHeight / 600, innerWidth / 340)).toFixed(2));
  root.removeProperty('--line');
  tableBox.style.height = '';
  const usual = tableBox.getBoundingClientRect().top, floor = handBox.getBoundingClientRect().top;
  const size = Math.round(Math.max(72, Math.min(132, innerHeight * .17)));
  // cards lie tilted, so they only look about 60% as tall; that much counter must show above your hand
  const line = Math.min(usual, floor - size * .66 - 30);
  tableBox.style.setProperty('--cardh', size + 'px');
  // moving the line moves the counter art, Akira and the cards together
  if (line < usual) root.setProperty('--line', line + 'px');
  tableBox.style.height = floor - line - 24 + 'px';
}
new ResizeObserver(fitTable).observe(handBox);
addEventListener('resize', fitTable);
fitTable();

// ---------- the counter TV: live match stats on the screen painted into tfp-counter.webp ----------
const tv = Object.assign(document.createElement('div'), { id: 'tv' });
tv.setAttribute('role', 'status');
tv.setAttribute('aria-label', 'Match stats');
document.body.prepend(tv); // first in the page, so Akira and the cards stay in front of it
function placeTv() {
  // on narrow screens the painted TV is off screen or behind Akira, so a small one takes over
  const artW = Math.max(innerHeight, innerWidth * .5632) * 1.04 * 1456 / 819;
  tv.classList.toggle('mini', (innerWidth - artW) / 2 + artW * .1906 < 4);
}
let tvShown = '';
function drawTv() {
  const t = (en, fil) => (SET.lang === 'fil' ? fil : en);
  tv.hidden = !$('hall').hidden;
  const playing = started && you && !document.body.classList.contains('lobby');
  const alert = !!playing && akira.length === 1;
  let html = `<b class="tv-title">PROSPERITY TV</b><p class="tv-idle">${t('WAITING FOR A PLAYER', 'NAGHIHINTAY NG MANLALARO')}</p>`;
  if (playing) {
    const [limit] = tier();
    const row = (name, n) => `<p class="tv-count${n >= limit - 3 ? ' full' : ''}"><span>${name}</span><b>${n}/${limit}</b><i style="--fill:${Math.min(100, n / limit * 100)}%"></i></p>`;
    html = `<b class="tv-title">${alert ? t('⚠ AKIRA: 1 CARD ⚠', '⚠ AKIRA: 1 BARAHA ⚠') : `LEVEL ${level}/20`}</b>`
      + row(t('YOU', 'IKAW'), you.length) + row('AKIRA', akira.length)
      + `<p><span>${SUITS[color]?.join(' ') ?? ''}</span><span>${stack ? `+${stack}!` : `${played.length} ${t('placed', 'nailapag')}`}</span></p>`
      + `<p><span>${'♥'.repeat(Math.max(0, 3 - losses))}</span><span>✝ ${cross}</span></p>`;
  }
  tv.classList.toggle('alert', alert);
  if (html !== tvShown) tv.innerHTML = tvShown = html;
}
addEventListener('resize', placeTv);
// text follows the screen size
new ResizeObserver(() => { tv.style.fontSize = Math.min(tv.offsetWidth * .078, tv.offsetHeight * .095) + 'px'; }).observe(tv);
placeTv();
drawTv();
setInterval(drawTv, 250); // cheap: the screen only redraws when a number changes
