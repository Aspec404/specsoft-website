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

async function roulette(hand, next) {
  const mine = hand === you, cards = rollRoulette();
  stack = 0;
  const title = document.createElement('h2'), row = document.createElement('div'), note = document.createElement('p');
  title.textContent = mine ? 'Draw pile is empty. Pick one' : 'Akira has to pick';
  note.textContent = 'Shuffling...';
  const buttons = cards.map((_, k) => {
    const b = Object.assign(document.createElement('button'), { className: 'fate', textContent: `Card ${k + 1}`, disabled: true });
    row.append(b);
    return b;
  });
  wheel.replaceChildren(title, row, note);
  wheel.showModal();

  if (!calm()) for (let r = 0; r < 5; r++) {
    const from = r % 3, to = (r + 1) % 3, gap = buttons[to].offsetLeft - buttons[from].offsetLeft;
    beep(300 + r * 60, .08, 'square');
    await Promise.all([[from, gap], [to, -gap]].map(([k, x]) =>
      buttons[k].animate([{ translate: '0' }, { translate: `${x}px -14px`, offset: .5 }, { translate: `${x}px` }], 220).finished));
  }

  const show = k => {
    const { hot, n } = cards[k];
    buttons[k].classList.add(hot ? 'inferno' : 'divine');
    buttons[k].textContent = hot ? `🔥 +${n}` : `✦ +${n}`;
  };
  const hide = k => { buttons[k].className = 'fate'; buttons[k].textContent = `Card ${k + 1}`; };

  // The Eye is still open: a short peek at where they landed
  if (mine && seeing) {
    note.textContent = 'The Eye sees...';
    cards.forEach((_, k) => show(k));
    await wait(1200);
    cards.forEach((_, k) => hide(k));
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

  cards.forEach((_, k) => show(k));
  buttons[choice].classList.add('chosen');
  beep(hot ? 110 : 880, .5, hot ? 'sawtooth' : 'sine');
  note.textContent = n ? `${mine ? 'You take' : 'Akira takes'} ${n}${hot ? ' Obsidian' : ''}.` : 'Lucky blank. No cards.';
  await wait(1800);
  wheel.close();
}
