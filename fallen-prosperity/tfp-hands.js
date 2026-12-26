// Gloved hands: drawing cards, snapping, cheering. Load after tfp-extras.js.
(() => {
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const src = name => `tfp-hand-${name}.webp`;
  ['reach', 'left', 'right', 'ready', 'snap'].forEach(n => { new Image().src = src(n); }); // load early
  const ease = 'cubic-bezier(.4,0,.2,1)';
  function hand(name, css) {
    const el = Object.assign(document.createElement('img'), { className: 'glove', src: src(name), alt: '' });
    el.style.cssText = css;
    document.body.append(el);
    return el;
  }
  const play = (el, frames, ms) => el.animate(frames, { duration: ms, easing: ease, fill: 'both' })
    .finished.catch(() => {}).then(() => el.remove());
  const mid = id => { const r = $(id).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // reach for the deck, grab, carry the card home. The game's own card flies along.
  function drawHand() {
    const [dx, dy] = mid('draw');
    // the right glove lets go, does the job, and comes back to the same spot
    const grip = document.querySelector('.hold.palm.right:not([hidden])')?.getBoundingClientRect();
    const [tx, ty] = grip ? [grip.left + grip.width * .5, grip.top + grip.height * .35] : mid('hand');
    const release = window.handsAway?.(['right']);
    const w = Math.min(190, innerWidth * .42);
    const el = hand('reach', `width:${w}px;left:0;top:0;transform-origin:35% 30%`);
    const at = (x, y, s = 1) => ({ transform: `translate(${x - w * .35}px,${y - w * .3}px) scale(${s})` });
    play(el, [
      { ...at(tx, ty), offset: 0 }, { ...at(dx, dy, 1.08), offset: .32 },
      { ...at(dx, dy, .92), offset: .45 }, { ...at(tx, ty), offset: 1 }
    ], 1100).then(() => release?.());
  }
  const flyBefore = fly;
  fly = (isYou, n) => {
    if (calm() || !isYou) return flyBefore(isYou, n); // no third hand for Akira's turn
    drawHand();
    // the card leaves the deck only once the fingers have reached it
    return wait(380).then(() => flyBefore(isYou, n));
  };

  // wind up, hold, SNAP
  let snapping = false;
  async function snap() {
    if (snapping) return;
    snapping = true;
    const release = window.handsAway?.(['right']);
    const w = Math.min(230, innerWidth * .5), left = innerWidth - w - 8, top = innerHeight * .42;
    const css = `width:${w}px;left:${left}px;top:${top}px`;
    const ready = hand('ready', css);
    if (!calm()) await ready.animate([{ translate: '40px 120px', opacity: 0 }, { translate: '0 0', opacity: 1, offset: .7 }, { translate: '0 0', scale: .94 }],
      { duration: 480, easing: ease, fill: 'both' }).finished.catch(() => {});
    ready.remove();
    const done = hand('snap', css);
    sfx('snap', [[2200, 0, 'square'], [500, 40, 'triangle']]);
    if (!calm()) {
      const boom = Object.assign(document.createElement('div'), { className: 'snap-boom' });
      boom.style.left = left + w * .28 + 'px';
      boom.style.top = top + w * .35 + 'px';
      document.body.append(boom);
      setTimeout(() => boom.remove(), 650);
      document.querySelector('main').animate([{ translate: '0' }, { translate: '-7px 3px' }, { translate: '6px -2px' }, { translate: '0' }], 220);
    }
    await play(done, [{ scale: 1.14, opacity: 1 }, { scale: 1, opacity: 1, offset: .25 }, { opacity: 1, offset: .65 }, { translate: '30px 100px', opacity: 0 }], 750);
    release?.();
    snapping = false;
  }
  // both palms pop up when you win a round
  const barkBefore = bark;
  bark = (key, n) => {
    if (key === 'youWin' && !calm()) ['left', 'right'].forEach((name, k) => {
      const release = window.handsAway?.([name]);
      const el = hand(name, `width:min(200px,45vw);bottom:0;${name}:0`);
      play(el, [0, 1, 2, 3, 4, 5].map(i => ({
        translate: i === 0 || i === 5 ? '0 110%' : '0 0', rotate: i === 0 || i === 5 ? '0deg' : `${(i % 2 ? 1 : -1) * (k ? -10 : 10)}deg`
      })), 1700).then(() => release?.());
    });
    return barkBefore(key, n);
  };

  // ---------- new moves ----------
  // slap your card onto the pile
  function slapHand() {
    const release = window.handsAway?.(['right']);
    const [x, y] = mid('pile'), w = Math.min(180, innerWidth * .4);
    const el = hand('reach', `width:${w}px;left:${x - w * .35}px;top:${y - w * .3}px`);
    play(el, [{ translate: '40px 220px', opacity: 0 }, { translate: '0 -30px', opacity: 1, offset: .4 },
      { translate: '0 0', scale: .9, offset: .55 }, { translate: '0 0', opacity: 1, offset: .7 }, { translate: '30px 180px', opacity: 0 }], 650)
      .then(() => release?.());
  }
  const playBefore = playSet;
  playSet = (from, to, set, isYou) => {
    if (isYou && !calm()) slapHand();
    return playBefore(from, to, set, isYou);
  };
  // both palms tremble when the Inferno gets you
  window.panicHands = () => {
    if (calm()) return;
    ['left', 'right'].forEach(name => {
      const release = window.handsAway?.([name]);
      const el = hand(name, `width:min(200px,45vw);bottom:0;${name}:0`);
      const shake = [-14, 14, -12, 12, -8, 8].map(x => ({ translate: `${x}px 0` }));
      play(el, [{ translate: '0 110%' }, ...shake, { translate: '0 110%' }], 1300).then(() => release?.());
    });
  };

  // shouting UNO comes with a snap
  $('uno').addEventListener('click', snap);

})();
