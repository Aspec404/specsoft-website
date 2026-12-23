// Deception card sidebar (drag a card onto Akira) + extra dialogue. Loads after tfp-cutscene.js.
const tab = Object.assign(document.createElement('button'), { id: 'deck-tab', textContent: '🂠 ◂' });
tab.setAttribute('aria-label', 'Show or hide deception cards');
document.body.append(tab);
tab.onclick = () => { tab.textContent = $('tray').classList.toggle('open') ? '🂠 ▸' : '🂠 ◂'; };

const overAkira = e => {
  const r = $('sprite').getBoundingClientRect();
  return e.clientX > r.left + r.width * .2 && e.clientX < r.right - r.width * .2 && e.clientY > r.top && e.clientY < r.bottom;
};
// the Ice Pick is for YOUR hand: drop it on your own cards
const overMe = e => e.clientY > $('hand').getBoundingClientRect().top - 50;
function grab(el, key) {
  const mine = key === 'pick', onTarget = mine ? overMe : overAkira, aim = mine ? 'selfaim' : 'aiming';
  el.onclick = e => { if (!e.detail) deceive(key); }; // keyboard: Enter uses the card
  el.onpointerdown = down => {
    if (busy || down.button || !(inv[key] > 0)) return;
    down.preventDefault();
    const ghost = Object.assign(document.createElement('img'), { src: `tfp-card-${key}.webp`, className: 'ghost', alt: '' });
    const move = e => {
      ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
      document.body.classList.toggle('locked', onTarget(e));
    };
    const end = e => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      ghost.remove();
      document.body.classList.remove('aiming', 'selfaim', 'locked');
      if (e.type === 'pointerup' && onTarget(e)) deceive(key);
    };
    document.body.append(ghost);
    document.body.classList.add(aim);
    move(down);
    bark(mine ? 'holdPick' : 'hold');
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
}
for (const k in inv) inv[k] = Math.max(0, inv[k]); // repair saves that went below 0
const renderPlain = render;
render = () => {
  renderPlain();
  $('tray').replaceChildren(...Object.entries(DECEPTION).map(([key, [, name]]) => {
    const b = document.createElement('button');
    b.innerHTML = `<img src="tfp-card-${key}.webp" alt=""><b>${inv[key]}</b>`;
    b.title = `${name}: drag onto ${key === 'pick' ? 'your own hand' : 'Akira'}`;
    b.setAttribute('aria-label', `${name}, ${inv[key]} left`);
    b.disabled = busy || !(inv[key] > 0);
    grab(b, key);
    return b;
  }));
};

// ---------- more Akira yapping: [English, Filipino] ----------
LINES.hold = [['Akira eyes your card.', 'And what is THAT for, sweetie?', 'Q']];
T['Akira eyes your card.'] = 'Sinisipat ni Akira ang baraha mo.';
LINES.holdPick = [['Akira stares at your hand.', 'Planning to stab your hand with that?', 'Q']];
T['Akira stares at your hand.'] = 'Nakatitig si Akira sa kamay mo.';
T['Planning to stab your hand with that?'] = 'Balak mo bang saksakin ang kamay mo niyan?';
Object.entries({
  hold: [['Point that somewhere else.', 'Itutok mo sa iba \'yan.'], ['Do it. I dare you.', 'Sige nga. Subukan mo.'], ['We can talk about this.', 'Pag-usapan natin \'to.'], ['Kitty sold you that?!', 'Binenta sa iyo ni Kitty \'yan?!']],
  start: [['I dreamed you lost. Lovely dream.', 'Napanaginipan kong natalo ka. Ang ganda.'], ['Seven cards each. I counted twice.', 'Tig-pito tayo. Dalawang beses kong binilang.']],
  akiraPlay: [['Your move. No pressure. Some pressure.', 'Ikaw na. Walang pressure. Konti lang.'], ['I chose that one with my heart.', 'Pinili ko \'yan nang buong puso.'], ['Read it and weep, politely.', 'Basahin mo at umiyak nang magalang.']],
  akiraAttack: [['Unwrap it slowly. +{n}.', 'Buksan mo nang dahan-dahan. +{n}.'], ['This is how I show affection. +{n}.', 'Ganito ako maglambing. +{n}.']],
  akiraDraw: [['Do not look at me like that.', 'Huwag mo akong tingnan nang ganyan.'], ['This is strategy. Probably.', 'Strategy \'to. Siguro.']],
  youAttack: [['After everything I did for you?', 'Pagkatapos ng lahat ng ginawa ko?'], ['I felt that in my halo.', 'Ramdam ko \'yon sa halo ko.']],
  youDraw: [['Take two. I will not tell.', 'Dalawa na kunin mo. Di ko isusumbong.'], ['Your luck is on vacation.', 'Naka-leave ang swerte mo.']],
  youWin: [['Best of one hundred. Sit down.', 'Best of one hundred. Umupo ka.']],
  youLose: [['Stay. The room has your name now.', 'Dito ka na. May pangalan mo na ang kuwarto.']],
  idle: [['I can see you thinking. Barely.', 'Kita kong nag-iisip ka. Halos.'], ['Should I order food?', 'Mag-order na ba ako ng pagkain?']]
}).forEach(([key, says]) => says.forEach(([en, fil]) => { LINES[key].push([LINES[key][0][0], en, LINES[key][0][2]]); T[en] = fil; }));
patterns.push(...Object.keys(T).filter(k => /\+\{n\}\.$/.test(k)).map(k => [new RegExp('^' + k.replace('+{n}.', '\\+(\\d+)\\.') + '$'), T[k]]));
render === renderPlain || (you && render());
