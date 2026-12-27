// Gallery Booth. Unlocks live in their own key, so dying in game never wipes them.
(() => {
  const KEY = 'tfp-gallery';
  let got = { akira: [], mimi: [], counter: false, best: 1, clear: false, seen: [] };
  try { Object.assign(got, JSON.parse(localStorage.getItem(KEY))); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch {} };
  const unlock = (list, name) => { if (name && !list.includes(name)) { list.push(name); save(); } };

  // remember every face the player actually sees
  const watch = (img, list, re) => img && new MutationObserver(() => unlock(list, img.getAttribute('src')?.match(re)?.[1]))
    .observe(img, { attributeFilter: ['src'] });
  watch($('sprite'), got.akira, /tfp-akira-(\w+)\.webp/);
  watch($('mimi'), got.mimi, /mimi-expressions\/(\w+)\.webp/);
  new MutationObserver(() => { if ($('hall').hidden && !got.counter) { got.counter = true; save(); } })
    .observe($('hall'), { attributeFilter: ['hidden'] });
  // the win screen after level 20
  new MutationObserver(() => {
    if ($('ask').querySelector('[aria-label="20 of 20 levels cleared"]')) { got.clear = true; got.best = 20; save(); }
  }).observe($('ask'), { childList: true, subtree: true });

  // moments that unlock episodes
  new MutationObserver(() => { if ($('say').textContent.includes('never have to let you go')) unlock(got.seen, 'devour'); })
    .observe($('say'), { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => {
    const c = $('cut');
    if (c) unlock(got.seen, c.classList.contains('vn') ? '911' : '777');
  }).observe(document.body, { childList: true });

  const AKIRA = [...new Set([...Object.values(MOODS).flat(), ...Object.keys(FACES)])];
  const MIMI = ['neutral', 'happy', 'cheer', 'content', 'wink', 'excited', 'wondering', 'curious', 'thinking', 'drinking', 'sleepy',
    'shy', 'flustered', 'surprised', 'suspicious', 'scared', 'annoyed', 'grumpy', 'crying'];
  const nice = n => n.replace(/_/g, ' ');

  const d = document.body.appendChild(document.createElement('dialog'));
  d.id = 'gal';
  d.setAttribute('aria-label', 'Gallery Booth');
  d.innerHTML = '<header><h2>Gallery Booth</h2><button type="button" data-back>Back</button><button type="button" data-close aria-label="Close"></button></header><nav></nav><section></section><figure hidden><img alt=""><figcaption></figcaption><button type="button" data-step="-1" aria-label="Previous"></button><button type="button" data-step="1" aria-label="Next"></button></figure><article hidden></article>';
  const [nav, body, big] = ['nav', 'section', 'figure'].map(s => d.querySelector(s));

  function tile(open, name, src, hint) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'shot' + (open ? '' : ' locked');
    if (open) {
      const img = Object.assign(document.createElement('img'), { src, alt: '', loading: 'lazy' });
      b.append(img, Object.assign(document.createElement('span'), { textContent: nice(name) }));
      b.onclick = () => view(b);
    } else { // no image at all, so nothing gets spoiled
      b.append(Object.assign(document.createElement('b'), { textContent: '???' }), Object.assign(document.createElement('span'), { textContent: hint }));
      b.disabled = true;
    }
    return b;
  }
  const count = (list, all) => `${all.filter(n => list.includes(n)).length} / ${all.length} found`;
  const note = text => Object.assign(document.createElement('p'), { textContent: text });

  const TABS = {
    Akira: () => [note(count(got.akira, AKIRA)), ...AKIRA.map(n => tile(got.akira.includes(n), n, `tfp-akira-${n}.webp?v=2`, 'Keep playing'))],
    Mimi: () => [note(count(got.mimi, MIMI)), ...MIMI.map(n => tile(got.mimi.includes(n), n, `mimi-expressions/${n}.webp?v=5`, 'Visit her bar'))],
    Scenes: () => [
      tile(true, 'The hall', 'tfp-hall.webp'),
      tile(got.counter, 'Her counter', 'tfp-counter.webp', 'Visit the counter')
    ],
    Music: () => [
      note('The Fallen Prosperity: original OST'),
      Object.assign(document.createElement('audio'), { controls: true, loop: true, src: 'tfp-ost.mp3?v=10' }),
      note('??? (locked)')
    ],
    Endings: () => [
      note(`Highest level reached: ${got.best} of 20`),
      note(got.clear ? 'All 20 levels survived.' : '??? Survive all 20 levels.'),
      note('??? Something waits at her bar.')
    ]
  };

  // full screen viewer: arrows step through what you have unlocked
  let open = null;
  function view(b) {
    open = b;
    big.querySelector('img').src = b.querySelector('img').src;
    big.querySelector('figcaption').textContent = b.querySelector('span').textContent;
    big.hidden = false;
  }
  function step(n) {
    const all = [...body.querySelectorAll('.shot:not(.locked)')];
    view(all[(all.indexOf(open) + n + all.length) % all.length]);
  }
  big.querySelectorAll('[data-step]').forEach(b => b.onclick = e => { e.stopPropagation(); step(+b.dataset.step); });
  d.onkeydown = e => {
    if (!big.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
  };

  // ---------- visual novel walkthrough, built like the 911 cutscene, played inside the booth ----------
  const stage = d.querySelector('article');
  const akira = (text, mood) => ['Akira', text, `tfp-akira-${FACE_OF[text] || MOODS[mood][0]}.webp?v=2`];
  const mimi = (text, face) => ['Mimi', text, `mimi-expressions/${face}.webp?v=5`];
  const EPISODES = [
    ['Check-In', () => got.counter, 'Visit the counter', 'smirk', () => INTRO.map(l => akira(l[1], l[2]))],
    ['Counter Talk', () => got.counter, 'Visit the counter', 'dreamy', () => LINES.chat.flat().map(l => akira(l[1], l[2]))],
    ['The Bartender', () => got.mimi.length, 'Visit her bar', 'cheer', () => [
      mimi('Coming, coming! Welcome to my counter, dear Spirit.', 'cheer'),
      mimi('Me? I am just a deer who likes making people feel a bit better.', 'shy'),
      mimi('I mix drinks, I listen, and I worry about everyone. Mostly the last one.', 'content'),
      mimi('I serve Lady Akira. She is... more lonely than she lets on.', 'thinking'),
      mimi('Take care out there. My counter is always warm for you.', 'content')]],
    ['Devoured', () => got.seen.includes('devour'), 'Lose every soul', 'void', () => [...LINES.devour, ...LINES.iceDeath].map(l => akira(l[1], l[2]))],
    ['Jackpot 777', () => got.seen.includes('777'), 'Find the jackpot', 'laugh', () => jackpot],
    ['911', () => got.seen.includes('911'), 'Dial it with cards', 'dots', () => emergency],
    ['Level 15', () => false, 'Not written yet'],
    ['True Ending', () => false, 'Not written yet'],
    ["Mimi's Happy Ending", () => false, 'Not written yet']
  ];
  const button = (textContent, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent, onclick });

  let timers = [], watcher = null;
  // ends whatever is on the stage, including a real cutscene that is mid-play
  function stop() {
    timers.forEach(clearTimeout); timers = [];
    watcher?.disconnect(); watcher = null;
    const c = stage.querySelector('#cut');
    if (c?.dataset.real) {
      const skip = () => c.querySelector('[aria-label=Skip]')?.click();
      if (c.classList.contains('vn')) { skip(); setTimeout(() => { c.querySelector('.vn-choices button')?.click(); setTimeout(skip); }); }
      else c.click();
    }
    stage.replaceChildren();
  }
  const enter = () => { d.dataset.mode = 'play'; body.hidden = true; stage.hidden = false; };

  // the real 777 / 911 code runs, and its screen is moved into the booth
  function replay(fn) {
    stop(); enter();
    const adopt = () => document.querySelectorAll('body > #cut, body > .fx.jackpot').forEach(n => { n.dataset.real = 1; stage.append(n); });
    watcher = new MutationObserver(() => {
      adopt();
      if (!stage.querySelector('#cut')) episodes(); // it finished
    });
    watcher.observe(document.body, { childList: true });
    watcher.observe(stage, { childList: true });
    fn();
    adopt();
  }

  let speed = 24;
  function novel(script) {
    stop(); enter();
    stage.innerHTML = '<div id="cut" class="vn"><div class="vn-bg"></div><img alt="">' +
      '<nav>' + ['Auto', 'Skip', 'Log', 'Settings'].map(n => `<button type="button" aria-label="${n}"></button>`).join('') + '</nav>' +
      '<div class="vn-panel" hidden></div><div class="vn-box"><b class="vn-name"></b><div class="vn-text" aria-live="polite"></div></div></div>';
    const q = x => stage.querySelector(x), cut = q('#cut'), img = q('img'), name = q('.vn-name'), text = q('.vn-text'), panelBox = q('.vn-panel');
    const [autoButton, skipButton, logButton, setButton] = cut.querySelectorAll('nav button');
    let at = 0, auto = false, typing = false;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function finish() {
      clear(); typing = false;
      text.textContent = script[at][1];
      if (auto) later(next, 1400 + script[at][1].length * 30);
    }
    function line() {
      clear(); typing = true;
      const [who, words, src] = script[at];
      img.src = src; name.textContent = who;
      let n = 0;
      (function type() {
        text.textContent = words.slice(0, ++n);
        if (n >= words.length || calm()) finish(); else later(type, speed);
      })();
    }
    function next() { if (at + 1 >= script.length) return episodes(); at++; line(); }
    cut.onclick = () => { if (!panelBox.hidden) return; if (typing) finish(); else next(); };
    const panel = (title, items) => {
      const same = !panelBox.hidden && panelBox.dataset.title === title;
      clear(); typing = false; text.textContent = script[at][1];
      panelBox.hidden = same;
      if (same) return;
      panelBox.dataset.title = title;
      panelBox.replaceChildren(Object.assign(document.createElement('h3'), { textContent: title }), ...items,
        button('Close', () => { panelBox.hidden = true; }));
    };
    panelBox.onclick = e => e.stopPropagation();
    autoButton.setAttribute('aria-pressed', 'false');
    autoButton.onclick = e => { e.stopPropagation(); auto = !auto; autoButton.setAttribute('aria-pressed', auto); if (!typing) finish(); };
    skipButton.onclick = e => { e.stopPropagation(); episodes(); };
    logButton.onclick = e => { e.stopPropagation(); panel('Log', script.slice(0, at + 1).map(([who, words]) => {
      const p = document.createElement('p'), b = document.createElement('b');
      b.textContent = who + ': '; p.append(b, words);
      return p;
    })); };
    setButton.onclick = e => { e.stopPropagation(); panel('Text speed', [['Slow', 45], ['Normal', 24], ['Fast', 8]].map(([label, ms]) =>
      button(label, () => { speed = ms; panelBox.hidden = true; }))); };
    line();
  }

  function mode(name) {
    stop();
    d.dataset.mode = name; stage.hidden = big.hidden = true; body.hidden = false;
  }
  function menu() {
    mode('menu'); body.className = 'list';
    body.replaceChildren(button('Open Gallery', () => { mode('gallery'); show('Akira'); }), button('Open Visual Novels (Walkthrough)', episodes));
  }
  function episodes() {
    mode('vn'); body.className = 'wide';
    body.replaceChildren(...EPISODES.map(([title, open, hint, face, make], i) => {
      const b = button('', () => { const made = make(); if (typeof made === 'function') replay(made); else novel(made); });
      b.className = 'shot' + (open() ? '' : ' locked');
      b.disabled = !open();
      if (open()) {
        const src = title === 'The Bartender' ? `mimi-expressions/${face}.webp?v=5` : `tfp-akira-${face}.webp?v=2`;
        b.append(Object.assign(document.createElement('img'), { src, alt: '' }));
      }
      b.append(Object.assign(document.createElement('span'), { textContent: `Episode ${i + 1}: ${open() ? title : '??? (' + hint + ')'}` }));
      return b;
    }));
  }
  d.querySelector('[data-back]').onclick = () => (d.dataset.mode === 'play' ? episodes() : menu());

  function show(tab) {
    [...nav.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === tab));
    body.className = tab === 'Music' || tab === 'Endings' ? 'list' : tab === 'Scenes' ? 'wide' : '';
    body.replaceChildren(...TABS[tab]());
    body.scrollTop = 0;
  }
  Object.keys(TABS).forEach(t => nav.append(Object.assign(document.createElement('button'), { type: 'button', textContent: t, onclick: () => show(t) })));

  d.querySelector('[data-close]').onclick = () => d.close();
  big.onclick = () => { big.hidden = true; };
  d.onclose = () => { stop(); big.hidden = true; body.replaceChildren(); }; // removing the player stops its music

  $('gallery').onclick = () => {
    got.best = Math.max(got.best, level);
    save();
    ost.pause();
    menu();
    d.showModal();
  };
})();
