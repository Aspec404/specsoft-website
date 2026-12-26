// Smooth cursor tracking + memes and easter eggs. Loads last.
SET.memes ??= false; SET.meme ??= 70;

// ---------- cursor tracking: glide toward the mouse, one step per frame ----------
let tx = 0, ty = 0, cx = 0, cy = 0, frame = 0;
function glide() {
  const on = SET.track && !calm(), gx = on ? tx : 0, gy = on ? ty : 0;
  cx += (gx - cx) * .12; cy += (gy - cy) * .12;
  const done = Math.abs(gx - cx) + Math.abs(gy - cy) < .05;
  if (done) { cx = gx; cy = gy; }
  document.documentElement.style.setProperty('--sx', cx + 'px');
  document.documentElement.style.setProperty('--sy', cy + 'px');
  frame = done ? 0 : requestAnimationFrame(glide);
}
const wake = () => { frame ||= requestAnimationFrame(glide); };
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  tx = (e.clientX / innerWidth - .5) * 24; ty = (e.clientY / innerHeight - .5) * 10;
  wake();
});

// ---------- meme settings ----------
panel.insertAdjacentHTML('beforeend',
  row('Allow memes', '<input type="checkbox" name="memes">') + row('Meme SFX volume', '<input type="range" name="meme" min="0" max="100">'));
Object.assign(T, { 'Allow memes': 'Payagan ang memes', 'Meme SFX volume': 'Lakas ng meme SFX' });
const save = () => { try { localStorage.setItem('tfp-settings', JSON.stringify(SET)); } catch {} };
for (const name of ['memes', 'meme']) {
  const el = panel.querySelector(`[name=${name}]`);
  el[name === 'memes' ? 'checked' : 'value'] = SET[name];
  el.oninput = () => { SET[name] = name === 'memes' ? el.checked : +el.value; save(); };
}
panel.querySelector('[name=track]').addEventListener('input', wake);
apply();

// ---------- the memes ----------
const MEMES = {
  '777': ['777', 'I JUST HIT THE JACKPOT'], '911': ['911', 'Hello? My opponent is cheating'], '67': ['6 7', 'SIX SEVEEEN'],
  '666': ['666', 'Akira: oh, you called?'], '404': ['404', 'Skill not found'], '123': ['123', 'Bro learned to count'],
  '000': ['000', 'Triple nothing. Impressive'], poke: ['STOP', 'Akira is filing a complaint'], door: ['KNOCK', '...something knocked back']
};
let memeTimer;
function meme(id) {
  if (!SET.memes) return;
  const [big, small] = MEMES[id];
  document.getElementById('meme')?.remove();
  const el = Object.assign(document.createElement('div'), { id: 'meme', textContent: big });
  el.append(Object.assign(document.createElement('small'), { textContent: small }));
  document.body.append(el);
  if (!calm()) el.animate([{ scale: .2, rotate: '-20deg' }, { scale: 1.15, rotate: '4deg' }, { scale: 1, rotate: '0deg' }], { duration: 400 });
  clearTimeout(memeTimer);
  memeTimer = setTimeout(() => el.remove(), 2200);
  // its own sound if you added one, else the shared meme sound, else a bleep
  const sound = (file, fallback) => {
    const a = new Audio(file);
    a.volume = SET.meme / 100;
    a.onerror = fallback;
    a.play().catch(() => {});
  };
  if (SET.meme) sound(`tfp-meme-${id}.mp3`, () => sound('tfp-meme.mp3', () => beep(880, .4, 'square')));
}

// your number cards in a row spell the meme
let digits = '';
const inner = { play, start };
play = (hand, other, i, isYou) => {
  const v = hand[i].v;
  if (isYou) {
    digits = /^\d$/.test(v) ? (digits + v).slice(-3) : '';
    const hit = Object.keys(MEMES).find(k => digits.endsWith(k));
    if (hit) { meme(hit); digits = ''; }
  }
  return inner.play(hand, other, i, isYou);
};
start = () => { digits = ''; return inner.start(); };

// eggs: poke Akira 7 times, knock on the locked door 10 times
let pokes = 0, knocks = 0;
$('sprite').addEventListener('click', () => { if (++pokes % 7 === 0) meme('poke'); });
$('door').addEventListener('click', () => { if (++knocks % 10 === 0) meme('door'); });

// ---------- meme exclusive: yeet a chair at Akira ----------
(() => {
  const STUN = 3500, COOLDOWN = 60000;
  const CHAIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v10M17 3v10M7 6h10M7 9h10M5 13h14v3H5zM7 16v5M17 16v5"/></svg>';
  MEMES.chair = ['BONK', 'Akira has been introduced to furniture'];

  const btn = document.createElement('button');
  btn.id = 'yeet'; btn.type = 'button'; btn.hidden = true;
  btn.setAttribute('aria-label', 'Yeet a chair to Akira');
  btn.innerHTML = CHAIR + '<b></b><span>Yeet a chair to Akira</span>';
  document.body.append(btn);

  let readyAt = 0, stun = null;
  try { readyAt = +sessionStorage.getItem('tfp-yeet') || 0; } catch {}
  // is she really there? not in the lobby, not away, not still walking in
  const here = () => started && $('hall').hidden && !['lobby', 'empty', 'walking'].some(c => document.body.classList.contains(c)) &&
    $('sprite').getClientRects().length > 0 && getComputedStyle($('sprite')).visibility !== 'hidden';
  // only when Akira is at the table, and only while memes are allowed
  setInterval(() => {
    btn.hidden = !(SET.memes && here());
    const left = Math.ceil((readyAt - Date.now()) / 1000);
    btn.classList.toggle('cooling', left > 0);
    btn.querySelector('b').textContent = left > 0 ? left : '';
    btn.querySelector('span').textContent = left > 0 ? `Chair restocking: ${left}s` : busy ? 'Wait for your turn' : 'Yeet a chair to Akira';
  }, 250);

  // where her head is (the picture sits at the bottom of its box)
  function head() {
    const img = $('sprite'), r = img.getBoundingClientRect();
    const h = Math.min(r.height, r.width * (img.naturalHeight / img.naturalWidth || 1));
    return { x: r.left + r.width / 2, y: r.bottom - h * .86 };
  }

  async function yeet() {
    if (busy || stun || !here() || Date.now() < readyAt) return;
    readyAt = Date.now() + COOLDOWN;
    try { sessionStorage.setItem('tfp-yeet', readyAt); } catch {}
    let wake;
    stun = new Promise(done => wake = done);
    const at = head(), still = calm();

    const chair = document.createElement('div');
    chair.className = 'flying-chair'; chair.innerHTML = CHAIR;
    document.body.append(chair);
    // thrown from your side of the counter: huge and close, shrinking as it flies at her
    if (!still) await chair.animate([
      { left: innerWidth / 2 - 32 + 'px', top: innerHeight - 20 + 'px', rotate: '0deg', scale: 6 },
      { left: (innerWidth / 2 + at.x) / 2 - 32 + 'px', top: at.y - 80 + 'px', rotate: '400deg', scale: 3, offset: .6 },
      { left: at.x - 32 + 'px', top: at.y - 32 + 'px', rotate: '720deg', scale: 1.4 }
    ], { duration: 650, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' }).finished;

    // BONK
    meme('chair');
    say('Akira got hit by a chair.', 'OW! Who installed flying furniture?!', 'OW');
    if (still) chair.remove();
    else {
      chair.animate([{ translate: '0 0', opacity: 1 }, { translate: '140px 70vh', rotate: '1700deg', opacity: 0 }],
        { duration: 800, easing: 'ease-in', fill: 'forwards' }).finished.then(() => chair.remove());
      document.body.animate([0, -14, 12, -8, 5, 0].map(x => ({ translate: x + 'px 0' })), 350);
      $('sprite').animate([0, -7, 6, -5, 4, -2, 0].map(d => ({ rotate: d + 'deg' })), { duration: STUN / 2, iterations: 2 });
    }
    const dizzy = document.createElement('div');
    dizzy.id = 'dizzy';
    dizzy.style.left = at.x + 'px'; dizzy.style.top = at.y - 24 + 'px';
    dizzy.innerHTML = '<i></i><i></i><i></i><i></i><i></i><b>@_@</b>';
    document.body.append(dizzy);
    [...dizzy.querySelectorAll('i')].forEach((star, i) => {
      // five stars chasing each other around a flat ring
      const ring = Array.from({ length: 25 }, (_, k) => {
        const a = (k / 24 + i / 5) * Math.PI * 2;
        return { translate: `${Math.cos(a) * 70}px ${Math.sin(a) * 20}px`, scale: 1 + Math.sin(a) * .35 };
      });
      star.animate(ring, { duration: 1100, iterations: still ? 1 : Infinity });
    });
    await new Promise(done => setTimeout(done, STUN));
    dizzy.remove();
    stun = null; wake();
    if (!busy) say('Akira shakes the stars out of her head.', 'I saw three of you. All rude.', 'OW');
  }
  btn.onclick = yeet;

  // stunned means stunned: her turn waits until the stars are gone
  const turn = akiraTurn;
  akiraTurn = async () => {
    if (stun) { autosave(snapshot('akira')); await stun; }
    return turn();
  };
})();
