// The 777 cutscene: deadpan stare, dialogue, then the drop. Loads after tfp-fx.js.
const SCRIPT = {
  en: ['...', 'Seven. Seven. Seven.', 'Did you just hit the jackpot. In MY hotel.', 'I shuffled that deck myself.', 'Fine. Play the song.'],
  fil: ['...', 'Siyete. Siyete. Siyete.', 'Nag-jackpot ka talaga. Sa hotel KO.', 'Ako mismo ang nagbalasa niyan.', 'Sige. Patugtugin mo na.']
};
const reelShow = jackpot;
let playing = false;
jackpot = async () => {
  if (playing) return;
  playing = true;
  document.querySelectorAll('dialog#settings[open], dialog#saves[open]').forEach(d => d.close()); // dialogs would cover it
  const song = new Audio('i-just-hit-the-jackpot.mp3');
  song.volume = SET.meme / 100;
  // unlock it during your tap, so phones let it play later
  song.muted = true;
  song.play().then(() => { song.pause(); song.currentTime = 0; }).catch(() => {});
  const resumeOst = !ost.paused;
  ost.pause();

  const cut = Object.assign(document.createElement('div'), { id: 'cut',
    innerHTML: '<img src="tfp-akira-stare.webp" alt="Akira staring at you"><p></p><small>tap to skip</small>' });
  document.body.append(cut);
  const img = cut.querySelector('img'), text = cut.querySelector('p');
  let done = false, finish;
  const skipped = new Promise(r => { finish = r; });
  cut.onclick = () => { done = true; finish(); };
  const pause = ms => Promise.race([wait(ms), skipped]);
  if (!calm()) img.animate([{ scale: 1 }, { scale: 1.6 }], { duration: 9000, fill: 'forwards' }); // slow zoom into her eyes

  for (const line of SCRIPT[SET.lang]) {
    if (done) break;
    text.textContent = line; beep(240, .06, 'sine');
    await pause(line === '...' ? 1400 : 2100);
  }
  if (!done) {
    text.remove();
    img.getAnimations().forEach(a => a.cancel());
    img.src = 'tfp-akira-laugh.webp';
    song.muted = !SET.meme;
    song.play().catch(() => console.log('Add i-just-hit-the-jackpot.mp3 to the game folder'));
    reelShow();
    party(cut);
    // bouncy dance: squash on the beat, stretch on the way up, pivot at her waist
    img.style.transformOrigin = '50% 100%';
    const step = (x, y, turn, sx, sy) => ({ transform: `translate(${x}px,${y}px) rotate(${turn}deg) scale(${sx},${sy})`, easing: 'cubic-bezier(.45,0,.55,1)' });
    if (!calm()) img.animate([
      step(0, 0, 0, 1, 1), step(-22, 14, -3, 1.06, .93), step(-55, -26, -9, .96, 1.05), step(-30, 4, -4, 1.02, .98),
      step(0, 14, 0, 1.06, .93), step(22, 14, 3, 1.06, .93), step(55, -26, 9, .96, 1.05), step(30, 4, 4, 1.02, .98), step(0, 0, 0, 1, 1)
    ], { duration: 940, iterations: Infinity });
    // change faces on the beat
    let face = 0;
    const faces = ['laugh', 'wink', 'giggle', 'dreamy'];
    const swap = setInterval(() => { if (done || !img.isConnected) return clearInterval(swap); img.src = `tfp-akira-${faces[++face % 4]}.webp`; }, 940);
    await pause(11000);
  }
  song.pause();
  cut.remove();
  document.querySelector('.fx.jackpot')?.remove();
  if (resumeOst) music();
  playing = false;
};
const olderMeme = meme;
meme = id => (id === '777' && SET.memes ? jackpot() : olderMeme(id));

// test shortcut: type 777 on your keyboard (Allow memes must be on)
let typed = '';
addEventListener('keydown', e => {
  if (e.target.matches('#chat-text')) return;
  typed = (typed + e.key).slice(-3);
  if (typed === '777') { typed = ''; meme('777'); }
});


// confetti, coins, sparkles and flying 7s
function party(box) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (!g || calm()) return;
  c.width = innerWidth; c.height = innerHeight;
  c.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none';
  box.append(c);
  const r = Math.random, colors = ['#ffd54a', '#39ff88', '#ff4f9a', '#a855f7', '#fff'], bits = [];
  const add = (x, y, vx, vy) => bits.push({ x, y, vx, vy, a: r() * 6, spin: r() * .3 - .15, size: 7 + r() * 12, color: pick(colors), kind: pick(['paper', 'paper', 'coin', 'star', '7']) });
  const burst = (x, y) => { for (let i = 0; i < 70; i++) { const d = r() * 6.3, v = 3 + r() * 11; add(x, y, Math.cos(d) * v, Math.sin(d) * v - 5); } };
  let tick = 0, last = 0;
  (function draw(now) {
    if (!c.isConnected) return;
    requestAnimationFrame(draw);
    if (now - last < 15) return; // same speed on fast screens
    last = now;
    if (tick % 55 === 0) burst(c.width * (.15 + r() * .7), c.height * (.2 + r() * .4));
    if (tick++ % 2 === 0) add(r() * c.width, -20, r() * 2 - 1, 2 + r() * 3); // rain
    g.clearRect(0, 0, c.width, c.height);
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i], s = p.size;
      p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy = p.vy * .97 + .25; p.a += p.spin;
      if (p.y > c.height + 30) { bits.splice(i, 1); continue; }
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.color;
      if (p.kind === 'paper') g.fillRect(-s / 2, -s / 4, s * Math.abs(Math.cos(p.a * 3)), s / 2);
      else if (p.kind === 'coin') { g.fillStyle = '#ffd54a'; g.beginPath(); g.ellipse(0, 0, s / 2 * Math.abs(Math.cos(p.a * 2)) + 1, s / 2, 0, 0, 7); g.fill(); }
      else if (p.kind === 'star') { g.beginPath(); for (let k = 0; k < 8; k++) g.lineTo(Math.cos(k * .785) * (k % 2 ? s / 5 : s), Math.sin(k * .785) * (k % 2 ? s / 5 : s)); g.fill(); }
      else { g.font = `bold ${s * 2}px "Rubik Glitch"`; g.fillText('7', 0, 0); }
      g.restore();
    }
  })(0);
}

// summon it by lining up three 7s side by side in your hand (drag them together)
delete MEMES['777']; // playing 7s one after another no longer counts
const renderBefore = render;
render = () => {
  renderBefore();
  if (!SET.memes || busy || playing || document.body.classList.contains('lobby')) return;
  const i = you.findIndex((c, k) => [c, you[k + 1], you[k + 2]].every(x => x?.v === '7') && !(c.hit && you[k + 1].hit && you[k + 2].hit));
  if (i < 0) return;
  you.slice(i, i + 3).forEach(c => { c.hit = true; }); // each trio pays out once
  jackpot();
};

// ---------- 911: you dialed it WITH CARDS, and nobody knows how ----------
async function emergency() {
  if (playing) return;
  playing = true;
  document.querySelectorAll('dialog#settings[open], dialog#saves[open]').forEach(d => d.close());
  const fil = SET.lang === 'fil';
  const resumeOst = !ost.paused;
  ost.pause();
  const cut = Object.assign(document.createElement('div'), { id: 'cut', className: 'vn', innerHTML:
    '<div class="vn-bg"></div><div class="vn-lights"></div><div class="vn-caller" hidden><i>📞</i><b>911 Dispatcher</b><span></span></div>' +
    '<img src="tfp-akira-dots.webp" alt="Akira looking very confused">' +
    '<nav>' + ['Auto', 'Skip', 'Log', 'Settings'].map(n => `<button type="button" aria-label="${n}"></button>`).join('') + '</nav><div class="vn-panel" hidden></div>' +
    '<div class="vn-box"><b class="vn-name"></b><div class="vn-text" aria-live="polite"></div></div><div class="vn-choices"></div>' });
  document.body.append(cut);
  const img = cut.querySelector('img'), text = cut.querySelector('.vn-text'), name = cut.querySelector('.vn-name');
  const caller = cut.querySelector('.vn-caller'), choices = cut.querySelector('.vn-choices');
  const [autoButton, skipButton, logButton, setButton] = cut.querySelectorAll('nav button');
  const panelBox = cut.querySelector('.vn-panel'), history = [];
  let speed = 24;
  autoButton.setAttribute('aria-pressed', 'true');
  // Log and Settings share one window; the story waits while it is open
  const openPanel = (title, fill) => {
    const same = !panelBox.hidden && panelBox.dataset.title === title;
    panelBox.hidden = same;
    if (same) return;
    panelBox.dataset.title = title;
    const head = document.createElement('h3'), close = document.createElement('button');
    head.textContent = title; close.textContent = 'Close'; close.type = 'button';
    close.onclick = () => { panelBox.hidden = true; };
    panelBox.replaceChildren(head, ...fill(), close);
  };
  panelBox.onclick = e => e.stopPropagation();
  logButton.onclick = e => { e.stopPropagation(); openPanel('Log', () => history.map(([who, words]) => {
    const p = document.createElement('p'), b = document.createElement('b');
    b.textContent = who + ': '; p.append(b, words);
    return p;
  })); };
  setButton.onclick = e => { e.stopPropagation(); openPanel('Text speed', () => [['Slow', 45], ['Normal', 24], ['Fast', 8]].map(([label, ms]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.setAttribute('aria-pressed', ms === speed);
    b.onclick = () => { speed = ms; panelBox.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    return b;
  })); };
  let next = () => {}, auto = true, skipping = false, waiting = null;
  cut.onclick = () => { if (panelBox.hidden) next(); };
  autoButton.onclick = e => { e.stopPropagation(); auto = !auto; autoButton.setAttribute('aria-pressed', auto); if (auto) waiting?.(); };
  // skip jumps ahead to your choice, or to the end
  skipButton.onclick = e => { e.stopPropagation(); skipping = true; panelBox.hidden = true; next(); next(); };
  // the three cards you "dialed", slapped on the screen
  const cards = document.createElement('div');
  cards.style.cssText = 'position:absolute;top:11%;left:0;right:0;display:flex;justify-content:center;gap:10px;z-index:2';
  for (const [i, n] of ['9', '1', '1'].entries()) {
    const c = document.createElement('b');
    c.textContent = n;
    c.style.cssText = `width:56px;height:80px;display:grid;place-items:center;font-size:2.4rem;color:#111;background:#fff;border:4px solid #e11d48;border-radius:10px;rotate:${(i - 1) * 9}deg`;
    cards.append(c);
    if (!calm()) c.animate([{ translate: '0 -40vh', scale: 2 }, { translate: '0 0', scale: 1 }], { duration: 300, delay: i * 180, fill: 'backwards' });
  }
  cut.append(cards);
  // question marks popping out of Akira's head
  const huh = amount => {
    for (let i = 0; i < amount && !calm(); i++) {
      const q = document.createElement('b');
      q.textContent = Math.random() < .7 ? '?' : '?!';
      q.style.cssText = `position:absolute;left:${30 + Math.random() * 40}%;top:${22 + Math.random() * 22}%;z-index:2;font-size:${2 + Math.random() * 2}rem;color:#ffe96b;text-shadow:0 0 8px #000;pointer-events:none`;
      cut.append(q);
      q.animate([{ scale: 0, opacity: 1 }, { scale: 1.2, opacity: 1, offset: .25 }, { translate: '0 -70px', opacity: 0 }],
        { duration: 1400, delay: i * 90, fill: 'both' }).finished.then(() => q.remove());
    }
  };
  // words type out; tap once to finish them, again to move on
  const line = (who, en, tl, face, marks = 0, ms = 0) => new Promise(done => {
    if (skipping) return done();
    if (face) img.src = `tfp-akira-${face}.webp`;
    const words = [...(fil ? tl : en)];
    name.textContent = who ? 'Akira' : '911';
    history.push([name.textContent, words.join('')]);
    cut.classList.toggle('calling', !who); // she dims while the phone talks
    caller.hidden = !!who;
    const typed = document.createElement('span'), rest = document.createElement('span');
    rest.style.visibility = 'hidden'; // holds the space, so lines do not jump while typing
    text.replaceChildren(typed, rest);
    huh(marks);
    if (who && !calm()) img.animate(marks > 4
      ? [{ scale: 1 }, { scale: 1.18, offset: .2 }, { scale: 1.1 }]
      : [{ translate: '-50% 0' }, { translate: '-50% 12px' }, { translate: '-50% 0' }], { duration: 320 });
    if (marks > 4 && !calm()) cut.animate([0, -16, 14, -9, 5, 0].map(x => ({ translate: x + 'px 0' })), 400);
    let n = 0, timer;
    const go = () => { clearTimeout(timer); waiting = null; done(); };
    const finish = () => {
      clearInterval(typing);
      typed.textContent = words.join(''); rest.textContent = '';
      next = go;
      const advance = () => { if (!panelBox.hidden) timer = setTimeout(advance, 500); else if (auto) go(); };
      waiting = () => { clearTimeout(timer); timer = setTimeout(advance, ms || 1400 + words.length * 30); };
      if (auto) waiting();
    };
    const typing = setInterval(() => {
      typed.textContent = words.slice(0, ++n).join(''); rest.textContent = words.slice(n).join('');
      if (n % 3 === 0) beep(who ? 520 : 210, .03, who ? 'triangle' : 'square');
      if (n >= words.length) finish();
    }, calm() ? 0 : speed);
    next = finish;
  });
  const lines = async list => { for (const l of list) await line(...l); };

  await lines([
    [0, "911, what's your... hold on. Is this call coming from a PLAYING CARD?", '911, ano ang... teka. Galing ba sa BARAHA ang tawag na ito?', 'dots'],
    [1, '...Did you just call 911. With CARDS.', '...Tumawag ka ba sa 911. Gamit ang BARAHA.', 'stare', 6],
    [0, 'Sir, I am seeing a nine, a one, and a one. That is not a phone.', 'Sir, nine, one, at one ang nakikita ko. Hindi iyan telepono.', 'dots'],
    [1, 'It is not even plugged into anything. I CHECKED.', 'Wala man lang nakasaksak. TINIGNAN KO.', 'stare', 3]
  ]);

  // your turn to explain yourself
  const choice = await new Promise(done => {
    next = () => {};
    skipping = false;
    caller.hidden = true; cut.classList.remove('calling'); cut.classList.add('choosing');
    name.textContent = fil ? 'Ikaw' : 'You';
    text.textContent = fil ? 'Ipaliwanag mo ang sarili mo...' : 'Explain yourself...';
    (fil ? ['Binaba ko lang ang mga baraha', 'Puro +4 ang binibigay niya', 'UNO emergency ito']
      : ['I just put the cards down', 'She keeps giving me +4s', 'It is an UNO emergency'])
      .forEach((label, k) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
        b.onclick = e => { e.stopPropagation(); choices.replaceChildren(); cut.classList.remove('choosing'); done(k); };
        choices.append(b);
        if (!calm()) b.animate([{ translate: '-60vw 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 350, delay: k * 110, easing: 'ease-out', fill: 'backwards' });
      });
  });
  await lines([
    [
      [0, 'You "put the cards down". And then I was on the line. Ma\'am, I was EATING.', '"Binaba mo lang." Tapos nasa linya na ako. KUMAKAIN ako.', 'dots'],
      [1, 'Put down a seven. Let us see if a pizza shows up.', 'Magbaba ka ng seven. Tingnan natin kung may darating na pizza.', 'smirk', 2]
    ], [
      [0, 'Plus four what? Intruders? Injuries? PLUS FOUR WHAT, SIR?', 'Plus four na ano? Magnanakaw? Sugat? PLUS FOUR NA ANO, SIR?', 'dots', 2],
      [1, 'They are love letters. He is reporting my love letters.', 'Love letter iyon. Nire-report niya ang love letter ko.', 'angry', 3]
    ], [
      [0, 'We have police, fire and ambulance. We do not have an UNO.', 'May pulis, bumbero at ambulansya kami. Wala kaming UNO.', 'dots'],
      [1, 'Tell him to send the UNO police. I want to see this.', 'Sabihin mong ipadala ang UNO police. Gusto ko itong makita.', 'giggle', 2]
    ]
  ][choice]);
  await lines([
    [0, 'Who is that laughing? Is she a card too?', 'Sino iyon? Baraha rin ba siya?', 'dots'],
    [1, 'I am a GODDESS.', 'DIYOSA ako.', 'angry', 4],
    [0, 'Okay. I am writing down "talking queen of hearts".', 'Sige. Isusulat ko: "nagsasalitang queen of hearts".', 'dots'],
    [1, 'How. HOW is he still on the line. You have no phone. You have no signal. You have a NINE.', 'Paano. PAANO pa siya nasa linya. Wala kang telepono. Wala kang signal. NINE ang hawak mo.', 'stare', 9, 5000],
    [0, "I'm hanging up and taking a very long nap.", 'Ibababa ko na ito at matutulog nang matagal.', 'dots'],
    [0, '*click*', '*klik*', null, 0, 1300],
    [1, '...', '...', 'stare', 0, 1800],
    [1, 'Teach me.', 'Turuan mo ako.', 'shy', 3, 3000]
  ]);

  cut.remove();
  if (resumeOst) music();
  playing = false;
}
delete MEMES['911'];
const memeBefore911 = meme;
meme = id => (id === '911' && SET.memes ? emergency() : memeBefore911(id));
// line up 9, 1, 1 in your hand
const renderBefore911 = render;
render = () => {
  renderBefore911();
  if (!SET.memes || busy || playing || document.body.classList.contains('lobby')) return;
  const trio = you.map((c, k) => you.slice(k, k + 3)).find(t => t.map(c => c.v).join() === '9,1,1' && !t.every(c => c.called));
  if (!trio) return;
  trio.forEach(c => { c.called = true; });
  emergency();
};
let dialed = '';
addEventListener('keydown', e => {
  if (e.target.matches('#chat-text')) return;
  dialed = (dialed + e.key).slice(-3);
  if (dialed === '911') { dialed = ''; meme('911'); }
});
