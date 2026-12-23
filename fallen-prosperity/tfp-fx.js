// Deception card VFX + SFX and the 777 jackpot. Loads after tfp-memes.js.
function overlay(kind, ms, html = '') {
  const el = Object.assign(document.createElement('div'), { className: 'fx ' + kind, innerHTML: html });
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
  return el;
}
const move = (el, frames, options) => { if (el && !calm()) el.animate(frames, options); };
// your own file (tfp-sfx-pick.mp3 etc.) if it exists, else a made-up sound
function sfx(name, notes) {
  if (!SET.sfx) return;
  const a = new Audio(`tfp-sfx-${name}.mp3`);
  a.volume = SET.sfx / 100;
  a.onerror = () => notes.forEach(([freq, at, type]) => setTimeout(() => beep(freq, .25, type), at));
  a.play().catch(() => {});
}

const CARDS = {
  ice() {
    sfx('pick', [[1800, 0, 'square'], [1200, 70, 'square'], [2400, 140, 'triangle']]);
    const r = Math.random;
    const cracks = Array.from({ length: 11 }, (_, k) => {
      const angle = k / 11 * Math.PI * 2;
      const points = [0, 14, 30, 48, 75].map(d => `${50 + Math.cos(angle) * d + r() * 8 - 4},${45 + Math.sin(angle) * d + r() * 8 - 4}`);
      return `<polyline points="50,45 ${points.slice(1).join(' ')}"/>`;
    }).join('');
    const el = overlay('pick', 1500, `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${cracks}</svg>`);
    move(el, [{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], 1500);
  },
  eye() {
    sfx('eye', [[220, 0, 'sine'], [440, 160, 'sine'], [880, 320, 'sine']]);
    const el = overlay('eye', 1400, '<i></i>');
    move(el.firstChild, [{ scale: '1 0' }, { scale: '1 1', offset: .3 }, { scale: '1 1', offset: .8 }, { scale: '1.6 0' }], 1400);
  },
  mind() {
    sfx('mind', [[660, 0, 'sine'], [500, 120, 'sine'], [760, 240, 'sine'], [580, 360, 'sine']]);
    const next = akiraChoice();
    const thought = next ? (next.c === null ? '' : SUITS[next.c][0] + ' ') + next.v.replace('+?', '+???') : tr('Draw');
    const el = overlay('mind', 2200, [30, 55, 80].map(s => `<i style="--s:${s}vmin"></i>`).join('') + `<p>💭 ${thought}</p>`);
    el.querySelectorAll('i').forEach((ring, k) => move(ring, [{ rotate: '0deg' }, { rotate: (k % 2 ? -720 : 720) + 'deg' }], 2200));
    move(el, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .85 }, { opacity: 0 }], 2200);
  },
  iceDeath() { CARDS.ice(); }
};
const prevBark = bark;
bark = (key, n) => { CARDS[key]?.(); return prevBark(key, n); };

// "I just hit the jackpot": reels stop one by one, then Akira hits her jackpot dance
function jackpot() {
  const el = overlay('jackpot', 6000, '<div class="reels"><b>?</b><b>?</b><b>?</b></div><p></p>');
  el.querySelectorAll('b').forEach((reel, k) => {
    const spin = setInterval(() => { reel.textContent = Math.random() * 10 | 0; }, 70);
    setTimeout(() => {
      clearInterval(spin); reel.textContent = '7'; beep(600 + k * 200, .2, 'square');
      move(reel, [{ scale: 1.4 }, { scale: 1 }], 250);
      if (k === 2) el.querySelector('p').textContent = 'I JUST HIT THE JACKPOT';
    }, 700 + k * 500);
  });
  setTimeout(() => move($('sprite'), [
    { transform: 'none' }, { transform: 'translate(-38px,-10px) rotate(-9deg)' }, { transform: 'translateY(8px) scaleY(.95)' },
    { transform: 'translate(38px,-10px) rotate(9deg)' }, { transform: 'none' }
  ], { duration: 650, iterations: 6, easing: 'ease-in-out' }), 1700);
}
const prevMeme = meme;
meme = id => {
  prevMeme(id);
  if (id === '777' && SET.memes) { $('meme')?.remove(); jackpot(); }
};
