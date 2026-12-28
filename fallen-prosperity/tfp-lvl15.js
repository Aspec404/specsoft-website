// Level 15+: Akira's yandere form. Load LAST. Keyboard: akira:enablelvl15 / akira:disablelvl15
(() => {
  let on = false, asking = false, before = 1, timers = [];
  let safe = SET.calm ?? calm(), bolt = 0;
  const layer = Object.assign(document.createElement('div'), { id: 'y15' });
  const paint = () => document.body.classList.toggle('y15-safe', safe);
  const remember = v => {
    SET.calm = safe = v;
    document.querySelector('#settings [name=calm]').checked = v;
    try { localStorage.setItem('tfp-settings', JSON.stringify(SET)); } catch {}
  };
  // one soft double flash now and then, never more than 3 a second
  function lightning() {
    if (safe || !SET.flash || document.hidden) return;
    layer.querySelector('.y15-flash')?.animate([0, .6, 0, 0, .35, 0].map(opacity => ({ opacity })), { duration: 900 });
  }

  // "Akira shuffles" becomes "I shuffle"
  const mine = t => t
    .replace(/\b(Akira|She) is\b/g, 'I am').replace(/\b(Akira|She) has\b/g, 'I have')
    .replace(/\b(Akira|She) (\w+?(?:ch|sh|ss))es\b/g, 'I $2').replace(/\b(Akira|She) (\w+)s\b/g, 'I $2')
    .replace(/\bAkira['’]s\b/g, 'my').replace(/\bAkira\b/g, 'me');
  const oldSay = say;
  say = (third, first, eye) => {
    if (!on) return oldSay(third, first, eye);
    const line = third === 'Too slow.' || third === 'No more games.' || third === 'I have been waiting for you.' ? third : pick(FACES.obsessed);
    oldSay(mine(line), undefined, eye);
    $('sprite').src = `tfp-akira-${pick(['yandere', 'obsessed', 'menace', 'dark_stare'])}.webp?v=2`;
  };

  const oldRender = render;
  render = () => {
    oldRender();
    if (!on) return;
    $('info').textContent = $('info').textContent.replace(/^Akira: (\d+) cards/, 'I have $1 cards').replace('Her mind', 'My mind');
    $('count').textContent = $('count').textContent.replace('Your hand', 'Show me your hand');
  };

  const R = Math.random;
  let spin = [], raf = 0;
  function add(tag, cls, css, text = '', box = layer) {
    const e = document.createElement(tag);
    e.className = cls; e.style.cssText = css; e.textContent = text;
    box.append(e);
    return e;
  }
  const wall = i => `${i % 2 ? 'right' : 'left'}:${R() * 22}%`;

  // wet, veiny eyes that open out of the dark
  const DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
    <clipPath id="y15-lid"><path d="M4 30Q42 2 96 27Q58 54 4 30Z"/></clipPath>
    <radialGradient id="y15-ball"><stop offset=".45" stop-color="#d9c3bd"/><stop offset="1" stop-color="#4a1018"/></radialGradient>
    <radialGradient id="y15-iris"><stop offset=".25" stop-color="#ff5a7d"/><stop offset=".7" stop-color="#a0002c"/><stop offset="1" stop-color="#1d0008"/></radialGradient></defs></svg>`;
  const EYE = `<svg viewBox="0 0 100 58"><g clip-path="url(#y15-lid)"><rect width="100" height="58" fill="url(#y15-ball)"/>
    <path d="M4 30q14-2 22 4m-20-8q10-6 20-3M96 27q-13 0-20 7m19-9q-10-7-21-5M10 32q9 6 17 6" fill="none" stroke="#8d1024" stroke-width=".7"/>
    <g class="iris"><circle cx="50" cy="27" r="15" fill="url(#y15-iris)"/><circle cx="50" cy="27" r="15" fill="none" stroke="#ff7b95" stroke-width="3" stroke-dasharray=".6 2.2" opacity=".35"/>
    <ellipse cx="50" cy="27" rx="4.5" ry="7" fill="#050002"/><circle cx="44" cy="21" r="3" fill="#fff"/><circle cx="56" cy="33" r="1.2" fill="#fff" opacity=".7"/></g>
    <path d="M4 30Q42 2 96 27" fill="none" stroke="#1b0309" stroke-width="12" opacity=".55"/></g>
    <path d="M1 31Q42-1 99 27" fill="none" stroke="#120106" stroke-width="3.5" stroke-linecap="round"/><path d="M6 31Q58 56 94 28" fill="none" stroke="#5c0f1d" stroke-width="1.5"/></svg>`;
  const NOOKS = [[8.8,45.4,4.4],[79.8,45.4,3.6],[17.2,42.9,2.8],[72.8,58.5,3],[12.7,93,4],[77.7,94,3.8],[84.7,59.7,2.6],[35,39.2,2.4],
    [69.7,47.3,2.4],[25.2,95,3],[88.9,91,3.4],[91,29.9,3],[7.1,56,2.6],[66,39,2]];
  function eyes(n) {
    const art = add('div', 'y15-art', '');
    NOOKS.slice(0, n).forEach(([x, y, w]) => add('i', 'y15-eye', `left:${x}%;top:${y}%;width:${w}%;--d:-${R() * 7}s`, '', art).innerHTML = EYE);
  }
  const look = (e, x, y) => { e.querySelector('.iris').style.translate = `${x}px ${y}px`; };

  function words(n) {
    const list = ['STAY', 'MINE', 'LOOK AT ME', 'DON\u2019T LEAVE', 'ONLY ME', 'NO WAY OUT'];
    for (let i = 0; i < n; i++) add('u', '', `${wall(i)};top:${10 + R() * 75}%;rotate:${R() * 30 - 15}deg;animation-delay:-${R() * 8}s`, list[i % list.length]);
  }

  // a whirlwind of the same cards you hold
  function tornado(n) {
    const box = add('div', 'y15-storm', '');
    spin = Array.from({ length: n }, (_, i) => {
      let el;
      if (i % 3) el = face({ c: i % 4, v: String(i % 10) });
      else el = Object.assign(document.createElement('div'), { className: 'card back' });
      box.append(el);
      return { el, a: R() * 6.28, h: i / n, s: .7 + R() * .7, f: R() * 360 };
    });
  }
  let panic = 0, drawn = 0;
  const bar = Object.assign(new Image(), { src: 'tfp-counter.webp' });
  const bend = Object.assign(document.createElement('canvas'), { id: 'y15-bend', width: 480, height: 270 });
  const pen = bend.getContext('2d');
  function warp(t) {
    if (!bar.complete || !bar.naturalWidth || t - drawn < 41) return; // 24fps
    drawn = t;
    const surge = Math.max(0, Math.sin(t / 1100)) ** 6; // every few seconds the room lurches
    const amp = 3 + panic * 10 + surge * 16, k = bar.naturalHeight / 270;
    const passes = surge > .3 ? [[1, 1], [.3, -1.7]] : [[1, 1]]; // double vision only during a lurch
    for (const [alpha, side] of passes) {
      pen.globalAlpha = alpha;
      for (let y = 0; y < 270; y += 5) {
        const still = Math.max(0, Math.min(1, (185 - y) / 45)); // no wobble at the counter and below
        const off = (Math.sin(y * .053 + t / 380) + Math.sin(y * .017 - t / 800)) * amp * side * still;
        pen.drawImage(bar, 0, y * k, bar.naturalWidth, 5 * k, off - 45, y, 570, 6);
      }
    }
    pen.globalAlpha = .4; pen.fillStyle = '#10000a'; pen.fillRect(0, 0, 480, 270); // darkened here, no CSS filter
  }
  function whirl(t) {
    raf = requestAnimationFrame(whirl);
    if (safe) return;
    warp(t);
    const fast = level >= 20 ? 1.6 : 1;
    for (const c of spin) {
      const a = c.a + t / 1000 * c.s * fast, h = (c.h + t / 14000 * fast) % 1; // rises as it circles
      const wide = innerWidth * (.16 + h * .36), depth = Math.sin(a); // funnel: wider at the top
      const x = innerWidth / 2 + Math.cos(a) * wide, y = innerHeight * (.95 - h) + depth * 55;
      c.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) perspective(500px) rotateY(${c.f + t * .25 * c.s}deg) rotateZ(${Math.cos(a) * 35}deg) scale(${.55 + (depth + 1) * .25})`;
      c.el.style.opacity = Math.min(1, h * 8, (1 - h) * 8) * (depth > 0 ? .7 : .35);
    }
  }

  // the TV loses it: only the screen changes, so it stays lined up with the painted set
  function freakOut() {
    if (safe || !on) return;
    const tv = $('tv'), nums = [...tv.querySelectorAll('.count b')], real = nums.map(b => b.textContent);
    const fake = pick(['???/???', '!!!/!!!', ':)/:)', '60/60', '45/45']);
    nums.forEach(b => { b.textContent = fake; });
    layer.querySelectorAll('.y15-eye').forEach(e => look(e, R() * 24 - 12, R() * 10 - 5));
    timers.push(setTimeout(() => {
      nums.forEach((b, i) => { b.textContent = real[i]; });
      
    }, 1100));
  }

  let point = null;
  function gaze() {
    const { x, y, tap } = point;
    point = null;
    const all = [...layer.querySelectorAll('.y15-eye')];
    const boxes = all.map(e => e.getBoundingClientRect()); // read everything first, then write
    all.forEach((e, i) => {
      const r = boxes[i], dx = x - r.x - r.width / 2, dy = y - r.y - r.height / 2, d = Math.hypot(dx, dy) || 1;
      look(e, dx / d * 14, dy / d * 6);
      if (tap && d < 40 && level < 20) e.remove();
    });
  }
  for (const type of ['pointermove', 'pointerdown']) addEventListener(type, ev => {
    if (!on) return;
    if (!point) requestAnimationFrame(gaze);
    point = { x: ev.clientX, y: ev.clientY, tap: type === 'pointerdown' || !!point?.tap };
  }, { passive: true });

  function song(src) {
    const playing = !ost.paused;
    ost.src = src;
    if (playing) music();
  }

  const clock = Object.assign(document.createElement('div'), { id: 'y15-clock' });
  clock.innerHTML = '<b></b><i></i>';
  let left = 0, state = '', beat = 0;
  function tick() {
    const max = level >= 20 ? 7 : 10;
    const waiting = busy || document.hidden || document.querySelector('dialog[open]') || !$('choices').hidden || !$('chat').hidden;
    const now = `${you.length}.${akira.length}.${placed}.${busy}`;
    if (now !== state) { state = now; left = max; }
    clock.hidden = !!waiting;
    if (waiting) { panic = 0; layer.style.setProperty('--panic', 0); return; }
    left -= .1;
    panic = 1 - Math.max(0, left) / max;
    layer.style.setProperty('--panic', panic.toFixed(2)); // the dark closes in
    clock.firstChild.textContent = Math.ceil(left);
    clock.lastChild.style.scale = `${Math.max(0, left / max)} 1`;
    clock.classList.toggle('hot', left < 4);
    beat -= .1;
    if (beat <= 0) { // heartbeat speeds up as time runs out
      beat = 1.1 - panic * .75;
      if (!ost.muted) { beep(55, .12, 'sine'); setTimeout(() => beep(45, .1, 'sine'), 140); }
    }
    if (left <= 0) { state = ''; say('Too slow.', undefined, 'VOID'); turn(null); }
  }

  function enter() {
    on = true;
    document.body.classList.add('y15');
    layer.innerHTML = DEFS;
    document.body.prepend(bend);
    document.body.append(layer);
    add('div', 'y15-flash', '');
    const hard = level >= 20;
    add('div', 'y15-dark', '');
    eyes(hard ? 10 : 6);
    layer.querySelectorAll('.y15-eye').forEach(e => add('span', 'y15-seep', `animation-delay:${R() * 4}s`, '', e));
    tornado(hard ? 18 : 12);
    add('div', 'y15-intro', '');
    raf = requestAnimationFrame(whirl);
    paint();
    ost.onerror = () => { ost.onerror = null; song('tfp-ost.mp3?v=10'); }; // no rock file yet
    song('tfp-ost-rock.mp3?v=2');
    state = '';
    document.body.append(clock);
    timers = [setInterval(freakOut, 2800), setInterval(tick, 100), setInterval(() => { safe = SET.calm ?? safe; paint(); if (++bolt % 5 === 0 || Math.random() < .08) lightning(); }, 1000)];
    say(level >= 20 ? 'I have been waiting for you.' : 'No more games.', undefined, 'VOID');
    render();
  }

  function leave() {
    on = false;
    timers.forEach(clearInterval);
    clock.remove();
    bend.remove();
    cancelAnimationFrame(raf);
    $('tv').querySelector('.y15-screen')?.remove();
    document.body.classList.remove('y15', 'y15-safe');
    layer.remove();
    ost.onerror = null;
    song('tfp-ost.mp3?v=10');
  }

  setInterval(async () => {
    const want = level >= 15 && $('hall').hidden && !document.body.classList.contains('lobby');
    if (!want) { if (on) leave(); return; }
    if (on || asking || $('ask').open) return;
    if (SET.calm === undefined) {
      asking = true;
      const choice = await ask('Warning: moving and distorting visuals ahead. Calm them down?',
        [['Yes, keep it calm', true], ['No, full chaos', false]]);
      remember(choice);
      asking = false;
    } else safe = SET.calm;
    if (level >= 15) enter();
  }, 500);

  let typed = '';
  addEventListener('keydown', e => {
    if (e.target.matches('input, textarea') || e.key.length !== 1) return; // skips Shift for ":"
    typed = (typed + e.key.toLowerCase()).slice(-18);
    const up = typed.endsWith('akira:enablelvl15'), down = typed.endsWith('akira:disablelvl15');
    if (!(up || down) || busy) return;
    typed = '';
    if (up && level < 15) before = level;
    if (on) leave();
    level = up ? 15 : before; wins = 0;
    if (!document.body.classList.contains('lobby') && $('hall').hidden) start();
  });
})();
