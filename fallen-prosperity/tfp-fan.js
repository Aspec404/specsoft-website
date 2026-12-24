// Fanned hand: every card on screen, no sideways swiping. Load after tfp-hands.js.
(() => {
  const box = $('hand');
  function fan() {
    const cards = [...box.children], n = cards.length;
    if (!n) return;
    const w = cards[0].offsetWidth, room = box.clientWidth - 36;
    const step = n > 1 ? Math.min(w + 6, (room - w) / (n - 1)) : w;
    box.style.setProperty('--overlap', step - w + 'px');
    const mid = (n - 1) / 2, turn = Math.min(4, 34 / n);
    cards.forEach((c, i) => {
      c.style.rotate = (i - mid) * turn + 'deg';
      c.style.top = (mid ? ((i - mid) / mid) ** 2 : 0) * Math.min(20, n * 2.5) + 'px';
    });
    // right glove away: square the cards into a pile on the left grip so nothing "falls"
    const list = box.parentElement.classList;
    const gather = list.contains('away-right') && !list.contains('away-left');
    const base = cards[0].offsetLeft, lean = Math.min(3, 36 / n);
    const moves = cards.map((c, i) => gather ? base - c.offsetLeft + i * lean : null);
    cards.forEach((c, i) => {
      c.style.translate = gather ? `${moves[i]}px 0` : '';
      if (gather) { c.style.rotate = '-7deg'; c.style.top = '6px'; }
    });
    box.classList.toggle('crowd', n >= 16);
    list.toggle('one-card', n === 1);
  }
  window.refan = fan;
  const renderBefore = render;
  render = () => { renderBefore(); fan(); };
  new ResizeObserver(fan).observe(box);
  addEventListener('resize', fan);

  // phones: slide your finger to float a card, then tap it to play
  let touch = false, down = false, before = null;
  const lift = card => [...box.children].forEach(c => c.classList.toggle('picked', c === card));
  // judged by each card's resting spot, so a floating card cannot steal the finger
  const under = x => {
    const left = box.getBoundingClientRect().left;
    return [...box.children].filter(c => left + c.offsetLeft <= x).pop() || box.firstElementChild;
  };
  box.addEventListener('pointerdown', e => {
    touch = e.pointerType === 'touch';
    if (!touch) return;
    down = true;
    before = box.querySelector('.picked');
    lift(under(e.clientX));
  }, true);
  addEventListener('pointermove', e => {
    if (down && !box.querySelector('.grab')) lift(under(e.clientX));
  });
  ['pointerup', 'pointercancel'].forEach(type => addEventListener(type, () => { down = false; }));
  // first tap floats it, second tap on the same card plays it
  box.addEventListener('click', e => {
    if (!touch || !e.detail) return;
    const picked = box.querySelector('.picked');
    if (picked && picked === before) return; // second tap: let the game play it
    e.stopPropagation();
  }, true);
  addEventListener('pointerdown', e => { if (!e.target.closest('#hand, .flip-btn, #view')) lift(null); });
  if (you) fan();
})();
