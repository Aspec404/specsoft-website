const $ = id => document.getElementById(id);
const TIERS = [[45,15,20],[18,13,8],[16,11,7],[15,10,7],[13,8,6]]; // [hand limit, +??? cap, draw pool]
const SUITS = [['Violet','☾'],['Bone','✦'],['Ash','▲'],['Rose','♥']];
const MOODS = {
  X: ['smirk', 'stare', 'grin'], HI: ['reach', 'offering_hand'], HEART: ['dreamy', 'giggle', 'yandere', 'obsessed'], CHECK: ['smirk', 'wink', 'grin'],
  Q: ['confused', 'bored', 'dots'], EX: ['shock', 'confused'], OW: ['angry', 'flustered'],
  PEEK: ['hide', 'shy', 'flustered'], SCARED: ['scared', 'shock'], GLEE: ['laugh', 'joyful', 'wink_laugh'], VOID: ['void', 'menace', 'dark_stare'], SLEEP: ['sleep']
};
// exact face for a written line; any other line (AI replies too) uses its mood group above
const FACES = {
  smirk: ["I shuffled with love. Mostly.", "Sit. Let me look at you.", "Your turn, sweetie.", "I practiced that flick all night.", "I call that one Gerald.", "Kitty overcharges you. I checked.", "Skill issue, sweetheart.", "I am hotel-maxxing today.", "Cards first. Feelings later."],
  grin: ["My card is prettier than yours.", "Neat, is it not?", "Behold. A rectangle.", "Special delivery! +{n}.", "No refunds. +{n}.", "Get mogged, sweetie.", "That was plus one thousand aura for me.", "Aura farming. Do not interrupt.", "Anyway! Cards?", "I was saving those."],
  wink: ["No peeking, sweetie.", "A new round. A new chance to keep you.", "You had ONE job.", "Too slow! +2 for you."],
  reach: ["I've been waiting for you, sweetheart.", "Oh? You came for me, sweetie.", "Come here. Losers get headpats.", "Back already, sweetie?"],
  giggle: ["A little present. +{n}.", "More cards, more time with me. +{n}.", "I saved your seat. Forever, actually.", "You make this hotel less quiet."],
  dreamy: ["Stay a little longer, sweetheart.", "Are you eating well, sweetie?", "Take your time. I have forever.", "Oh? Stay a while."],
  obsessed: ["Now I only need one person.", "Say violet. Say it.", "I can almost taste you, sweetheart.", "So close. So very close.", "I want your soul nice and healthy."],
  yandere: ["Keep drawing. Stay a while.", "Take it for me, sweetie. +{n}.", "Do not stop visiting.", "Spend it all. Then stay here broke."],
  laugh: ["+{n}! Hold them close.", "All of those for you, sweetie.", "They suit you.", "Look, you are building a house.", "So many cards. So few braincells.", "Buy one, cry for all of them.", "Huss. Huss. HUSS."],
  wink_laugh: ["Surprise! It is homework. +{n}.", "UNO! Scared?", "I win. Act surprised.", "All at once, just for you."],
  teasing: ["Fishing again, sweetie?", "The deck does not love you like I do.", "Did that scare you?", "Say goodbye to your lead, sweetie.", "Cry. I will collect the tears.", "One card. Start begging.", "Hoarder behavior.", "Nothing to play? Poor thing.", "Do not look so pleased."],
  stare: ["What are you hiding from me?", "Snacks do not count, sweetie.", "Is that how you treat a lady?", "Fresh cards, same fate.", "New cards, same you."],
  confused: ["Where did all of those come from?", "What did you eat today?", "What is your favorite color?", "Running to a new color?", "Running from your choices?", "That color? In this economy?", "You really want to play with ME?"],
  shock: ["One? Already?!", "Wait, wait. Not so fast.", "Those were MINE.", "You kept these? Really?", "Put that card down. Slowly.", "My cortisol just spiked."],
  sigh: ["The deck is being shy.", "Hm. The deck is being shy.", "This deck is bullying me.", "The deck and I are not speaking.", "I let you have that one, sweetie.", "...Fairs."],
  bored: ["Five more minutes...", "I have counted every ceiling tile.", "I aged a hundred years waiting."],
  sleep: ["Wake me when you decide, sweetie.", "Did you fall asleep in MY hotel?"],
  dots: ["Do not ask which one is me.", "Do not ignore me.", "Your fingers are shaking."],
  smug_tired: ["One more will not hurt.", "Change it all you like. I adapt.", "I meant to do that.", "I will adapt. The wheel is turning."],
  cry: ["Ow. You meanie.", "My beautiful small hand. Ruined.", "Do that again and I will cry."],
  sobbing: ["I did not want to win anyway!", "My hands are too small for this!"],
  angry: ["Rude, sweetheart.", "You did that on purpose!", "I will remember this, sweetie.", "You skipped me?", "Again. I was not looking.", "Oh, you have claws.", "Writing that in my diary.", "I am telling the turtle."],
  flustered: ["Wait, I forgot to say it! ...+2.", "That was your fault. You distracted me.", "I was distracted by your face.", "You saw nothing. Nothing!"],
  hide: ["Are you peeking at me?", "Those are private!", "Nosy little thing."],
  scared: ["Careful, sweetie. That is MY soul.", "Stop hurting what is mine!"],
  void: ["Now I never have to let you go."],
  menace: ["Shh. It only hurts for a moment.", "I told you to stop, sweetie."],
  dark_stare: ["Nobody really leaves this place.", "Welcome home. For real this time."],
};
const FACE_OF = Object.fromEntries(Object.entries(FACES).flatMap(([face, says]) => says.map(t => [t, face])));
let idle;
[...new Set([...Object.values(MOODS).flat(), ...Object.keys(FACES)])].forEach(m => { new Image().src = `tfp-akira-${m}.webp?v=2`; }); // preload
const DECEPTION = { pick: ['⛏', 'Ice Pick', 40], eye: ['👁', 'The Eye', 25], mind: ['✦', 'The Mind', 30] };
let played = [], coins = 50, inv = { pick: 1, eye: 1, mind: 1 }, started = false, seeing = false, mind = 0;
// Ice Pick lives carry across rounds and reloads. Only dying refills them
let picks = 0;
try { picks = Math.min(2, Number(localStorage.getItem('tfp-picks')) || 0); } catch {}
const setPicks = n => { picks = n; try { localStorage.setItem('tfp-picks', n); } catch {} };
const pick = a => a[Math.random() * a.length | 0];
const wait = ms => new Promise(r => setTimeout(r, ms));

let wins = 0; // wins so far on this level
let cross = 0; // Revival Crosses: each one saves your progress once
const need = () => level <= 7 ? 1 : level <= 14 ? 2 : 3;
// 0 = sleepy (level 1), 1 = full hard mode (level 8 and up)
const skill = () => level >= 8 ? 1 : (level - 1) / 8;
let mood = Math.random(); // rolled once per move, so The Mind stays truthful
const smart = () => mood < skill();
let level = 1, losses = 0, you, akira, topCard, color, stack, busy, sayId = 0;
const tier = () => TIERS[Math.floor((level - 1) / 4)];
// 20-card draw pool; once it is dry, 7 placed cards refill it
const poolMax = () => tier()[2], RESTOCK = 7;
let pool = poolMax(), placed = 0;
const usePool = n => { pool = Math.max(0, pool - n); };

function draw() {
  if (Math.random() < .18) return { v: pick(['+4', '+?', 'REFRESH', 'SWAP', 'COLOR', 'COLOR']), c: null };
  return { v: pick(['0','1','2','3','4','5','6','7','8','9','+2','⇄','⊘']), c: Math.random() * 4 | 0 };
}
const deal = n => Array.from({ length: n }, draw);
const attack = c => ['+2','+4','+?'].includes(c.v);
// Obsidian: dead weight until the draw pile restocks
const brick = c => c.v === 'OBS';
const playable = c => brick(c) ? false : stack ? attack(c) || c.v === '⇄' || c.v === '⊘'
  : c.c === null || c.c === color || rank(c.v) === rank(topCard.v);

// a 6 is a 9 upside down, so they count as the same number
const rank = v => v === '9' ? '6' : v;
// same color + same number drop together. Two colors can join only if EACH has a pair
const mates = (hand, card) => card.c === null ? [card] : hand.filter(c => c.c === card.c && rank(c.v) === rank(card.v));
function combo(hand, card) {
  const own = mates(hand, card);
  if (own.length < 2 || !/^\d$/.test(card.v)) return own;
  return hand.filter(c => rank(c.v) === rank(card.v) && c.c !== null && mates(hand, c).length > 1);
}
// tapped card goes first, one of its color goes last so that color stays on the table
function order(set, first) {
  const rest = set.filter(c => c !== first), last = rest.find(c => c.c === first.c);
  return last ? [first, ...rest.filter(c => c !== last), last] : [first, ...rest];
}

async function playSet(hand, other, set, isYou) {
  let again;
  for (const card of set) again = await play(hand, other, hand.indexOf(card), isYou);
  return again;
}

// third person first, then she "hijacks" it
async function say(third, first, eye = 'X') {
  const id = ++sayId, box = $('say');
  const line = first || third; // +2, +9 and so on all count as +{n}
  const face = FACE_OF[line] || FACE_OF[line.replace(/\+\d+/, '+{n}')] || pick(MOODS[eye]);
  $('sprite').src = `tfp-akira-${face}.webp?v=2`;
  $('sprite').classList.toggle('mad', eye === 'VOID');
  box.className = ''; box.textContent = third;
  if (!first) return;
  await wait(800); if (id !== sayId) return;
  box.className = 'glitch';
  box.textContent = third.replace(/[A-Za-z]/g, () => pick([...'#@%&*!?']));
  await wait(320); if (id !== sayId) return;
  box.className = ''; box.textContent = first;
}

function shatterBricks() {
  const bricks = [...you, ...akira].filter(brick);
  if (!bricks.length) return;
  window.brickBurst?.();
  // same card objects, new faces, so both hands keep their size
  bricks.forEach(c => Object.assign(c, draw(), { fresh: true }));
  [990, 740, 520].forEach((f, k) => setTimeout(() => beep(f, .2, 'square'), k * 90));
  if (!calm()) document.body.animate([{ translate: '-8px 0' }, { translate: '8px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], 350);
}

function face(card) {
  const el = document.createElement('button');
  if (brick(card)) {
    el.className = 'card obsidian';
    el.setAttribute('aria-label', 'Obsidian card, cannot be played');
    tilt(el);
    return el;
  }
  el.className = 'card ' + (card.c === null ? 'wild' : 'c' + card.c);
  const label = card.v === '+?' ? '+???' : card.v;
  // 6 and 9 are underlined, and each one may land upside down
  const num = /^[69]$/.test(card.v)
    ? `<i class="six${(card.flip ??= Math.random() < .5) ? ' flip' : ''}">${card.v}</i>` : label;
  const corner = num + (card.c === null ? '' : ' ' + SUITS[card.c][1]);
  el.innerHTML = `<b>${corner}</b><span class="${label.length > 2 ? 'long' : ''}">${num}</span><b class="low">${corner}</b>`;
  el.setAttribute('aria-label', (card.c === null ? 'Wild' : SUITS[card.c][0]) + ' ' + label);
  tilt(el);
  return el;
}

function tilt(el) {
  el.onpointermove = e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 40 + 'deg');
    el.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 40 + 'deg');
  };
  el.onpointerleave = () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
}

// big card you can spin all the way around
function inspect(card) {
  const v = $('view'), spin = document.createElement('div'), front = face(card), back = document.createElement('div');
  spin.className = 'spin'; back.className = 'card back';
  front.onpointermove = front.onpointerleave = null;
  spin.append(front, back); v.replaceChildren(spin); v.hidden = false;
  let x = 0, y = 0, last = null, moved = false;
  v.onpointerdown = e => { last = e; moved = false; v.setPointerCapture(e.pointerId); };
  v.onpointermove = e => {
    if (!last) return;
    y += e.clientX - last.clientX; x -= e.clientY - last.clientY; last = e; moved = true;
    spin.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
  };
  v.onpointerup = () => { last = null; if (!moved) v.hidden = true; };
}

// every placed card lands a little crooked
const place = card => {
  card.r = Math.random() * 30 - 15; played.push(card);
  if (!pool && ++placed >= RESTOCK) { pool = poolMax(); placed = 0; shatterBricks(); }
};

// ---------- hard mode brain: she only counts your cards, she never peeks ----------
let lacks = null; // the color you last had to draw on
const worth = c => c.v === '+?' ? 5 : c.v === '+4' ? 4 : c.c === null ? 3 : c.v === '+2' || c.v === '⊘' || c.v === '⇄' ? 2 : 0;
const akiraCan = c => playable(c) && !(c.v === 'SWAP' && akira.length > 1 && akira.length - 1 <= you.length);
function score(card) {
  const set = order(combo(akira, card), card), n = set.length, last = set[n - 1];
  const left = akira.filter(c => !set.includes(c));
  if (!left.length) return 1e6; // that wins the round
  const [limit, cap] = tier();
  const hit = set.reduce((t, c) => t + ({ '+2': 2, '+4': 4, '+?': cap }[c.v] || 0), 0);
  const danger = you.length <= 3, full = akira.length >= limit - 4;
  let points = n * (full ? 14 : 8); // dump as many as she can
  if (hit) {
    if (you.length + stack + hit >= limit) points += 500; // pushes you over the hand limit
    else if (stack || danger) points += 60 + hit * 3;
    else points += hit;
  }
  // hold the strong cards until they matter
  if (!stack && !danger && !full) points -= set.reduce((t, c) => t + worth(c) * 4, 0);
  if (card.v === '⊘' || card.v === '⇄') points += left.some(c => c.c === last.c || c.c === null) ? 22 : 4;
  if (card.v === 'SWAP') points += (akira.length - 1 - you.length) * 12;
  if (card.c !== null) {
    points += left.filter(c => c.c === last.c).length * 5; // stay in a color she owns
    if (last.c === lacks) points += danger ? 30 : 12; // you could not follow it
  }
  return points;
}
function akiraChoice() {
  if (mood > 1 - .15 * (1 - skill())) return; // dozy: misses her move and draws
  const options = akira.filter(akiraCan);
  if (!smart()) return options.find(c => !worth(c)) || options[0]; // plain cards first, no plan
  return options.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1];
}
// when sleepy she forgets she can drop matching cards together
const akiraSet = card => smart() ? order(combo(akira, card), card) : [card];
function akiraColor(hand) {
  const value = k => hand.filter(c => c.c === k).reduce((t, c) => t + 2 + worth(c), 0) + (k === lacks ? 3 : 0);
  return [0, 1, 2, 3].sort((a, b) => value(b) - value(a))[0];
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// thrown card spins from the hand (or from Akira) onto the pile
function toss(card, source) {
  if (calm()) return;
  const a = source.getBoundingClientRect(), b = $('pile').getBoundingClientRect(), c = face(card);
  const ax = a.left + a.width / 2, ay = a.top + a.height * (source.id === 'sprite' ? .65 : .5);
  const x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay;
  c.style.cssText = `zoom:1;position:fixed;z-index:2;pointer-events:none;left:${ax - 39}px;top:${ay - 57}px`;
  if (source.id !== 'sprite') source.style.visibility = 'hidden';
  document.body.append(c);
  return c.animate([
    { translate: '0 0', scale: 1, rotate: '0deg' },
    { translate: `${x / 2}px ${y / 2 - 70}px`, scale: 1.3, rotate: '200deg', offset: .55 },
    { translate: `${x}px ${y}px`, scale: 1, rotate: `${360 + (Math.random() * 30 - 15)}deg` }
  ], { duration: 480, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).finished.then(() => c.remove());
}

// cards glide to their new spot; new ones slide in face down on the right, then flip
function slide(before) {
  if (calm()) return;
  const box = $('hand'), cards = [...box.children], now = Date.now();
  if (before.size && cards.some(e => !before.has(e.card))) box.scrollLeft = box.scrollWidth;
  let fresh = 0;
  cards.forEach(e => {
    e.card.born ??= now + fresh++ * 90;
    const age = now - e.card.born, old = before.get(e.card);
    if (age < 660) { // timed from birth, so a quick re-render can't cut the flip off
      e.classList.add('facedown');
      setTimeout(() => e.classList.remove('facedown'), Math.max(0, 480 - age));
      e.animate([{ translate: '60px -24px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
        { duration: 300, delay: -age, easing: 'ease-out', fill: 'backwards' });
      e.animate([{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }, { rotate: 'y 0deg' }], { duration: 360, delay: 300 - age });
      return;
    }
    const dx = old ? old.left - e.getBoundingClientRect().left : 0;
    if (Math.abs(dx) > 1) e.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 350, easing: 'ease-out' });
  });
}

// grab a card and move it: mouse drags right away, touch holds first so swiping still scrolls
function draggable(el, card) {
  el.onpointerdown = down => {
    if (busy || down.button) return;
    const box = $('hand'), touch = down.pointerType === 'touch';
    const grab = down.clientX - el.getBoundingClientRect().left;
    let held = false, moved = false;
    const lift = () => { held = true; el.classList.add('grab'); };
    const timer = touch && setTimeout(lift, 250);
    const block = e => { if (held) e.preventDefault(); };
    const move = e => {
      const far = Math.abs(e.clientX - down.clientX) > 8;
      if (!held) {
        if (!far) return;
        if (touch) return end(); // a swipe, let it scroll
        lift();
      }
      if (!el.isConnected) return end();
      moved ||= far;
      const view = box.getBoundingClientRect();
      if (e.clientX > view.right - 30) box.scrollLeft += 12;
      if (e.clientX < view.left + 30) box.scrollLeft -= 12;
      const mid = n => { const r = n.getBoundingClientRect(); return r.left + r.width / 2; };
      // move the neighbours around the held card
      let n;
      while ((n = el.previousElementSibling) && e.clientX < mid(n)) box.insertBefore(n, el.nextSibling);
      while ((n = el.nextElementSibling) && e.clientX > mid(n)) box.insertBefore(n, el);
      el.style.translate = '';
      el.style.translate = `${e.clientX - grab - el.getBoundingClientRect().left}px -8px`;
    };
    const end = e => {
      clearTimeout(timer);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      removeEventListener('touchmove', block);
      if (!held) return;
      el.classList.remove('grab');
      el.style.translate = '';
      el.dragged = true;
      setTimeout(() => { el.dragged = false; });
      if (moved && el.isConnected) { you = [...box.children].map(c => c.card); render(); }
      else if (touch && e?.type === 'pointerup') inspect(card); // held still = look closer
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('touchmove', block, { passive: false });
  };
  el.oncontextmenu = e => { e.preventDefault(); if (e.pointerType !== 'touch' && !el.classList.contains('grab')) inspect(card); };
}

function drawPile() {
  $('pile').replaceChildren(...played.slice(-8).map(card => {
    const el = face(card);
    el.style.setProperty('--spin', card.r + 'deg');
    if (card === topCard) el.onclick = () => inspect(card);
    else { el.tabIndex = -1; el.style.pointerEvents = 'none'; }
    return el;
  }));
  $('pile').dataset.n = pool ? `${played.length - 1} placed` : `Restock ${placed} / ${RESTOCK}`;
}

function render() {
  clearTimeout(idle); // she naps if you take too long
  if (!busy && !document.body.classList.contains('lobby')) idle = setTimeout(() => bark('idle'), 30000);
  const [limit] = tier();
  $('stats').textContent = `Level ${level} of 20${need() > 1 ? `   ★ ${wins}/${need()}` : ''}${cross ? `   ✝ ${cross}` : ''}   Coins ${coins}   Souls left: ${'♥'.repeat(3 - losses)}   Pick lives: ${3 - picks}`;
  $('count').textContent = `Your hand: ${you.length} / ${limit}`;
  $('foe').replaceChildren(...akira.map(c => seeing ? face(c) : document.createElement('i')));
  $('foe').title = `Akira holds ${akira.length} cards`;
  drawPile();
  $('info').textContent = `Akira: ${akira.length} cards. Color: ${SUITS[color][0]} ${SUITS[color][1]}` + (stack ? `. Incoming: +${stack}` : '') + (bonus ? `. Bonus turns: ${bonus}` : '');
  if (mind) { const next = akiraChoice(); $('info').textContent += `. Her mind: ${next ? (next.c === null ? '' : SUITS[next.c][0] + ' ') + next.v.replace('+?', '+???') + (akiraSet(next).length > 1 ? ' x' + akiraSet(next).length : '') : 'draw'}`; }
  const before = new Map([...$('hand').children].map(e => [e.card, e.getBoundingClientRect()]));
  $('hand').replaceChildren(...you.map((c, i) => {
    const el = face(c);
    el.card = c;
    if (c.fresh) { el.classList.add('shards'); delete c.fresh; }
    const ok = !busy && playable(c);
    el.setAttribute('aria-disabled', !ok);
    if (combo(you, c).length > 1) el.dataset.n = combo(you, c).length;
    el.onclick = () => ok && !el.dragged && turn(i);
    draggable(el, c);
    return el;
  }));
  slide(before);
  $('sort').disabled = $('shuffle').disabled = busy;
  $('draw').textContent = `${!pool ? 'Spin' : stack ? `Take +${stack}` : 'Draw'}\n${pool} / ${poolMax()}`;
  $('draw').classList.toggle('dry', !pool);
  $('draw').disabled = $('back').disabled = busy;
  $('tray').replaceChildren(...Object.entries(DECEPTION).map(([key, [icon, name]]) => {
    const b = document.createElement('button');
    b.className = 'orb'; b.textContent = icon; b.dataset.n = inv[key];
    b.title = name; b.setAttribute('aria-label', `${name}, ${inv[key]} left`);
    b.disabled = busy || !inv[key];
    b.onclick = () => deceive(key);
    return b;
  }));
}

// 20-level bar shown after a win; the fill grows into the level you just cleared
function progress(done) {
  const box = document.createElement('section');
  box.className = 'progress';
  box.setAttribute('aria-label', `${done} of 20 levels cleared`);
  box.innerHTML = `<p>${done} / 20 LEVELS</p><span class="track"><span class="rail"><i class="fill" style="width:${done * 5}%"></i>${
    [4, 8, 12, 16, 20].map(n => `<i class="gem${done >= n ? ' on' : ''}" style="left:${n * 5}%"></i>`).join('')}</span></span>`;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    box.querySelector('.fill').animate([{ width: `${(done - 1) * 5}%` }, { width: `${done * 5}%` }],
      { duration: 900, delay: 200, easing: 'ease-out', fill: 'backwards' });
  return box;
}

function ask(title, options, extra) {
  const d = $('ask');
  d.querySelector('h2').textContent = title;
  d.querySelector('.progress')?.remove();
  if (extra) d.querySelector('h2').after(extra);
  d.oncancel = e => e.preventDefault();
  return new Promise(resolve => {
    d.querySelector('div').replaceChildren(...options.map(([label, val]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => { d.close(); resolve(val); };
      return b;
    }));
    d.showModal();
  });
}

// plays a card; returns true if the same player goes again
async function play(hand, other, i, isYou) {
  const [card] = hand.splice(i, 1);
  await toss(card, (isYou && [...$('hand').children].find(e => e.card === card)) || $('sprite'));
  topCard = card;
  place(card);
  drawPile();
  if (card.c !== null) color = card.c;
  if (card.c === null) {
    color = !hand.length ? color : isYou
      ? await ask('Pick the next color', SUITS.map(([n, s], k) => [`${s} ${n}`, k]))
      : akiraColor(hand);
  }
  if (card.v === '+2') stack += 2;
  if (card.v === '+4') stack += 4;
  if (card.v === '+?') {
    const cap = tier()[1];
    stack += isYou
      ? await ask('How cruel are we?', Array.from({ length: cap - 3 }, (_, k) => [`+${k + 4}`, k + 4]))
      : smart() ? cap : 4 + (Math.random() * (cap - 3) / 2 | 0); // sleepy Akira goes gentle
  }
  if (card.v === 'SWAP' && hand.length) { // as your last card it just wins
    const mine = hand.splice(0);
    hand.push(...other.splice(0));
    other.push(...mine);
  }
  if (card.v === 'REFRESH') {
    const self = isYou
      ? await ask('Refresh whose hand?', [['Mine', true], ["Akira's", false]])
      : hand.length > 3 && hand.filter(worth).length < 2; // reroll a weak hand, else wreck yours
    const target = self ? hand : other;
    target.splice(0, target.length, ...target.map(c => brick(c) ? c : draw()));
  }
  // 1v1: skip and reverse give another go, unless they're bouncing a stack
  return !stack && (card.v === '⊘' || card.v === '⇄');
}

// card backs glide from the draw deck to whoever is drawing
function fly(isYou, n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = $('draw').getBoundingClientRect(), to = $(isYou ? 'hand' : 'sprite').getBoundingClientRect();
  const last = isYou && $('hand').lastElementChild?.getBoundingClientRect();
  const aim = last ? Math.min(last.right + 40, to.right - 40) : to.left + to.width / 2;
  const x = aim - (from.left + from.width / 2);
  const y = to.top + to.height * (isYou ? .5 : .65) - (from.top + from.height / 2);
  return Promise.all(Array.from({ length: Math.min(n, 8) }, (_, k) => {
    const c = document.createElement('div');
    c.className = 'card back';
    c.style.cssText = `zoom:1;position:fixed;z-index:2;pointer-events:none;left:${from.left + from.width / 2 - 39}px;top:${from.top + from.height / 2 - 57}px`;
    document.body.append(c);
    const move = c.animate([
      { translate: '0 0', scale: 1, rotate: '0deg' },
      { translate: `${x / 2}px ${y / 2 - 50}px`, scale: 1.15, rotate: isYou ? '8deg' : '-8deg', offset: .5 },
      { translate: `${x}px ${y}px`, scale: isYou ? 1 : .45, rotate: '0deg' }
    ], { duration: 550, delay: k * 110, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
    return move.finished.then(() => c.remove());
  }));
}

// from level 8 her draws are lucky: often the better of two cards
const luckyDraw = () => {
  const a = draw();
  if (level < 8 || Math.random() > .75) return a;
  const b = draw();
  return worth(b) > worth(a) ? b : a;
};
// you lost everything: a Revival Cross shatters to save you, or it is back to level 1
async function fall(title) {
  losses = 0; setPicks(0);
  if (cross > 0) {
    cross--;
    window.cloudWallet?.('use', 'cross');
    shatter();
    await wait(1600);
    await ask('Round saved: your Revival Cross shattered', [['Get back up', 1]]);
  } else {
    level = 1; wins = 0;
    await ask(title, [['Start over', 1]]);
  }
}
function shatter() {
  [330, 440, 660, 880].forEach((f, k) => setTimeout(() => beep(f, .35, 'sine'), k * 130));
  if (calm()) return;
  const el = Object.assign(document.createElement('div'), { textContent: '✝' });
  el.style.cssText = 'position:fixed;inset:0;z-index:6;display:grid;place-items:center;pointer-events:none;font-size:45vmin;color:#ffe27a;text-shadow:0 0 30px #ffd54a,0 0 90px #39ff88';
  document.body.append(el);
  el.animate([{ scale: .2, rotate: '-30deg', opacity: 0 }, { scale: 1.1, rotate: '0deg', opacity: 1, offset: .35 },
    { scale: 1, opacity: 1, offset: .7 }, { scale: 2.4, rotate: '20deg', opacity: 0 }], 1600).finished.then(() => el.remove());
}

function take(hand) {
  hand.push(...(hand === akira ? Array.from({ length: stack || 1 }, luckyDraw) : deal(stack || 1)));
  usePool(stack || 1);
  stack = 0;
}

async function over() {
  const [limit] = tier();
  let won;
  if (!you.length || akira.length >= limit) won = true;
  else if (!akira.length || you.length >= limit) won = false;
  else return false;
  render();
  if (won) {
    bark('youWin');
    const prize = pick(Object.keys(DECEPTION));
    coins += 30; inv[prize]++; window.cloudWallet?.('win', prize);
    await wait(1800);
    losses = 0; // every win refills your souls
    const done = level, up = ++wins >= need(), reward = `+30 coins and ${DECEPTION[prize][1]}`;
    if (up) { wins = 0; level = done === 20 ? 1 : done + 1; }
    if (up && done === 20) await ask('You survived all 20 levels', [['Play again', 1]], progress(20));
    else if (up) await ask(`Round won: ${reward}`, [['Next level', 1]], progress(done));
    else await ask(`Round won: ${reward}. Wins ${wins}/${need()}`, [['Next round', 1]]);
  } else if (++losses < 3) {
    bark('youLose');
    await ask('Round lost', [['Try again', 1]]);
  } else {
    bark('devour');
    await wait(1800);
    await fall('Your soul was devoured');
  }
  start();
  return true;
}

// one card left: you get 1s to shout, Akira sometimes forgets
let shouted = { you: false, akira: false };
function shoutButton() {
  return new Promise(resolve => {
    const b = $('uno');
    const done = ok => { clearTimeout(timer); b.hidden = true; resolve(ok); };
    const timer = setTimeout(() => done(false), 1000);
    b.onclick = () => done(true);
    b.hidden = false;
    b.focus();
  });
}
async function uno() {
  if (you.length !== 1) shouted.you = false;
  else if (!shouted.you) {
    shouted.you = true;
    if (await shoutButton()) bark('youLast');
    else { bark('unoMissed'); await fly(true, 2); you.push(...deal(2)); usePool(2); }
    render();
  }
  if (akira.length !== 1) shouted.akira = false;
  else if (!shouted.akira) {
    shouted.akira = true;
    await wait(1200);
    if (Math.random() < .35 - .32 * skill()) { bark('akiraForgot'); await fly(false, 2); akira.push(...deal(2)); usePool(2); }
    else bark('akiraLast');
    render();
  }
}

// throw 2+ special cards together and each one needs its own ⊘/⇄ to stop it
let bonus = 0; // extra turns still owed to whoever is playing
async function counter(card, n, isYou, again) {
  if (n < 2 || !['+2', '⊘', '⇄'].includes(card.v)) return again;
  const thrower = isYou ? you : akira, target = isYou ? akira : you;
  if (!thrower.length) return again; // that was their last card
  const guards = target.filter(c => c.v === '⊘' || c.v === '⇄');
  const bouncing = stack && card.v !== '+2'; // passing a stack back: all or nothing
  let k = Math.min(guards.length, n);
  if (bouncing && k < n) k = 0;
  render();
  if (k && isYou) await wait(700);
  else if (k) k = await ask(`Akira threw ${n}× ${card.v}. Block how many?`, [
    ...Array.from({ length: k }, (_, i) => [`Block ${i + 1}`, i + 1]).filter(([, v]) => !bouncing || v === n),
    ['Let it hit', 0]]);
  for (const g of guards.slice(0, k)) {
    target.splice(target.indexOf(g), 1);
    await toss(g, (!isYou && [...$('hand').children].find(e => e.card === g)) || $('sprite'));
    topCard = g; color = g.c; place(g); drawPile();
  }
  const who = isYou ? 'Akira' : 'You';
  if (k) say(`${who} blocked ${k} of ${n}.`);
  if (card.v === '+2' || bouncing) {
    if (k === n) return true; // whole stack flies back to the thrower
    stack -= card.v === '+2' ? 2 * k : 0;
    return false;
  }
  const landed = n - k;
  bonus = Math.max(0, landed - 1);
  return landed > 0;
}
// spends a saved turn, or drops them once the other side has to answer a stack
function spend(again) {
  if (again) return true;
  if (bonus && !stack) { bonus--; return true; }
  bonus = 0;
  return false;
}

async function akiraTurn() {
  let again = true;
  while (again) {
    await wait(2600);
    const card = akiraChoice();
    again = false;
    if (!card) {
      bark(stack ? 'akiraTakes' : 'akiraDraw');
      if (pool) await fly(false, stack || 1);
      if (pool) take(akira); else await roulette(akira);
    } else {
      const set = akiraSet(card), n = set.length;
      again = await playSet(akira, you, set, false);
      again = await counter(card, n, false, again);
      if (n > 1) bark('akiraMulti', n);
      else if (attack(card)) bark('akiraAttack', stack);
      else if (card.v === 'COLOR') bark('akiraColor', SUITS[color][0]);
      else bark('akiraPlay');
      
    }
    again = spend(again);
    mood = Math.random();
    if (await over()) return;
    render();
    await uno();
  }
  if (mind) mind--;
  busy = false;
  render();
}

async function deceive(key) {
  if (busy || !(inv[key] > 0)) return; // no card, no magic
  busy = true;
  if (key === 'pick' && picks === 2 && !await ask('A third Ice Pick will kill you', [['Stop', false], ['Do it', true]])) { busy = false; return render(); }
  inv[key]--;
  window.cloudWallet?.('use', key);
  if (key === 'pick') await window.pickStab?.();
  if (key === 'pick') setPicks(picks + 1);
  if (key === 'pick' && picks === 3) {
    bark('iceDeath');
    await wait(2000);
    await fall('The Ice Pick took you'); return start();
  }
  if (key === 'pick') { you = [...deal(5), ...you.filter(brick)]; stack = 0; bark('ice'); }
  if (key === 'eye') { seeing = true; setTimeout(() => { seeing = false; render(); }, 5000); bark('eye'); }
  if (key === 'mind') { mind = 3; bark('mind'); }
  busy = false;
  render();
}

async function openShop() {
  for (;;) {
    const key = await ask(`Kitty's shop. You have ${coins} coins`, [
      ...Object.entries(DECEPTION).map(([k, [icon, name, cost]]) => [`${icon} ${name} ${cost} (own ${inv[k]})`, k]),
      [`✝ Revival Cross 100 (own ${cross})`, 'cross'],
      ['Leave', null]]);
    if (!key) return;
    if (key === 'cross') { if (coins >= 100) { coins -= 100; cross++; window.cloudWallet?.('buy', key); } }
    else if (coins >= DECEPTION[key][2]) { coins -= DECEPTION[key][2]; inv[key]++; window.cloudWallet?.('buy', key); }
  }
}

async function turn(i) {
  if (busy) return;
  busy = true;
  const taken = i === null && stack, card = you[i];
  let set = card ? [card] : [];
  const all = card ? combo(you, card) : [];
  if (all.length > 1) {
    const own = order(mates(you, card), card);
    set = await ask(`You have ${all.length} cards that can drop together.`, [
      ...own.map((_, k) => [`Drop ${k + 1}`, own.slice(0, k + 1)]),
      ...(all.length > own.length ? [[`Drop all ${all.length} (mixed colors)`, order(all, card)]] : []),
      ['Cancel', null]]);
    if (!set) { busy = false; return render(); }
  }
  const n = set.length || 1;
  if (i === null && !stack) lacks = color; // she noticed
  let again = i === null ? (pool ? (await fly(true, stack || 1), take(you)) : await roulette(you, bonus ? 'you' : 'akira'), false) : await playSet(you, akira, set, true);
  if (card) again = await counter(card, n, true, again);
  again = spend(again);
  if (await over()) return;
  const moment = taken ? 'youTake' : !card ? 'youDraw' : n > 1 ? 'youMulti'
    : attack(card) ? 'youAttack' : { COLOR: 'youColor', SWAP: 'youSwap', REFRESH: 'youRefresh', '⊘': 'youSkip', '⇄': 'youSkip' }[card.v];
  if (moment) bark(moment);
  
  render();
  await uno();
  if (again) busy = false;
  render();
  if (!again) akiraTurn();
}

function start() {
  you = deal(7); akira = deal(7);
  do topCard = draw(); while (!/^\d$/.test(topCard.v));
  pool = poolMax(); placed = 0;
  played = []; place(topCard);
  color = topCard.c; stack = 0; busy = false; mind = 0;
  shouted = { you: false, akira: false };
  bonus = 0; lacks = null;
  $('uno').hidden = true;
  bark('start');
  render();
}

$('draw').onclick = () => turn(null);
$('shuffle').onclick = () => {
  if (busy) return;
  for (let i = you.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [you[i], you[j]] = [you[j], you[i]];
  }
  render();
};
// by color, then number; wilds go last
$('sort').onclick = () => {
  if (busy) return;
  you.sort((a, b) => (a.c ?? 4) - (b.c ?? 4) || a.v.localeCompare(b.v, undefined, { numeric: true }));
  render();
};
const ost = new Audio('tfp-ost.mp3?v=10');
ost.loop = true; ost.volume = .5;
const music = () => ost.play().catch(() => {}); // browsers only allow this after a tap
$('mute').onclick = () => {
  ost.muted = !ost.muted;
  $('mute').style.opacity = ost.muted ? .4 : 1;
  $('mute').setAttribute('aria-label', ost.muted ? 'Unmute music' : 'Mute music');
};

// counter scene: lobby = no cards yet, empty = no Akira yet
const scene = (lobby, empty) => {
  document.body.classList.toggle('lobby', lobby);
  document.body.classList.toggle('empty', empty);
};

// she strolls in from the left, only if she isn't already there
async function arrive() {
  if (!document.body.classList.contains('empty')) return;
  sayId++;
  $('sprite').src = 'tfp-akira-smirk.webp?v=2';
  $('sprite').classList.remove('mad');
  $('say').className = ''; $('say').textContent = '';
  document.body.classList.add('walking');
  scene(true, false);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await $('sprite').animate([0, 1, 2, 3, 4, 5, 6].map(k => ({
      transform: `translate(${(k / 6 - 1) * 100}vw, ${k % 2 ? -10 : 0}px)`
    })), { duration: 1500 }).finished;
  }
  document.body.classList.remove('walking');
}

async function lines(list) {
  for (const [third, first, eye] of list) {
    say(third, first, eye);
    await wait(2800);
  }
}

const INTRO = [
  ['Akira leans on the counter.', 'Oh? You came for me, sweetie.', 'HEART'],
  ['Akira tilts her head.', 'You really want to play with ME?', 'Q'],
  ['Akira smiles.', 'Win, and I behave. Lose... well.', 'CHECK']
];
function choices(show) {
  $('choices').hidden = !show;
  $('challenge').textContent = started ? 'Resume the match' : 'Challenge Akira';
}

$('enter').onclick = async () => {
  music();
  clearTimeout(idle);
  scene(true, true);
  choices(true);
  $('back').disabled = false;
  await $('hall').animate([{ opacity: 1 }, { opacity: 0 }], 600).finished;
  $('hall').hidden = true;
};
$('talk').onclick = async () => {
  choices(false); $('back').disabled = true;
  await arrive();
  await lines(pick(LINES.chat));
  choices(true); $('back').disabled = false;
};
$('challenge').onclick = async () => {
  choices(false); $('back').disabled = true;
  await arrive();
  if (!started) await lines(INTRO);
  scene(false, false);
  $('back').disabled = false;
  if (started) { say('Akira looks up.', 'Back already, sweetie?', 'HEART'); return render(); }
  started = true; start();
};
$('nevermind').onclick = () => $('back').onclick();
$('back').onclick = () => { clearTimeout(idle); choices(false); $('chat').hidden = true; ost.pause(); $('hall').hidden = false; };
$('shop').onclick = openShop;
$('door').onclick = e => { // locked for now: just rattle
  const b = e.currentTarget; b.classList.remove('rattle'); void b.offsetWidth; b.classList.add('rattle');
};
// start the view on the counter (matters on upright phones)
$('hall').scrollTo($('enter').offsetLeft - innerWidth / 2, ($('hall').scrollHeight - innerHeight) / 2);

// the room drifts after your mouse (skipped on touch and reduced motion)
let drift = null;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || calm()) return;
  const waiting = drift;
  drift = e;
  if (waiting) return; // one update per frame is enough
  requestAnimationFrame(() => {
    // in the lobby only the room restyles, not the whole page
    const el = $('hall').hidden ? document.documentElement : $('hall').firstElementChild;
    el.style.setProperty('--px', (drift.clientX / innerWidth - .5) * 32 + 'px');
    el.style.setProperty('--py', (drift.clientY / innerHeight - .5) * 12 + 'px');
    drift = null;
  });
});
