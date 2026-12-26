// Ice Pick scene: a floating glove stabs the other one's palm. Mild on purpose: frost, no blood.
const pickScene = Object.assign(document.createElement('dialog'), { id: 'pickscene' });
pickScene.innerHTML = '<div class="gloves"><div class="victim"><img class="palm" src="tfp-glove-left.webp" alt=""><span class="stain"></span><span class="hole"></span></div>' +
  '<div class="cut"><img class="pick" src="tfp-glove-pick.webp" alt="A glove drives an ice pick into an open palm and pulls it out"></div><span class="hit"></span></div>';
pickScene.addEventListener('cancel', e => e.preventDefault());
document.body.append(pickScene);

// black fluid: one drop starting at x%, y% of the scene, thrown by (dx, dy) then pulled down
function goo(box, x, y, size, dx, dy, ms, delay = 0) {
  const d = document.createElement('b');
  d.className = 'goo';
  d.style.cssText = `left:${x}%;top:${y}%;width:${size}cqw;height:${size * 1.5}cqw`;
  box.append(d);
  d.animate([{ translate: '0 0', scale: '.6 .6', opacity: 0 }, { translate: `${dx * .6}cqw ${dy}cqw`, scale: '1 1', opacity: 1, offset: .35, easing: 'cubic-bezier(.5,0,1,.6)' },
    { translate: `${dx}cqw ${dy + 30}cqw`, scale: '.7 1.6', opacity: 0 }], { duration: ms, delay, fill: 'both' }).finished.then(() => d.remove()).catch(() => {});
}
// where an element sits right now, in % of the scene
const spotOf = (el, box) => {
  const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  return [(a.left + a.width / 2 - b.left) / b.width * 100, (a.top + a.height / 2 - b.top) / b.height * 100];
};

// s = how far the pick is along its own shaft: below 0 is raised, 0 touches the palm, 12 is buried
const along = (s, side = 0, turn = 0) => `translate(${-.4 * s + side}cqw, ${.916 * s}cqw) rotate(${turn}deg)`;
const slam = 'cubic-bezier(.7,0,.95,.45)', soft = 'cubic-bezier(.45,0,.55,1)', out = 'cubic-bezier(.16,.8,.3,1)';
// one continuous timeline: [time in ms, state, easing toward the next one]
const timeline = (el, frames, total) => el.animate(frames.map(([t, f, easing = soft]) => ({ offset: t / total, easing, ...f })), { duration: total, fill: 'forwards' });

async function pickStab() {
  const box = pickScene.firstChild, pick = box.querySelector('.pick'), hit = box.querySelector('.hit');
  const stuck = [box.querySelector('.victim'), box.querySelector('.cut')];
  hit.querySelectorAll('i').forEach(i => i.remove());
  box.classList.remove('struck');
  const still = calm(), TOTAL = 4600, IMPACT = 1430, PULL = 3200;
  // your card-holding hands leave first, so only two gloves are ever on screen
  box.style.opacity = 0;
  pickScene.showModal(); // opens right away so nothing can be tapped meanwhile
  const mine = $('hand').parentElement; // cards and both holding gloves
  const away = mine.animate([{ translate: '0 0' }, { translate: '0 -18px', offset: .25 }, { translate: '0 110vh' }],
    { duration: still ? 1 : 550, easing: soft, fill: 'forwards' });
  await away.finished;
  box.style.opacity = 1;

  if (still) pick.style.transform = along(12);
  else {
    const p = (s, side, turn, opacity = 1) => ({ transform: along(s, side, turn), opacity });
    timeline(pick, [
      [0, p(-34, 8, 9, 0), out], [650, p(-18, 1, 1)], [1220, p(-29, 0, -5)], [1340, p(-30, 0, -6), slam],
      [1480, p(12.4), out], [1580, p(10.6)], [1700, p(12)],          // slam, bounce, sink
      [2000, p(12, 0, -4)], [2250, p(12, 0, 3)], [2450, p(12)],      // twist
      [2950, p(8.5, 0, -1.5)], [3050, p(9)], [3200, p(5, 0, 1), out], // slow drag, it resists
      [3500, p(-27, 1, -7)], [TOTAL, p(-34, 5, -9, 0)]               // YANK
    ], TOTAL);
    // the glove flinches, convulses and goes limp; .cut moves with it so the pick stays stuck in
    const g = (x, y, turn = 0, sx = 1, sy = 1) => ({ transform: `translate(${x}cqw, ${y}cqw) rotate(${turn}deg) scale(${sx}, ${sy})` });
    const frames = [[0, g(0, 0)], [800, g(0, 0)]];
    // shudder from one moment to another, getting stronger (grow > 0) or dying down
    const tremble = (from, to, size, grow, y = 0, turn = 0) => {
      for (let t = from, k = 0; t < to; t += 45, k++) {
        const part = (t - from) / (to - from), a = size * (grow > 0 ? part : 1 - part * .8), side = k % 2 ? 1 : -1;
        frames.push([t, g(side * a, y - side * a * .4, turn + side * a * 2.2)]);
      }
    };
    tremble(850, IMPACT - 60, .7, 1);                       // it sees it coming
    frames.push([IMPACT - 40, g(0, 0), out],
      [1500, g(-2.5, 6, -9, 1.1, .82)],                      // crushed by the hit
      [1640, g(1.5, -4.5, 11, .93, 1.12)],                   // jerks up in agony
      [1780, g(-1, 2, -7, 1.04, .95)]);
    tremble(1830, 2000, 1.6, -1);
    frames.push([2060, g(1.8, 2.5, -10, 1.07, .9)], [2300, g(-1.6, -2, 9, .95, 1.07)]); // writhes with the twist
    tremble(2380, 2850, 1.1, -1);
    frames.push([2960, g(.8, -3, -5, .97, 1.05)], [3050, g(0, -1.5, 4)],
      [3200, g(2.2, -7, -8, .91, 1.14), out],                // dragged up with the pick
      [3320, g(-2.4, 5, 10, 1.12, .84)],                     // rips free, slaps back
      [3450, g(1, -2.5, -6, .96, 1.06)], [3650, g(0, 3, 7, 1.03, .95)]);
    tremble(3720, 4350, .9, -1, 3.5, 8);                     // limp and shaking
    frames.push([4400, g(0, 4, 9, 1.02, .96)], [TOTAL, g(0, 4.5, 10, 1.02, .95)]);
    stuck.forEach(el => timeline(el, frames, TOTAL));
    timeline(box.querySelector('.palm'), [[0, 'none'], [IMPACT - 40, 'none'], [1490, 'red'], [2100, 'red'], [2500, 'none'], [3200, 'none'], [3300, 'red'], [3900, 'none'], [TOTAL, 'none']]
      .map(([t, c]) => [t, { filter: c === 'red' ? 'drop-shadow(0 0 14px #ff1038) brightness(1.25)' : 'drop-shadow(0 8px 14px #000)' }]), TOTAL);
    await wait(IMPACT);
  }
  box.classList.add('struck');
  // pain: the screen edges throb red twice, then fade back to normal
  const hurt = Object.assign(document.createElement('div'), { className: 'hurt' });
  pickScene.append(hurt);
  hurt.animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: .45, offset: .35 }, { opacity: .85, offset: .5 }, { opacity: 0 }], { duration: 1150, easing: 'ease-out', fill: 'forwards' })
    .finished.then(() => hurt.remove());
  beep(90, .35, 'sawtooth'); beep(1500, .4, 'triangle');
  if (!still) {
    for (let k = 0; k < 14; k++) { // ice chips
      const chip = document.createElement('i'), turn = k / 14 * Math.PI * 2, far = 50 + Math.random() * 60;
      hit.append(chip);
      chip.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(turn) * far}px,${Math.sin(turn) * far}px) rotate(200deg)`, opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' });
    }
    box.animate([{ translate: '0 0' }, { translate: '-12px 8px' }, { translate: '10px -7px' }, { translate: '-7px 4px' }, { translate: '4px -2px' }, { translate: '0 0' }], 380);
    const hole = box.querySelector('.hole');
    const [hx, hy] = spotOf(hole, box);
    for (let k = 0; k < 16; k++) // splatter
      goo(box, hx, hy, 1 + Math.random() * 2, (Math.random() - .5) * 46, -4 - Math.random() * 18, 600 + Math.random() * 450);
    const drip = (every, until) => { // drops keep falling from the wound, wherever the glove is now
      for (let t = 0; t < until; t += every) setTimeout(() => pickScene.open && goo(box, ...spotOf(hole, box), 1.5 + Math.random(), 0, 2, 700), t);
    };
    drip(170, TOTAL - IMPACT - 300);
    await wait(PULL - IMPACT);
    for (let k = 0; k < 12; k++) // it gushes as the pick rips out
      goo(box, ...spotOf(hole, box), 1.2 + Math.random() * 2, (Math.random() - .3) * 36, -8 - Math.random() * 18, 650 + Math.random() * 400);
    for (let k = 0; k < 7; k++) // and runs off the tip of the pick
      goo(box, 40 + k * 1.3, 54 - k * 1.2, 1.4, 0, 3, 750, 250 + k * 140);
    beep(520, .18, 'sawtooth'); beep(70, .3, 'square');
    box.animate([{ translate: '0 0' }, { translate: '8px -10px' }, { translate: '-8px 6px' }, { translate: '0 0' }], 300);
    await wait(TOTAL - PULL);
  } else await wait(1600);
  pickScene.close();
  box.querySelectorAll('.goo').forEach(d => d.remove());
  away.reverse(); // your hands come back up
  await away.finished;
  away.cancel();
  [pick, ...stuck, box.querySelector('.palm')].forEach(el => { el.getAnimations().forEach(a => a.cancel()); el.style.transform = ''; });
}
