// Mimi's card guide. Open with TFPWiki.open()
(() => {
  // ['c', value, colour 0-3 or null] is a game card, ['f', hot, n] is a roulette card
  const PAGES = {
    Cards: [
      [['c', '7', 0], 'Number', '0 to 9 in Violet, Bone, Ash and Rose. Match the color or the number.'],
      [['c', '6', 1], '6 / 9', '6 counts as 9! It may land upside down, so check the underline.'],
      [['c', '⊘', 2], 'Skip', 'You get another turn. It can also pass a stack back.'],
      [['c', '⇄', 3], 'Reverse', '1v1, so you get another turn. It can also pass a stack back.'],
      [['c', '+2', 0], '+2', 'Adds 2 to the stack.'],
      [['c', '+4', null], '+4', 'Wild. Adds 4 to the stack.'],
      [['c', '+?', null], '+???', 'Wild. You choose how cruel, from +4 up. The top number shrinks on later levels.'],
      [['c', 'SWAP', null], 'Swap', 'Trades hands. As your last card, it just wins.'],
      [['c', 'REFRESH', null], 'Refresh', 'Reroll your hand or Akira’s. Obsidian stays.'],
      [['c', 'COLOR', null], 'Color', 'Pick the next color.']
    ],
    Deception: [
      [['a', 'pick'], 'Ice Pick · 40', 'Swaps your hand for 5 new cards and clears the stack. Obsidian stays. The third in a round KILLS you!'],
      [['a', 'eye'], 'The Eye · 25', 'See her hand for 5 seconds. Still open at the roulette? You get a peek.'],
      [['a', 'mind'], 'The Mind · 30', 'See her next move for 3 turns.'],
      [['c', '✝', null], 'Revival Cross · 100', 'When you lose everything, it shatters and saves your level.']
    ],
    Roulette: [
      [['f', false, 0], 'Divine blank', '+0. Lucky, you take nothing.'],
      [['f', false, 1], 'Divine', '+1 card.'],
      [['f', true, 2], 'Ember', 'The weakest Inferno: 2 Obsidian cards.'],
      [['f', true, 8], 'Inferno', '+3 up to +15 Obsidian cards. The top number shrinks on later levels.'],
      [['c', 'OBS', null], 'Obsidian', 'Cannot be played. Shatters when the draw pile restocks.']
    ]
  };
  const GUIDE = [
    ['cup', 'Win', 'Empty your hand first, or push Akira up to the hand limit.'],
    ['hash', 'Play', 'Match color or number. Wild cards have no color.'],
    ['plus', 'Stacking', 'Plus cards stack. Answer with an attack, skip or reverse, or take it all.'],
    ['shield', 'Multi throws', 'Two or more +2, Skip or Reverse thrown together each need their own Skip or Reverse to block.'],
    ['shout', 'UNO', 'One card left? Shout UNO within one second, or draw two.'],
    ['wheel', 'Roulette', 'Draw pile empty? Every draw or penalty is a blind pick. Stacked cards still count on top.'],
    ['wheel', 'Roulette styles', 'Classic shows 3 cards. Chamber (in Settings) spins 3 or 5, with more Infernos in the big one.'],
    ['flip', 'Restock', 'Place 7 cards and the draw pile fills up again.'],
    ['block', 'Hand limit', 'Starts at 45, then 18, 16, 15 and 13 every four levels. The draw pile shrinks too.'],
    ['heart', 'Souls', 'You have three, refilled by each win. Lose all three and it is back to level 1.'],
    ['stairs', 'Levels', 'There are twenty. Later ones need more wins.']
  ];

  // line icons, drawn on a 24x24 grid
  const P = {
    hash: 'M9 4 7 20M17 4l-2 16M4 9h16M3 15h16', flip: 'M4 12a8 8 0 0 1 14-5M18 3v4h-4M20 12a8 8 0 0 1-14 5M6 21v-4h4',
    skip: 'M5 5l10 7-10 7zM19 5v14', reverse: 'M4 8h14l-4-4M20 16H6l4 4', plus: 'M12 5v14M5 12h14',
    swap: 'M7 4 3 8l4 4M3 8h12M17 12l4 4-4 4M21 16H9', drop: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
    pick: 'M3 10c5-6 13-6 18 0M12 6v15', eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 .1 0z',
    mind: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', cross: 'M12 3v18M6 9h12', flame: 'M12 3c1 5 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 3 1 4 3 4-2-4-1-7 0-9z',
    block: 'M5 5h14v14H5zM5 5l14 14', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', shout: 'M4 10v4h4l8 5V5l-8 5zM19 9v6',
    cup: 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v5M8 20h8M7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4', heart: 'M12 20S3 15 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 11-9 11z',
    stairs: 'M3 20h5v-5h5v-5h5V5h3', wheel: 'M12 3a9 9 0 1 0 .1 0zM12 3v18M3 12h18'
  };
  const svg = key => `<svg class="wk-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[key]}"/></svg>`;
  const ICONS = { Number: 'hash', '6 / 9': 'flip', Skip: 'skip', Reverse: 'reverse', '+2': 'plus', '+4': 'plus', '+???': 'plus', Swap: 'swap', Refresh: 'flip', Color: 'drop', 'Ice Pick': 'pick', 'The Eye': 'eye', 'The Mind': 'mind', 'Revival Cross': 'cross', 'Divine blank': 'shield', Divine: 'shield', Ember: 'flame', Inferno: 'flame', Obsidian: 'block' };
  const ART = { pick: 'tfp-card-pick.webp', eye: 'tfp-card-eye.webp', mind: 'tfp-card-mind.webp' };
  const make = (tag, cls, parent, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    parent?.append(n);
    return n;
  };
  const dialog = make('dialog', 'wk', document.body);
  dialog.setAttribute('aria-label', 'Mimi’s card guide');
  const head = make('header', '', dialog);
  make('h2', '', head, 'Mimi’s card guide');
  make('button', 'wk-x', head, '✕ Close').onclick = () => dialog.close();
  const tabs = make('nav', '', dialog);
  const body = make('div', 'wk-body', dialog);

  // same markup the game uses, so the game's CSS draws the real cards
  function artFor([kind, v, extra], parent) {
    if (kind === 'a') {
      const img = make('img', 'wk-art', parent);
      img.src = ART[v];
      img.alt = '';
      return;
    }
    if (kind === 'f') {
      const fate = make('div', 'fate wk-fate', parent);
      if (typeof faceHTML === 'function') fate.innerHTML = faceHTML({ hot: v, n: extra });
      else make('span', 'face ' + (v ? 'inferno' : 'divine'), fate, '+' + extra);
      return;
    }
    const art = make('div', `card ${extra === null ? 'wild' : 'c' + extra}${v === 'OBS' ? ' obsidian' : ''}`, parent);
    const label = v === '+?' ? '+???' : v;
    const corner = label + (extra === null ? '' : ' ' + '☾✦▲♥'[extra]);
    make('b', '', art, corner);
    const mid = make('span', label.length > 2 ? 'long' : '', art);
    make(v === '6' ? 'i' : 'em', v === '6' ? 'six' : '', mid, label);
    make('b', 'low', art, corner);
  }

  function card([spec, name, info]) {
    const btn = make('button', 'wk-card', body);
    const inner = make('div', 'wk-in', btn);
    const front = make('div', 'wk-face', inner);
    artFor(spec, front);
    make('i', 'wk-icon', front).innerHTML = svg(ICONS[name.split(' ·')[0]]);
    make('b', 'wk-name', front, name);
    btn.style.setProperty('--d', `${-.45 * body.querySelectorAll('.wk-card').length}s`);
    const back = make('div', 'wk-face wk-rear', inner);
    make('b', '', back, name);
    make('p', '', back, info);
    btn.setAttribute('aria-label', `${name}. ${info}`);
    btn.onclick = () => btn.classList.toggle('flipped');
    btn.onpointermove = e => {
      if (e.pointerType !== 'mouse') return;
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 24}deg`);
      btn.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 24}deg`);
    };
    btn.onpointerleave = () => { btn.style.removeProperty('--rx'); btn.style.removeProperty('--ry'); };
  }

  function show(title) {
    body.replaceChildren();
    body.scrollTop = 0;
    for (const t of tabs.children) t.setAttribute('aria-pressed', t.textContent === title);
    if (PAGES[title]) {
      make('p', 'wk-hint', body, 'Tap a card to flip it');
      PAGES[title].forEach(card);
      return;
    }
    for (const [icon, name, info] of GUIDE) {
      const row = make('section', '', body);
      make('i', '', row).innerHTML = svg(icon);
      const t = make('div', '', row);
      make('b', '', t, name);
      make('p', '', t, info);
    }
  }
  for (const title of [...Object.keys(PAGES), 'How to play']) make('button', '', tabs, title).onclick = () => show(title);

  window.TFPWiki = { open() { if (!dialog.isConnected) document.body.append(dialog); show('Cards'); if (!dialog.open) dialog.showModal(); } };
})();
