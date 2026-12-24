// Roulette: while the draw pool is dry, every draw or penalty is one blind pick of 3. Loads after tfp.js.
const wheel = Object.assign(document.createElement('dialog'), { id: 'roulette' });
wheel.addEventListener('cancel', e => e.preventDefault()); // no backing out
document.body.append(wheel);

// biggest Inferno hit shrinks with the hand limit: 35 cards -> 15, 13 cards -> 5
const infernoCap = () => Math.max(5, Math.min(15, Math.floor(tier()[0] * .45)));
const rollRoulette = () => [
  { hot: false, n: Math.random() < .35 ? 0 : 1 },
  { hot: false, n: Math.random() < .35 ? 0 : 1 },
  { hot: true, n: 5 + (Math.random() * (infernoCap() - 4) | 0) }
].sort(() => Math.random() - .5);

// little bits that fly off a rectangle: dust for the void, shards for Obsidian
function burst(rect, parent, color, count, size) {
  if (calm()) return;
  for (let k = 0; k < count; k++) {
    const p = document.createElement('i'), s = size * (.4 + Math.random());
    p.style.cssText = `position:fixed;z-index:9;pointer-events:none;left:${rect.left + Math.random() * rect.width}px;top:${rect.top + Math.random() * rect.height}px;width:${s}px;height:${s}px;background:${color}`;
    if (size > 6) p.style.clipPath = 'polygon(50% 0,100% 70%,15% 100%)';
    parent.append(p);
    p.animate([{ translate: '0 0', opacity: 1, rotate: '0deg' },
      { translate: `${(Math.random() - .5) * 140}px ${(Math.random() - .65) * 160}px`, opacity: 0, rotate: `${Math.random() * 360}deg` }],
      { duration: 600 + Math.random() * 600, easing: 'ease-out', fill: 'forwards' }).finished.then(() => p.remove());
  }
}

// runs while the bricks are still on screen, so the shatter survives any redraw
function brickBurst() {
  const mine = [...$('hand').children].filter(e => e.card && brick(e.card));
  const hers = [...$('foe').children].filter((e, i) => akira[i] && brick(akira[i]));
  [...mine, ...hers].forEach(e => {
    const r = e.getBoundingClientRect();
    burst(r, document.body, '#ff7a1a', 8, 14);
    burst(r, document.body, '#4a3b52', 14, 18);
  });
}

const sweep = list => list.forEach((f, k) => setTimeout(() => beep(f, .25, 'sawtooth'), k * 70));

const ANGEL = '<svg viewBox="0 0 60 50"><ellipse cx="30" cy="7" rx="11" ry="3.5" fill="none" stroke="#b8860b" stroke-width="2.5"/><path d="M27 22C19 10 8 11 2 16c8 0 6 5 3 7 7-1 8 3 5 7 6-3 9 0 8 4 5-5 9-5 11-3zM33 22c8-12 19-11 25-6-8 0-6 5-3 7-7-1-8 3-5 7-6-3-9 0-8 4-5-5-9-5-11-3z" fill="#fff" stroke="#b8860b"/><path d="M30 14l4 14-4 18-4-18z" fill="#ffd54a" stroke="#8a6100"/></svg>';
const FLAME = '<svg viewBox="0 0 60 50"><path d="M31 2c3 11 17 15 17 29a18 18 0 0 1-36 0c0-7 3-11 7-15 0 6 3 8 6 8-4-9 1-17 6-22z" fill="#ff5a1f" stroke="#ffb020" stroke-width="1.5"/><path d="M30 20c2 8 10 10 10 18a10 10 0 0 1-20 0c0-6 7-9 10-18z" fill="#ffd54a"/></svg>';
const faceHTML = ({ hot, n }) => `<span class="face ${hot ? 'inferno' : 'divine'}">${hot ? FLAME : ANGEL}<strong>+${n}</strong><small>${hot ? 'Inferno' : 'Divine'}</small>${'<i></i>'.repeat(6)}</span><span class="void">?</span>`;

async function roulette(hand, next) {
  const mine = hand === you, cards = rollRoulette();
  stack = 0;
  const title = document.createElement('h2'), row = document.createElement('div'), note = document.createElement('p');
  title.textContent = mine ? 'Roulette: your turn' : 'Roulette: Akira\'s turn';
  note.textContent = 'Look closely...';
  const buttons = cards.map(({ hot, n }) => {
    const b = Object.assign(document.createElement('button'), { className: 'fate', type: 'button', disabled: true });
    b.innerHTML = faceHTML({ hot, n });
    b.setAttribute('aria-label', 'Roulette card');
    row.append(b);
    return b;
  });
  wheel.replaceChildren(title, row, note);
  wheel.showModal();
  const cover = k => buttons[k].classList.add('hidden');
  const uncover = k => {
    burst(buttons[k].getBoundingClientRect(), wheel, '#b77bff', 24, 6);
    buttons[k].classList.remove('hidden');
  };

  await wait(1800);
  note.textContent = 'The void takes them...';
  sweep([520, 390, 260, 170, 90]);
  buttons.forEach((_, k) => cover(k));
  await wait(800);

  // gather into one deck, reshuffle while stacked, spin, then deal back out
  const to = buttons.map(b => `translateX(${buttons[1].offsetLeft - b.offsetLeft}px)`);
  const move = (frames, ms) => Promise.all(buttons.map((b, k) => b.animate(frames(k), { duration: ms, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }).finished));
  if (!calm()) await move(k => [{ transform: 'translateX(0)' }, { transform: to[k] }], 380);
  cards.sort(() => Math.random() - .5);
  cards.forEach((c, k) => buttons[k].innerHTML = faceHTML(c));
  if (!calm()) {
    sweep([180, 240, 320, 420]);
    await move(k => [0, 1, 2, 3, 4].map(q => ({ transform: `${to[k]} rotate(${q * 180}deg) scale(${q % 2 ? 1.18 : 1})` })), 900);
    await move(k => [{ transform: to[k] }, { transform: 'translateX(0)' }], 420);
  }

  // The Eye is still open: a short peek at where they landed
  if (mine && seeing) {
    note.textContent = 'The Eye sees...';
    buttons.forEach((_, k) => uncover(k));
    await wait(1200);
    buttons.forEach((_, k) => cover(k));
    await wait(500);
  }

  note.textContent = mine ? 'Choose.' : 'She is choosing...';
  let choice;
  if (mine) {
    buttons.forEach(b => b.disabled = false);
    choice = await new Promise(done => buttons.forEach((b, k) => b.onclick = () => done(k)));
    buttons.forEach(b => b.disabled = true);
  } else {
    await wait(900);
    choice = Math.random() * 3 | 0;
  }

  // cards land and save before the reveal, so a refresh can't undo an Inferno
  const { hot, n } = cards[choice];
  hand.push(...Array.from({ length: n }, hot ? () => ({ v: 'OBS', c: null }) : mine ? draw : luckyDraw));
  if (mine && typeof autosave === 'function') autosave(snapshot(next));

  buttons[choice].classList.add('chosen');
  uncover(choice);
  beep(hot ? 110 : 880, .5, hot ? 'sawtooth' : 'sine');
  note.textContent = n ? `${mine ? 'You take' : 'Akira takes'} ${n}${hot ? ' Obsidian' : ''}.` : 'Lucky blank. No cards.';
  await wait(1100);
  buttons.forEach((_, k) => k !== choice && uncover(k));
  await wait(1100);
  wheel.close();
}

// the roulette spot on the counter: asleep until the draw pile is dry
const zone = Object.assign(document.createElement('button'), { id: 'zone', type: 'button', innerHTML: '<i>1</i><i>2</i><i>3</i>', disabled: true });
document.querySelector('.table').append(zone);
zone.onclick = () => { if (!pool) turn(null); };
const renderNoZone = render;
render = () => {
  renderNoZone();
  zone.classList.toggle('live', !pool);
  zone.disabled = !!pool || busy;
  zone.setAttribute('aria-label', pool ? 'Roulette, locked until the draw pile is empty' : 'Spin the roulette');
};
