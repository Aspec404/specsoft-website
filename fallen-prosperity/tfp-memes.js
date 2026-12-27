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

// ---------- meme exclusive: yeet the bar stool at Akira ----------
(() => {
  const STUN = 4000, COOLDOWN = 60000;
  // [narration, what she says]. The first three go in order, so it gets more personal each time
  const HITS = [
    ['Akira wears the stool like a hat.', 'MY STOOL! I warm that one up for you every night!'],
    ['The stool explodes on her halo.', 'Again?! I named that one. His name was Gerald.'],
    ['Akira stares through the splinters.', 'Sweetie. I know where you sit. I know where you SLEEP.'],
    ['Akira spits out a chair leg.', 'Was it something I said? Was it the soul thing?'],
    ['Akira hugs a broken stool leg.', 'You can throw furniture, but you cannot text me back?'],
    ['Akira counts her remaining stools.', 'Kitty is charging ME for that. I will charge YOU. In kisses.'],
    ['Akira lies down on the counter.', 'I am telling everyone you did this. All two of my friends.'],
    ['Akira fixes her hair. It does not help.', 'I did my hair for you. FOR YOU.']
  ];
  const AFTER = [
    ['Akira gets up, still wobbling.', 'I can see three of you. I want to keep all three.'],
    ['Akira picks splinters out of her sleeve.', 'This goes in my diary. With a drawing.'],
    ['Akira pouts at you.', 'Say sorry to Gerald. Say it.'],
    ['Akira forces a smile.', 'I am not mad. I am just never forgetting it.']
  ];
  const calmSound = () => {
    if (!SET.meme) return;
    const sound = (file, fallback) => { const a = new Audio(file); a.volume = SET.meme / 100; a.onerror = fallback; a.play().catch(() => {}); };
    sound('tfp-meme-chair.mp3', () => sound('tfp-meme.mp3', () => beep(90, .35, 'sawtooth')));
  };
  const el = (cls, parent = document.body) => { const d = document.createElement('div'); d.className = cls; parent.append(d); return d; };
  const stool = '<img src="tfp-stool.png" alt="">';

  const btn = document.createElement('button');
  btn.id = 'yeet'; btn.type = 'button'; btn.hidden = true;
  btn.setAttribute('aria-label', 'Yeet a chair to Akira');
  btn.innerHTML = stool + '<b></b><span>Yeet a chair to Akira</span>';
  document.body.append(btn);

  let readyAt = 0, count = 0, stun = null;
  try { readyAt = +sessionStorage.getItem('tfp-yeet') || 0; count = +sessionStorage.getItem('tfp-yeet-n') || 0; } catch {}
  // is she really there? not in the lobby, not away, not still walking in
  const here = () => started && $('hall').hidden && !['lobby', 'empty', 'walking'].some(c => document.body.classList.contains(c)) &&
    $('sprite').getClientRects().length > 0 && getComputedStyle($('sprite')).visibility !== 'hidden';
  // only when Akira is at the table, and only while memes are allowed
  setInterval(() => {
    btn.hidden = !(SET.memes && here());
    const left = Math.ceil((readyAt - Date.now()) / 1000);
    btn.classList.toggle('cooling', left > 0);
    btn.querySelector('b').textContent = left > 0 ? left : '';
    btn.querySelector('span').textContent = left > 0 ? `Finding another stool: ${left}s` : busy ? 'Wait for your turn' : 'Yeet a chair to Akira';
  }, 250);

  // where her head is (the picture sits at the bottom of its box)
  function head() {
    const img = $('sprite'), r = img.getBoundingClientRect();
    const h = Math.min(r.height, r.width * (img.naturalHeight / img.naturalWidth || 1));
    return { x: r.left + r.width / 2, y: r.bottom - h * .82 };
  }

  // the stool breaks into pieces of its own picture: [shape, fly x, fly y, spin]
  const PIECES = [
    ['polygon(0 0,55% 0,45% 33%,0 33%)', -190, -90, -420], ['polygon(55% 0,100% 0,100% 33%,45% 33%)', 200, -130, 380],
    ['polygon(0 33%,42% 33%,36% 68%,0 68%)', -230, 20, -600], ['polygon(42% 33%,62% 33%,66% 68%,36% 68%)', 30, -190, 260],
    ['polygon(62% 33%,100% 33%,100% 68%,66% 68%)', 230, -10, 560], ['polygon(0 68%,50% 68%,44% 100%,0 100%)', -140, 110, -300],
    ['polygon(50% 68%,100% 68%,100% 100%,44% 100%)', 150, 130, 340]
  ];
  function smash(at) {
    const boom = el('boom');
    boom.style.left = at.x + 'px'; boom.style.top = at.y + 'px';
    const fx = (cls, frames, ms, easing = 'ease-out') => {
      const d = el(cls, boom);
      return d.animate(frames, { duration: ms, easing, fill: 'forwards' });
    };
    fx('flash', [{ scale: .2, opacity: 1 }, { scale: 2.4, opacity: 0 }], 350);
    fx('ring', [{ scale: .1, opacity: 1 }, { scale: 3.2, opacity: 0 }], 600);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, far = 70 + Math.random() * 170;
      const x = Math.cos(a) * far, y = Math.sin(a) * far;
      fx(i % 3 ? 'splinter' : 'dust', [{ translate: '0 0', rotate: '0deg', opacity: 1 },
        { translate: `${x}px ${y}px`, rotate: a * 200 + 'deg', opacity: 1, offset: .5 },
        { translate: `${x * 1.2}px ${y + 130}px`, rotate: a * 320 + 'deg', opacity: 0 }], 800 + Math.random() * 600);
    }
    for (const [shape, x, y, spin] of PIECES) {
      const part = el('piece', boom);
      part.innerHTML = stool;
      part.style.clipPath = shape;
      // burst out, then gravity takes them off the screen
      part.animate([{ translate: '0 0', rotate: '0deg' },
        { translate: `${x}px ${y}px`, rotate: spin * .5 + 'deg', offset: .35, easing: 'ease-in' },
        { translate: `${x * 1.5}px 80vh`, rotate: spin + 'deg' }], { duration: 1500, easing: 'ease-out', fill: 'forwards' });
    }
    setTimeout(() => boom.remove(), 1700);
    document.body.animate([0, -20, 18, -13, 9, -5, 0].map((x, i) => ({ translate: `${x}px ${i % 2 ? -x / 2 : x / 3}px` })), 500);
  }

  async function yeet() {
    if (busy || stun || !here() || Date.now() < readyAt) return;
    readyAt = Date.now() + COOLDOWN;
    const [third, line] = HITS[count < 3 ? count : 3 + Math.floor(Math.random() * (HITS.length - 3))];
    count++;
    try { sessionStorage.setItem('tfp-yeet', readyAt); sessionStorage.setItem('tfp-yeet-n', count); } catch {}
    let wake;
    stun = new Promise(done => wake = done);
    const at = head(), still = calm();

    if (!still) {
      say('Akira sees you pick up a stool. "Sweetie... no."', '', 'EX');
      const chair = el('flying-chair');
      chair.innerHTML = stool;
      // thrown from your side of the counter: huge and close, shrinking as it flies at her
      const near = { left: innerWidth / 2 - 45 + 'px', top: innerHeight - 190 + 'px', scale: 3 };
      await chair.animate([
        { ...near, top: innerHeight + 'px', rotate: '0deg' },
        { ...near, rotate: '-20deg', offset: .3 },
        { ...near, rotate: '14deg', offset: .42 },
        { ...near, rotate: '-35deg', scale: 3.4, offset: .55 },
        { left: (innerWidth / 2 + at.x) / 2 - 45 + 'px', top: at.y - 170 + 'px', rotate: '380deg', scale: 1.8, offset: .82 },
        { left: at.x - 45 + 'px', top: at.y - 90 + 'px', rotate: '720deg', scale: 1 }
      ], { duration: 1300, easing: 'ease-in', fill: 'forwards' }).finished;
      chair.remove();
      smash(at);
    }
    calmSound();
    say(third, line, 'OW');
    if (!still) {
      // knocked back, then swaying
      $('sprite').animate([{ rotate: '0deg', scale: 1 }, { rotate: '-14deg', scale: '1.12 .85', offset: .08 },
        { rotate: '9deg', scale: '.93 1.06', offset: .2 }, { rotate: '-7deg', scale: 1, offset: .4 },
        { rotate: '6deg', offset: .6 }, { rotate: '-4deg', offset: .8 }, { rotate: '0deg', scale: 1 }], STUN);
    }
    const dizzy = el('');
    dizzy.id = 'dizzy';
    dizzy.style.left = at.x + 'px'; dizzy.style.top = at.y - 34 + 'px';
    dizzy.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    [...dizzy.children].forEach((star, i) => {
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
    if (!busy) say(...AFTER[(count - 1) % AFTER.length], 'OW');
  }
  btn.onclick = yeet;

  // stunned means stunned: her turn waits until the stars are gone
  const turn = akiraTurn;
  akiraTurn = async () => {
    if (stun) { autosave(snapshot('akira')); await stun; }
    return turn();
  };
})();
