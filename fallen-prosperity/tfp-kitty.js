// Right side of the lobby: Kitty's Store (coming soon)
(() => {
  const hall = document.getElementById('hall');

  const make = (tag, props, parent) => parent.appendChild(Object.assign(document.createElement(tag), props));
  const at = (el, x, y) => { el.style.left = x + '%'; el.style.top = y + '%'; };

  const side = make('div', { id: 'kitty', hidden: true }, document.body);
  hall.after(side);
  const stage = make('div', { className: 'stage' }, side);

  const soon = make('dialog', { id: 'soon' }, document.body);
  const title = make('h2', {}, soon);
  make('p', { textContent: 'Coming soon. Tap to close.' }, soon);
  const close = make('button', { type: 'button' }, soon);
  close.setAttribute('aria-label', 'Close');
  close.onclick = () => soon.close();

  // Mimi's bar counter, reached from the circle on the store's bar
  const bar = make('div', { id: 'kbar', hidden: true }, document.body);
  side.after(bar);
  const barStage = make('div', { className: 'stage' }, bar);
  function goBar(open) {
    side.inert = open;
    bar.hidden = !open;
    if (open) center(bar);
  }

  // Click circles, same style as the lobby: [name, left %, top %]
  [["Kitty's Store", 85, 61], ['Mascot poster', 68, 67]].forEach(([name, x, y]) => {
    const b = make('button', { type: 'button', className: 'spot' }, stage);
    b.setAttribute('aria-label', name);
    at(b, x, y);
    b.onclick = () => { title.textContent = name; soon.showModal(); };
  });

  const arrow = (dir, label, parent, onclick) => {
    const b = make('button', { type: 'button', className: 'way ' + dir, onclick }, parent);
    b.setAttribute('aria-label', label);
  };

  const center = el => el.scrollTo((el.scrollWidth - innerWidth) / 2, (el.scrollHeight - innerHeight) / 2);

  function go(toStore) {
    const next = toStore ? side : hall;
    hall.inert = toStore; // the lobby stays open underneath, so other scripts still see it
    side.hidden = !toStore;
    if (toStore) center(side);
    // Arriving from the right or left
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      next.firstElementChild.animate(
        [{ opacity: 0, marginLeft: toStore ? '60px' : '-60px' }, { opacity: 1, marginLeft: '0px' }],
        { duration: 350, easing: 'ease-out' });
    }
  }

  const counter = make('button', { type: 'button', className: 'spot', onclick: () => goBar(true) }, stage);
  counter.setAttribute('aria-label', 'Bar counter');
  at(counter, 24, 60);
  arrow('l', "Back to Kitty's Store", barStage, () => goBar(false));

  arrow('r', "Go right to Kitty's Store", hall.firstElementChild, () => go(true));
  arrow('l', 'Back to the lobby', stage, () => go(false));
})();
