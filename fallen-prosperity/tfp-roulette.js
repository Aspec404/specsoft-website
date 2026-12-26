// Roulette: while the draw pool is dry, every draw or penalty is one blind pick of 3. Loads after tfp.js.
const wheel = Object.assign(document.createElement('dialog'), { id: 'roulette' });
wheel.addEventListener('cancel', e => e.preventDefault()); // no backing out
document.body.append(wheel);

// biggest Inferno hit shrinks with the hand limit: 35 cards -> 15, 13 cards -> 5
const infernoCap = () => Math.max(5, Math.min(15, Math.floor(tier()[0] * .45)));
// 1 Inferno usually, sometimes 2, rarely all 3. The weakest Inferno is +2 (Ember)
const rollRoulette = () => {
  const r = Math.random(), hots = r < .1 ? 3 : r < .4 ? 2 : 1;
  return [0, 1, 2].map(k => k < hots
    ? { hot: true, n: Math.random() < .25 ? 2 : 2 + (Math.random() * (infernoCap() - 1) | 0) }
    : { hot: false, n: Math.random() < .35 ? 0 : 1 }
  ).sort(() => Math.random() - .5);
};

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
const faceHTML = ({ hot, n }) => {
  const low = hot && n === 2;
  return `<span class="face ${hot ? 'inferno' : 'divine'}${low ? ' ember' : ''}">${hot ? FLAME : ANGEL}<strong>+${n}</strong><small>${low ? 'Ember' : hot ? 'Inferno' : 'Divine'}</small><b>+${n}</b><b>+${n}</b>${'<i></i>'.repeat(6)}</span><span class="void"></span>`;
};

async function roulette(hand, next) {
  const mine = hand === you, cards = rollRoulette();
  const owed = stack; // stacked +cards still count, on top of the pick
  const title = document.createElement('h2'), row = document.createElement('div'), note = document.createElement('p');
  title.textContent = (mine ? 'Roulette: your turn' : 'Roulette: Akira\'s turn') + (owed ? ` (+${owed} stacked)` : '');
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

  // cup game: two cards trade places at a time, so sharp eyes can follow
  if (calm()) { // no motion means nothing to follow, so just reshuffle
    cards.sort(() => Math.random() - .5);
    cards.forEach((c, k) => buttons[k].innerHTML = faceHTML(c));
  } else {
    // a tornado shuffle: each card follows one long curved path, sampled ~60 times a second
    const left = buttons.map(b => b.offsetLeft);
    const R = (left[2] - left[0]) * .46, H = buttons[0].offsetHeight * .42; // how big the flight is
    const end = [0, 1, 2].sort(() => Math.random() - .5); // which slot each card lands in
    const dir = Math.random() < .5 ? 1 : -1, T = 5.4, N = 320;
    const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    const mix = (p, q, m) => p.map((v, i) => v + (q[i] - v) * m);
    // where card k is at second t: [x from centre, y, depth -1..1]
    const path = (k, t) => {
      const off = k * Math.PI * 2 / 3;
      const ring = a => [R * Math.cos(a + off), H * Math.sin(a + off), Math.sin(a + off)];
      const eight = a => [R * 1.1 * Math.sin(a + off), H * .9 * Math.sin(2 * (a + off)), Math.cos(a + off)];
      let p = ring(dir * (2.2 * t + 1.1 * t * t));                 // whirl, speeding up
      p = mix(p, eight(dir * 5.6 * t), ease((t - 1.7) / .5));       // weave in a figure eight
      p = mix(p, ring(-dir * 8.2 * t), ease((t - 3.3) / .5));       // snap into a reverse whirl
      p = mix([left[k] - left[1], 0, 0], p, ease(t / .5));          // take off from the row
      return mix(p, [left[end[k]] - left[1], 0, 0], ease((t - 4.5) / .9)); // land
    };
    const moves = buttons.map((btn, k) => {
      const frames = [];
      let before = path(k, 0);
      for (let i = 0; i <= N; i++) {
        const t = T * i / N, [x, y, z] = path(k, t);
        const bank = Math.max(-28, Math.min(28, (x - before[0]) * 1.6)); // lean into the turn
        const flip = 360 * (ease((t - 1.5 - k * .12) / .6) + ease((t - 3.1 - k * .12) / .6));
        frames.push({ transform: `translate3d(${left[1] - left[k] + x}px,${y}px,0) perspective(700px) rotateY(${flip}deg) rotate(${bank}deg) scale(${1 + z * .15})`, zIndex: Math.round(z * 10) + 20 });
        before = [x, y, z];
      }
      return btn.animate(frames, { duration: T * 1000, fill: 'forwards' });
    });
    const ticks = Array.from({ length: 24 }, (_, r) => setTimeout(() => beep(220 + r * 22, .04, 'triangle'), 4600 * Math.pow(r / 24, .75)));
    row.classList.add('shuffling');
    await moves[0].finished;
    ticks.forEach(clearTimeout);
    buttons.forEach((b, k) => { b.style.transform = `translate3d(${left[end[k]] - left[k]}px,0,0)`; moves[k].cancel(); });
    row.classList.remove('shuffling');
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
  if (owed) take(hand); // hands over the stack and clears it
  hand.push(...Array.from({ length: n }, hot ? () => ({ v: 'OBS', c: null }) : mine ? draw : luckyDraw));
  if (mine && typeof autosave === 'function') autosave(snapshot(next));

  buttons[choice].classList.add('chosen');
  uncover(choice);
  beep(hot ? 110 : 880, .5, hot ? 'sawtooth' : 'sine');
  const parts = [owed && `${owed} stacked`, n && `${n}${hot ? ' Obsidian' : ''}`].filter(Boolean).join(' + ');
  note.textContent = parts ? `${mine ? 'You take' : 'Akira takes'} ${parts}.` : 'Lucky blank. No cards.';
  await wait(1100);
  buttons.forEach((_, k) => k !== choice && uncover(k));
  await wait(1100);
  wheel.close();
  if (mine && hot) window.panicHands?.();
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
  if (!pool && stack) $('draw').textContent = `Spin +${stack}\n${pool} / ${poolMax()}`;
  zone.setAttribute('aria-label', pool ? 'Roulette, locked until the draw pile is empty' : 'Spin the roulette');
};
