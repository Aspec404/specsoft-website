// Practice table with Mimi: no souls, no saves, no deception cards. TFPMimiCards.open(spriteFolder, onClose)
(() => {
  const LINES = {
    start: ['happy', 'Practice table! No souls, no scary stuff. Just us and the cards.', 'cheer', 'Seven cards each. I will go easy. A little.'],
    turn: ['content', 'Your turn. Take your time.', 'neutral', 'Hmm. What will you do?', 'sleepy', 'No rush... I am only a little sleepy.'],
    play: ['content', 'There we go.', 'happy', 'This one feels right!', 'wink', 'I have been saving that.'],
    skip: ['wink', 'Sorry! I get to go again.', 'happy', 'Skipped! Do not pout.'],
    plus: ['wink', 'A little present for you. Sorry!', 'cheer', 'Extra cards, on the house!'],
    hit: ['surprised', 'Eh?! All of those for me?', 'scared', 'So mean... I trusted you.'],
    draw: ['neutral', 'Drawing one. It happens.', 'sleepy', 'Nothing... one more for me.'],
    uno: ['cheer', 'UNO! I remembered this time!', 'wink', 'UNO. Better stop me, hm?'],
    yourUno: ['surprised', 'One card already?!'],
    miss: ['wink', 'You forgot to shout UNO! Two cards. Rules are rules.'],
    win: ['cheer', 'I won! Do not worry, the next drink is comfort.', 'happy', 'Yay! Want to try again? You were close.'],
    lose: ['happy', 'You won! I am proud of you.', 'surprised', 'Wow. Are you sure you need practice?']
  };
  const COLORS = ['Violet', 'Bone', 'Ash', 'Rose'];
  const rand = n => Math.random() * n | 0;
  const newCard = () => {
    const r = Math.random();
    if (r < .05) return { v: '+4', c: null };
    if (r < .09) return { v: 'COLOR', c: null };
    const c = rand(4);
    return { v: r < .16 ? '+2' : r < .22 ? '⊘' : r < .28 ? '⇄' : String(rand(10)), c };
  };
  let mine, hers, top, color, stack, turn, drawn, over, timer, unoTimer, dir, done, picking, picked, touch;

  const make = (tag, cls, parent, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    parent?.append(n);
    return n;
  };
  const dialog = make('dialog', 'mc');
  const head = make('header', '', dialog);
  make('b', '', head, 'Practice with Mimi');
  make('button', 'mc-btn', head, 'Leave').onclick = () => dialog.close();
  // her counter: the room art, Mimi, then the counter items in front of her (like Akira's table)
  const scene = make('div', 'mc-scene', dialog);
  const sprite = make('img', 'mc-mimi', scene);
  const front = make('img', 'mc-front', scene);
  for (const [img, alt] of [[sprite, 'Mimi'], [front, '']]) { img.alt = alt; img.onerror = () => { img.hidden = true; }; }
  const counter = make('div', 'mc-counter', dialog);
  const tv = make('div', 'mc-tv', dialog);
  const talk = make('div', 'mc-talk', dialog);
  make('b', '', talk, 'Mimi');
  const words = make('p', '', talk);
  words.setAttribute('aria-live', 'polite');
  const bottom = make('div', 'mc-bottom', dialog);
  const table = make('div', 'mc-table', dialog);
  const info = make('div', 'mc-info', bottom);
  const actions = make('div', 'mc-row', bottom);
  const hand = make('div', 'mc-hand', bottom);
  // your gloves, holding the fan from both ends (same pinning as tfp-hold.js)
  const gloves = ['left', 'right'].map(side => {
    const img = make('img', 'mc-glove', bottom);
    img.alt = '';
    img.src = `tfp-hand-${side}.webp`;
    img.onload = () => grip();
    img.onerror = () => { img.hidden = true; };
    return img;
  });

  // ---------- Akira's moves, drawn inside the dialog so they show on top of it ----------
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.4,0,.2,1)';
  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  let away = 0, thrown = null;
  const play1 = (el, frames, ms, opts) => el.animate(frames, { duration: ms, easing: EASE, fill: 'both', ...opts })
    .finished.catch(() => {}).then(() => el.remove());
  function glove(name, css) {
    const el = make('img', 'glove', dialog);
    el.alt = ''; el.src = `tfp-hand-${name}.webp`; el.style.cssText = css;
    el.onerror = () => el.remove();
    return el;
  }
  // the right glove is busy: the fan gathers to the left grip, then eases back
  function release() {
    away++; bottom.classList.add('away');
    return () => { away = Math.max(0, away - 1); if (!away) bottom.classList.remove('away'); fan(); };
  }
  // thrown card spins from the hand (or from Mimi) onto the pile
  function toss(card, from, target) {
    const [ax, ay] = from, [bx, by] = centre(target), x = bx - ax, y = by - ay;
    const c = cardEl(card, dialog);
    c.classList.add('mc-air');
    c.style.left = ax - c.offsetWidth / 2 + 'px';
    c.style.top = ay - c.offsetHeight / 2 + 'px';
    target.style.visibility = 'hidden';
    play1(c, [
      { translate: '0 0', scale: 1, rotate: '0deg' },
      { translate: `${x / 2}px ${y / 2 - 70}px`, scale: 1.3, rotate: '200deg', offset: .55 },
      { translate: `${x}px ${y}px`, scale: 1, rotate: `${360 + rand(30) - 15}deg` }
    ], 480, { easing: 'cubic-bezier(.3,.1,.3,1)' }).then(() => { target.style.visibility = ''; });
  }
  // card backs glide from the deck to whoever is drawing
  function fly(toMe, n, wait = 0) {
    const deck = table.querySelector('.back');
    if (still() || !deck) return;
    const [x0, y0] = centre(deck), to = (toMe ? hand : sprite).getBoundingClientRect();
    const last = toMe && hand.lastElementChild?.getBoundingClientRect();
    const x = (last ? Math.min(last.right + 40, to.right - 40) : to.left + to.width / 2) - x0;
    const y = to.top + to.height * (toMe ? .5 : .65) - y0;
    for (let k = 0; k < Math.min(n, 8); k++) {
      const c = make('div', 'card back mc-air', dialog);
      c.style.left = x0 - c.offsetWidth / 2 + 'px';
      c.style.top = y0 - c.offsetHeight / 2 + 'px';
      play1(c, [
        { translate: '0 0', scale: 1, rotate: '0deg' },
        { translate: `${x / 2}px ${y / 2 - 50}px`, scale: 1.15, rotate: toMe ? '8deg' : '-8deg', offset: .5 },
        { translate: `${x}px ${y}px`, scale: toMe ? 1 : .45, rotate: '0deg' }
      ], 550, { delay: wait + k * 110 });
    }
  }
  // you draw: your hand reaches for the deck and carries the card home
  function reach(n) {
    const deck = table.querySelector('.back');
    if (still() || !deck) return;
    const [dx, dy] = centre(deck), [tx, ty] = centre(gloves[1].hidden ? hand : gloves[1]);
    const w = Math.min(190, innerWidth * .42), done = release();
    const el = glove('reach', `width:${w}px;left:0;top:0;transform-origin:35% 30%`);
    const at = (x, y, z = 1) => ({ transform: `translate(${x - w * .35}px,${y - w * .3}px) scale(${z})` });
    play1(el, [{ ...at(tx, ty), offset: 0 }, { ...at(dx, dy, 1.08), offset: .32 },
      { ...at(dx, dy, .92), offset: .45 }, { ...at(tx, ty), offset: 1 }], 1100).then(done);
    fly(true, n, 380);
  }
  // slap your card onto the pile
  function slap() {
    const pile = table.querySelector('.mc-pile');
    if (still() || !pile) return;
    const [x, y] = centre(pile), w = Math.min(180, innerWidth * .4), done = release();
    const el = glove('reach', `width:${w}px;left:${x - w * .35}px;top:${y - w * .3}px`);
    play1(el, [{ translate: '40px 220px', opacity: 0 }, { translate: '0 -30px', opacity: 1, offset: .4 },
      { translate: '0 0', scale: .9, offset: .55 }, { translate: '0 0', opacity: 1, offset: .7 },
      { translate: '30px 180px', opacity: 0 }], 650).then(done);
  }
  // shouting UNO comes with a snap
  function snap() {
    window.sfx?.('snap', [[2200, 0, 'square'], [500, 40, 'triangle']]);
    if (still()) return;
    const w = Math.min(230, innerWidth * .5), done = release();
    const el = glove('snap', `width:${w}px;left:${innerWidth - w - 8}px;top:${innerHeight * .42}px`);
    play1(el, [{ scale: 1.14, opacity: 1 }, { scale: 1, opacity: 1, offset: .25 }, { opacity: 1, offset: .65 },
      { translate: '30px 100px', opacity: 0 }], 750).then(done);
  }
  // both palms pop up when you win
  function cheer() {
    if (still()) return;
    ['left', 'right'].forEach((name, k) => {
      const el = glove(name, `width:min(200px,45vw);bottom:0;${name}:0`);
      play1(el, [0, 1, 2, 3, 4, 5].map(i => ({
        translate: i === 0 || i === 5 ? '0 110%' : '0 0',
        rotate: i === 0 || i === 5 ? '0deg' : `${(i % 2 ? 1 : -1) * (k ? -10 : 10)}deg`
      })), 1700);
    });
  }
  // cards glide to their new spot; new ones slide in face down, then flip
  function slide(before) {
    if (still()) return;
    const now = Date.now();
    let fresh = 0;
    [...hand.children].forEach(e => {
      e.card.born ??= now + fresh++ * 90;
      const age = now - e.card.born, old = before.get(e.card);
      if (age < 660) {
        e.classList.add('facedown');
        setTimeout(() => e.classList.remove('facedown'), Math.max(0, 480 - age));
        e.animate([{ translate: '60px -24px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { duration: 300, delay: -age, easing: 'ease-out', fill: 'backwards' });
        e.animate([{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }, { rotate: 'y 0deg' }], { duration: 360, delay: 300 - age });
        return;
      }
      const dx = old ? old.left - e.getBoundingClientRect().left : 0;
      if (Math.abs(dx) > 1) e.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 350, easing: 'ease-out' });
    });
  }

  let stacked = []; // cards lying on the counter: [card, angle]
  dialog.onclose = () => {
    clearTimeout(timer); clearTimeout(unoTimer); over = true;
    dialog.querySelectorAll('.glove, .mc-air').forEach(el => el.remove());
    done?.();
  };

  function say(key) {
    const list = LINES[key], k = rand(list.length / 2) * 2;
    sprite.hidden = false;
    sprite.src = `${dir}${list[k]}.webp?v=5`;
    words.textContent = list[k + 1];
  }
  // with a stack waiting, only plus, skip or reverse can answer
  const fits = card => stack ? /^[+⊘⇄]/.test(card.v) : card.c === null || card.c === color || card.v === top.v;

  function cardEl(card, parent, tag = 'div') {
    const el = make(tag, `card ${card.c === null ? 'wild' : 'c' + card.c}`, parent);
    const corner = card.v + (card.c === null ? '' : ' ' + '☾✦▲♥'[card.c]);
    make('b', '', el, corner);
    make('span', card.v.length > 2 ? 'long' : '', el, card.v);
    make('b', 'low', el, corner);
    return el;
  }
  const button = (label, fn) => { make('button', 'mc-btn', actions, label).onclick = fn; };

  function render() {
    const before = new Map([...hand.children].map(e => [e.card, e.getBoundingClientRect()]));
    tv.textContent = `PRACTICE\nYOU ${mine.length}\nMIMI ${hers.length}\n${COLORS[color]} ${'☾✦▲♥'[color]}`;
    table.replaceChildren();
    const deck = make('button', 'card back', table);
    make('span', '', deck, stack ? `Take ${stack}` : 'Draw');
    deck.disabled = over || turn !== 'me' || picking || !!unoTimer || !!drawn;
    deck.onclick = takeMine;
    const pile = make('div', 'mc-pile', table);
    for (const [card, spin] of stacked) cardEl(card, pile).style.setProperty('--spin', spin + 'deg');
    info.textContent = `Mimi: ${hers.length} cards. Color: ${COLORS[color]}${stack ? `. Stack: +${stack}` : ''}`;
    actions.replaceChildren();
    hand.replaceChildren();
    const free = !over && turn === 'me' && !picking && !unoTimer;
    for (const card of mine) {
      const el = cardEl(card, hand, 'button');
      el.card = card;
      if (typeof tilt === 'function') tilt(el);
      const ok = free && fits(card) && (!drawn || card === drawn);
      el.classList.toggle('off', !ok);
      el.classList.toggle('picked', card === picked);
      el.setAttribute('aria-disabled', !ok);
      // phones, and any 6 or 9: first tap floats it, second tap plays it
      el.onclick = () => {
        if ((touch || /^[69]$/.test(card.v)) && picked !== card) { picked = card; return render(); }
        if (ok) { picked = null; play(mine, card); }
      };
    }
    fan();
    slide(before);
    if (thrown) {
      const top1 = pile.lastElementChild;
      if (top1 && !still()) toss(thrown.card, thrown.from, top1);
      thrown = null;
    }
    if (!over && picked && /^[69]$/.test(picked.v) && mine.includes(picked)) {
      button(`Flip to ${picked.v === '6' ? 9 : 6}`, () => { picked.v = picked.v === '6' ? '9' : '6'; render(); });
    }
    button('Sort', () => { mine.sort((a, b) => (a.c ?? 4) - (b.c ?? 4) || a.v.localeCompare(b.v)); render(); });
    button('Shuffle', () => { mine.sort(() => Math.random() - .5); render(); });
    if (over) button('Play again', start);
    else if (unoTimer) button('UNO!', () => { clearTimeout(unoTimer); unoTimer = 0; snap(); next(); });
    else if (picking) COLORS.forEach((name, c) => button(name, () => { picking = false; color = c; next(); }));
    else if (free && drawn) button('Pass', () => { turn = 'mimi'; next(); });
    else if (free) button(stack ? `Take ${stack}` : 'Draw', takeMine);
  }

  // same fan math as tfp-fan.js
  function fan() {
    const cards = [...hand.children], n = cards.length;
    if (!n) return grip();
    const w = cards[0].offsetWidth, room = hand.clientWidth - 36;
    const step = n > 1 ? Math.min(w + 6, (room - w) / (n - 1)) : w;
    hand.style.setProperty('--overlap', step - w + 'px');
    const mid = (n - 1) / 2, turn = Math.min(4, 34 / n);
    cards.forEach((c, i) => {
      c.style.rotate = (i - mid) * turn + 'deg';
      c.style.top = (mid ? ((i - mid) / mid) ** 2 : 0) * Math.min(20, n * 2.5) + 'px';
    });
    const base = cards[0].offsetLeft, lean = Math.min(3, 36 / n);
    const moves = cards.map((c, i) => away ? base - c.offsetLeft + i * lean : null);
    cards.forEach((c, i) => {
      c.style.translate = away ? `${moves[i]}px 0` : '';
      if (away) { c.style.rotate = '-7deg'; c.style.top = '6px'; }
    });
    grip();
  }
  function grip() {
    const first = hand.firstElementChild, last = hand.lastElementChild;
    const w = Math.min(160, innerWidth * .36), middle = hand.offsetLeft + hand.clientWidth / 2;
    gloves.forEach((img, k) => {
      const card = k ? last : first;
      img.hidden = !card || !img.naturalWidth;
      if (img.hidden) return;
      const x = hand.offsetLeft + card.offsetLeft;
      const px = k ? Math.max(x + card.offsetWidth - 14, middle + 45) : Math.min(x + 14, middle - 45);
      const py = hand.offsetTop + card.offsetTop + card.offsetHeight - 8;
      img.style.width = w + 'px';
      img.style.left = px - w * .5 + 'px';
      img.style.top = py - w * img.naturalHeight / img.naturalWidth * .52 + 'px';
    });
  }
  hand.onpointerdown = e => { touch = e.pointerType === 'touch'; };
  addEventListener('resize', () => { if (dialog.open) fan(); });

  function takeMine() {
    const n = stack || 1;
    reach(n);
    const landing = still() ? 0 : Date.now() + 850;
    const had = mine.length;
    if (stack) {
      for (; stack; stack--) mine.push(newCard());
      turn = 'mimi';
    } else {
      const card = newCard();
      mine.push(card);
      if (fits(card)) drawn = card; else turn = 'mimi';
    }
    if (landing) mine.slice(had).forEach((card, i) => { card.born = landing + i * 90; });
    next();
  }

  function play(from, card) {
    const me = from === mine;
    const source = me ? [...hand.children].find(e => e.card === card) : sprite;
    if (source) {
      const [x, y] = centre(source);
      thrown = { card, from: [x, me ? y : y + source.offsetHeight * .15] };
    }
    if (me) slap();
    from.splice(from.indexOf(card), 1);
    top = card;
    stacked = [...stacked.slice(-5), [card, rand(29) - 14]];
    drawn = null;
    if (card.c !== null) color = card.c;
    if (!from.length) { over = true; say(me ? 'lose' : 'win'); if (me) cheer(); return render(); }
    if (card.v[0] === '+') stack += +card.v.slice(1);
    const again = !stack && (card.v === '⊘' || card.v === '⇄');
    if (!again) turn = me ? 'mimi' : 'me';
    if (!me) say(from.length === 1 ? 'uno' : again ? 'skip' : card.v[0] === '+' ? 'plus' : 'play');
    else if (card.v[0] === '+') say('hit');
    if (card.c === null) {
      if (me) { picking = true; return render(); }
      color = favourite();
      words.textContent += ` I pick ${COLORS[color]}.`;
    }
    if (me && from.length === 1) {
      say('yourUno');
      unoTimer = setTimeout(() => { unoTimer = 0; fly(true, 2); mine.push(newCard(), newCard()); say('miss'); next(); }, 1500);
      return render();
    }
    next();
  }

  // the color she holds most
  function favourite() {
    const n = [0, 0, 0, 0];
    for (const card of hers) if (card.c !== null) n[card.c]++;
    return n.indexOf(Math.max(...n));
  }

  // intermediate: keeps wilds, attacks when you are low, sometimes plays loosely
  function mimiMove() {
    const legal = hers.filter(fits);
    if (!legal.length) {
      if (stack) { fly(false, stack); for (; stack; stack--) hers.push(newCard()); say('hit'); }
      else {
        const card = newCard();
        fly(false, 1);
        hers.push(card);
        if (fits(card)) return play(hers, card);
        say('draw');
      }
      turn = 'me';
      return next();
    }
    const best = favourite();
    const score = card => (card.c === null ? -5 : 0) + (card.c === best ? 2 : 0) + (mine.length <= 3 && /^[+⊘⇄]/.test(card.v) ? 8 : 0);
    legal.sort((a, b) => score(b) - score(a));
    play(hers, Math.random() < .2 ? legal[rand(legal.length)] : legal[0]);
  }

  function next() {
    clearTimeout(timer);
    render();
    if (!over && turn === 'mimi') timer = setTimeout(mimiMove, 1100);
  }

  function start() {
    clearTimeout(timer); clearTimeout(unoTimer);
    mine = Array.from({ length: 7 }, newCard);
    hers = Array.from({ length: 7 }, newCard);
    color = rand(4);
    top = { v: String(rand(10)), c: color };
    stacked = [[top, 0]];
    stack = 0; thrown = null; away = 0; bottom.classList.remove('away'); hand.replaceChildren(); turn = 'me'; drawn = null; over = false; picking = false; unoTimer = 0; picked = null;
    say('start');
    render();
  }

  window.TFPMimiCards = {
    open(folder = '', onClose) {
      dir = folder; done = onClose;
      if (!dialog.isConnected) document.body.append(dialog);
      if (!dialog.open) dialog.showModal();
      // borrow the art of her room, so the table sits at her own counter
      const room = document.querySelector('#kbar .stage');
      const art = room && getComputedStyle(room).backgroundImage;
      scene.style.backgroundImage = art && art !== 'none' ? art : '';
      counter.style.backgroundImage = scene.style.backgroundImage;
      front.hidden = false;
      front.src = 'tfp-bar-front.webp?v=3';
      start();
    }
  };
})();
