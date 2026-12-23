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
