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

// a test button in settings, works on phones too
const test = Object.assign(document.createElement('label'), { innerHTML: '<span>Test 777 cutscene</span><select><option>...</option><option>Play</option></select>' });
test.querySelector('select').onchange = e => { e.target.selectedIndex = 0; jackpot(); };
panel.append(test);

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

// ---------- 911: Akira answers the emergency line ----------
async function emergency() {
  if (playing) return;
  playing = true;
  document.querySelectorAll('dialog#settings[open], dialog#saves[open]').forEach(d => d.close());
  const fil = SET.lang === 'fil', say911 = (en, tl) => (fil ? tl : en);
  const resumeOst = !ost.paused;
  ost.pause();
  const cut = Object.assign(document.createElement('div'), { id: 'cut',
    innerHTML: '<img src="tfp-akira-bored.webp" alt="Akira on the phone"><p></p><small>tap to continue</small>' });
  document.body.append(cut);
  const img = cut.querySelector('img'), box = cut.querySelector('p');
  let next = () => {};
  cut.onclick = () => next();
  // each line waits for a tap, or moves on by itself
  const line = (text, face, ms = 2600) => new Promise(done => {
    if (face) img.src = `tfp-akira-${face}.webp`;
    box.textContent = text;
    beep(face === 'shock' ? 700 : 260, .07, 'sine');
    const timer = setTimeout(done, ms);
    next = () => { clearTimeout(timer); done(); };
  });
  // slow red and blue police lights (slow on purpose, no strobing)
  if (!calm()) cut.animate([{ background: '#3a0710' }, { background: '#071040' }, { background: '#3a0710' }], { duration: 1800, iterations: Infinity });
  const siren = setInterval(() => beep(Date.now() % 1400 < 700 ? 760 : 560, .3, 'sine'), 700);

  await line('📞 RING... RING...', 'bored', 2000);
  clearInterval(siren);
  await line(say911("911. What's your emergency?", '911. Ano ang emergency mo?'), 'bored', 3200);

  // your turn to report
  const choice = await new Promise(done => {
    next = () => {};
    box.textContent = '';
    [say911('She keeps giving me +4s', 'Puro +4 ang binibigay niya'), say911('I forgot to shout UNO', 'Nakalimutan kong sumigaw ng UNO'), say911('A lady stole my soul', 'May nagnakaw ng kaluluwa ko')]
      .forEach((text, k) => {
        const b = Object.assign(document.createElement('button'), { textContent: text });
        b.style.cssText = 'display:block;width:100%;margin:6px 0';
        b.onclick = e => { e.stopPropagation(); done(k); };
        box.append(b);
      });
  });
  const replies = [
    [[say911('Plus four?', 'Plus four?'), 'dots'], [say911('Have you tried... being better at cards?', 'Nasubukan mo na bang... gumaling?'), 'smirk']],
    [[say911('...You forgot.', '...Nakalimutan mo.'), 'stare'], [say911('Sir, this line is for REAL emergencies. Like MY turn.', 'Sir, para ito sa TOTOONG emergency. Gaya ng tira KO.'), 'angry']],
    [[say911('Can you describe the suspect?', 'Pakilarawan ang suspek?'), 'dots'], [say911('Pretty? Halo? Excellent taste?', 'Maganda? May halo? Ang ganda ng taste?'), 'wink'], [say911('...Never heard of her.', '...Hindi ko kilala.'), 'shy']]
  ];
  for (const [text, face] of replies[choice]) await line(text, face);
  await line(say911('Stay where you are. Do NOT move.', 'Diyan ka lang. HUWAG kang gagalaw.'), 'menace');
  await line(say911("I'm already behind you.", 'Nasa likod mo na ako.'), 'yandere', 3000);
  if (!calm()) img.animate([{ scale: 1 }, { scale: 3.2 }], { duration: 350, fill: 'forwards', easing: 'ease-in' });
  beep(120, .5, 'sawtooth');
  await line(say911('*click*', '*klik*'), null, 1200);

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
