// Mimi the Bartender: visual novel at the bar counter
(() => {
  const bar = document.getElementById('kbar');
  if (!bar) return;
  const DIR = 'mimi-expressions/';
  const el = (tag, props, parent) => parent.appendChild(Object.assign(document.createElement(tag), props));
  const pick = a => a[Math.random() * a.length | 0];

  const mimi = el('img', { id: 'mimi', alt: 'Mimi the Bartender', hidden: true }, bar.querySelector('.stage'));
  // Counter items are drawn again on top of her, so she stands behind them
  el('img', { id: 'bar-front', alt: '', src: 'tfp-bar-front.webp?v=3' }, bar.querySelector('.stage'));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let walk = null;
  // Walks in from the right, or away to the right, bobbing with each step
  function stroll(leaving, then) {
    if (walk) walk.cancel();
    walk = null;
    if (still.matches) { if (then) then(); return; }
    const frames = [];
    for (let i = 0; i <= 48; i++) {
      const away = leaving ? i / 48 : 1 - i / 48;
      const step = Math.sin(i / 48 * Math.PI * 6); // six soft steps, only ever dipping down
      frames.push({ left: 63 + away * 52 + '%', transform: `translateY(${Math.abs(step) * 1.4}%) rotate(${step * .7}deg)` });
    }
    walk = mimi.animate(frames, { duration: 2000, easing: 'linear', fill: leaving ? 'forwards' : 'none' });
    if (then) walk.onfinish = then;
  }

  const ui = el('div', { id: 'vn' }, bar);
  const menu = el('nav', { id: 'vn-menu' }, ui);
  const box = el('div', { id: 'vn-box', hidden: true }, ui);
  const who = el('b', { textContent: 'Mimi' }, box);
  const text = el('p', {}, box);
  text.setAttribute('aria-live', 'polite');
  const form = el('form', { id: 'vn-form', hidden: true, autocomplete: 'off' }, ui);
  const input = el('input', { maxLength: 200, placeholder: 'Say something to Mimi...' }, form);
  input.setAttribute('aria-label', 'Message to Mimi');
  el('button', { textContent: 'Send' }, form);
  el('button', { type: 'button', textContent: 'Done', onclick: () => main() }, form);

  const arrow = bar.querySelector('.way.l');

  // bond meter, 1 to 100, saved with her memory
  const meter = el('div', { id: 'mimi-bond', hidden: true, innerHTML: '<img src="tfp-bond-heart.webp" alt=""><div><i></i><span></span></div>' }, bar);
  const bondOf = m => m.bond || 1;
  const addBond = (m, n) => { m.bond = Math.min(100, Math.max(1, bondOf(m) + n)); showBond(m); };
  let lastBond = 1;
  function showBond(m) {
    lastBond = bondOf(m);
    meter.hidden = false;
    meter.querySelector('i').style.width = bondOf(m) * .84 + '%';
    meter.querySelector('span').textContent = `Bond ${bondOf(m)}/100`;
  }
  async function loadBond() {
    const session = await getSession();
    if (session) showBond(await recall(session, 'mimi')); else meter.hidden = true;
  }
  let timer, full = '', after = null, visit = 0, leaving = false, throwing = false;

  const options = list => {
    menu.replaceChildren();
    list.forEach(([label, fn]) => el('button', { type: 'button', textContent: label, onclick: fn }, menu));
  };
  const face = name => {
    const src = DIR + name + '.webp?v=5';
    if (mimi.getAttribute('src') !== src) {
      mimi.src = src;
      if (!mimi.hidden) mimi.animate({ opacity: [.55, 1] }, { duration: 220, easing: 'ease-out' }); // soft face change
    }
    if (mimi.hidden) { mimi.hidden = false; stroll(false); }
  };

  // Typewriter, one sentence per page. A click finishes the page; the next click moves on.
  let pages = [], page = 0;
  function say(mood, line, next) {
    face(mood);
    menu.replaceChildren();
    box.hidden = false;
    pages = line.match(/.+?(?:[.!?]+(?=\s|$)|$)/g).map(t => t.trim());
    page = 0; after = next;
    type();
  }
  function type() {
    clearInterval(timer);
    full = pages[page];
    box.classList.remove('more');
    let i = 0;
    text.textContent = '';
    timer = setInterval(() => {
      text.textContent = full.slice(0, ++i);
      if (i >= full.length) done();
    }, 30);
  }
  function done() {
    clearInterval(timer); timer = null;
    text.textContent = full;
    box.classList.toggle('more', page < pages.length - 1 || !!after);
  }
  box.onclick = () => {
    if (timer) return done();
    if (page < pages.length - 1) { page++; return type(); }
    const next = after;
    after = null;
    box.classList.remove('more');
    if (next) next();
  };
  box.tabIndex = 0;
  box.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); box.click(); } };

  // [label, function]
  function main() {
    arrow.hidden = true; // no leaving mid-conversation
    clearInterval(timer); timer = null; after = null;
    visit++; leaving = throwing = false;
    loadBond();
    if (walk) walk.cancel();
    mimi.hidden = box.hidden = form.hidden = true;
    options([['Call the bartender', call], ['Talk freely', free], ['Actually, nevermind', () => { menu.replaceChildren(); arrow.hidden = false; }]]);
  }

  function call() {
    say(...pick([
      ['cheer', 'Coming, coming! Welcome to my counter, dear Spirit.'],
      ['happy', 'You called? I was hoping you would.'],
      ['wondering', 'Oh! You look tired. Sit, sit. What can I do for you?'],
      ['excited', 'A customer! I mean, you! I polished this glass three times waiting.'],
      ['wink', 'Your usual seat is free. I may have been guarding it.'],
      ['sleepy', 'Mm... I was not napping. I was resting my eyes professionally.']
    ]), service);
  }
  const service = () => options([['Buy a drink', () => drinks()], ['Ask Mimi', ask], ['Play cards', () => playCards()], ['Game wiki', () => say('cheer', 'Wiki time! What should I explain?', wiki)], ['Goodbye', bye]]);
  const bye = () => say(...pick([
    ['content', 'Take care out there. My counter is always warm for you.'],
    ['happy', 'Bye bye! Eat something proper, okay?'],
    ['wink', 'Go on. Win a round for me.']
  ]), () => {
    box.hidden = true;
    leaving = true;
    stroll(true, main);
  });

  // [name, price, mood, line, what it does, why not (empty when you can), effect, icon]
  const DRINKS = [
    ['Special Drink', 50, 'happy', 'My special! All your souls, warm and full again.', 'Refills all your souls.',
      () => losses > 0 ? '' : 'Your souls are already full.', () => { losses = 0; }, 'cross'],
    ['Memory Tea', 50, 'content', 'Memory Tea. Sip slowly... you can almost hear her thinking.', 'The Mind for 3 rounds.',
      () => mind >= 3 ? 'You are still reading her.' : '', () => { mind = 3; }, 'mind'],
    ['Void Soda', 40, 'surprised', 'Void Soda! It fizzes those Ice Pick holes right away.', 'Heals your Ice Pick wounds.',
      () => picks > 0 ? '' : 'You have no Ice Pick wounds.', () => { picks = 0; }, 'boba'],
    ['Rabbit Latte', 45, 'cheer', 'Rabbit Latte! There is a Skip Pass under the saucer. Shh.', 'Comes with 1 Skip Pass.',
      () => '', () => tfpGrant('pass'), 'pass'],
    ['Mystery Drink', 35, 'wink', 'Mystery Drink. No peeking... check what came with it!', 'Comes with a random tool.',
      () => '', () => { const k = pick(Object.keys(TFP_TOOLS)); tfpGrant(k); return TFP_TOOLS[k][0]; }, 'candy']
  ];
  const counterMenu = el('dialog', { id: 'mbar' }, document.body);
  const price = cost => lastBond >= 50 ? Math.round(cost * .8) : cost; // close friends get 20% off
  function drinks(note = '') {
    menu.replaceChildren();
    box.hidden = true;
    const now = visit;
    const head = el('div', { className: 'head' }, counterMenu);
    counterMenu.replaceChildren(head);
    el('h2', { textContent: 'Mimi’s bar' }, head);
    el('b', { textContent: `${coins.toLocaleString()} Soul Coins` }, head);
    const x = el('button', { type: 'button', className: 'x', onclick: () => counterMenu.close() }, head);
    x.setAttribute('aria-label', 'Close');
    el('p', { textContent: note || (lastBond >= 50 ? 'Friend discount: 20% off.' : 'Reach bond 50 for 20% off.') }, counterMenu);
    const list = el('ul', {}, counterMenu);
    let chosen = null;
    DRINKS.forEach(drink => {
      const [name, cost, , , about, why, , icon] = drink;
      const li = el('li', {}, list);
      el('img', { src: window.TFP_ICONS?.[icon] || '', alt: '' }, li);
      el('b', { textContent: name }, li);
      el('small', { textContent: about }, li);
      el('button', { type: 'button', textContent: `Drink ${price(cost)}`, onclick: () => {
        const no = why() || (coins < price(cost) ? 'Not enough Soul Coins.' : '');
        if (no) return drinks(no);
        chosen = drink;
        counterMenu.close();
      } }, li);
    });
    counterMenu.onclose = () => {
      if (now !== visit) return;
      if (!chosen) return say('wondering', 'Maybe later, then?', service);
      serve(chosen);
    };
    if (!counterMenu.open) counterMenu.showModal();
  }
  function serve([name, cost, mood, line, , , effect]) {
    coins -= price(cost);
    const got = effect();
    if (started) render();
    const full = typeof got === 'string' ? `${line} You got a ${got}!` : line;
    note(`(I bought your ${name})`, full).then(loadBond); // a drink also warms the bond
    say(mood, full, service);
    if (!still.matches) mimi.animate({ scale: ['1 1', '1.03 .96', '.99 1.02', '1 1'] }, { duration: 500, easing: 'ease-out' });
  }

  const TOPICS = {
    'About you': [
      ['drinking', 'I taste-test everything. For safety. Mostly for safety.'],
      ['sleepy', 'Deer are early risers. Nobody told me that, so I nap.'],
      ['curious', 'My ears? Yes, they are real. No, you may not pull them.'],
      ['shy', 'Me? I am just a deer who likes making people feel a bit better.'],
      ['content', 'I mix drinks, I listen, and I worry about everyone. Mostly the last one.'],
      ['happy', 'My favorite sound is someone sighing happily after the first sip.']
    ],
    'About Lady Akira': [
      ['content', 'Under all that drama, she likes being asked how her day was.'],
      ['scared', 'When the lights flicker, do not ask her about her wings.'],
      ['thinking', 'I serve Lady Akira. She is... more lonely than she lets on.'],
      ['suspicious', 'Watch her hands when she smiles. That is all I will say.'],
      ['flustered', 'You want me to gossip about my Lady? Absolutely not! ...Later, maybe.']
    ],
    'Card tips': [
      ['suspicious', 'If she suddenly goes quiet, she is probably holding something nasty.'],
      ['cheer', 'Do not forget to shout UNO! I will be cheering from here.'],
      ['thinking', 'Do not spend your wild cards too early. Save one for trouble.'],
      ['wink', 'Count her cards. When she runs low, hit her with a draw card.'],
      ['wondering', 'Keep more than one color in hand if you can. It gives you choices.']
    ],
    'You look cute': [
      ['excited', 'Really?! I brushed my hair for an hour. I mean, five minutes.'],
      ['flustered', 'W-what?! You cannot just say that while I am holding glassware!'],
      ['shy', '...Thank you. I will pretend my ears are not twitching.']
    ],
    'Tease her': [
      ['surprised', 'My ears are not too big! They are exactly the right size!'],
      ['annoyed', 'Hmph. Keep that up and your drink gets no straw.'],
      ['grumpy', 'I am not talking to you for three whole seconds.'],
      ['crying', 'Was that... really what you think? Waaah!']
    ]
  };
  // Mimi's wiki: fixed pages, so they are exact and work without the AI
  const WIKI = {
    'How to win': 'Empty your hand first, or push Akira up to the hand limit. Match the color or the number. Cards with no color go any time. And 6 counts as 9!',
    'Special cards': 'Skip and reverse give you another turn. Plus cards stack, so answer with an attack, skip or reverse, or take it all. SWAP trades hands. REFRESH rerolls one hand. COLOR changes the color.',
    'UNO and draw pile': 'Down to one card? Shout UNO within one second, or draw two. When the draw pile is empty, the button says Spin. Seven placed cards restock it.',
    'Levels and souls': 'There are twenty levels, and later ones need more wins. You have three souls, refilled by each win. Lose all three and you go back to level one, unless a Revival Cross saves you.',
    'Shop items': 'Ice Pick costs 40 and gives you five new cards, but the third in one round kills you! The Eye costs 25 and shows her hand. The Mind costs 30 and shows her next move. Revival Cross costs 100.'
  };
  WIKI['My drinks'] = 'Special Drink refills souls. Memory Tea gives you The Mind. Void Soda heals Ice Pick wounds. Rabbit Latte has a Skip Pass. Mystery Drink has a random tool.';
  function playCards() {
    menu.replaceChildren();
    box.hidden = true;
    const start = () => window.TFPMimiCards.open(DIR, () => say('happy', 'That was fun! Come practice with me anytime.', service));
    if (window.TFPMimiCards) return start();
    el('link', { rel: 'stylesheet', href: 'tfp-mimi-cards.css?v=2' }, document.head);
    el('script', { src: 'tfp-mimi-cards.js?v=2', onload: start, onerror: () => say('scared', 'I cannot find tfp-mimi-cards.js. Is it in the game folder?', service) }, document.head);
  }
  // loads the guide files by itself if the HTML does not have them
  function openGuide() {
    if (window.TFPWiki) return window.TFPWiki.open();
    if (!document.querySelector('link[href*="tfp-wiki.css"]')) el('link', { rel: 'stylesheet', href: 'tfp-wiki.css' }, document.head);
    el('script', { src: 'tfp-wiki.js', onload: () => window.TFPWiki.open(), onerror: () => say('scared', 'I cannot find tfp-wiki.js. Is it in the game folder?', wiki) }, document.head);
  }
  const wiki = () => options([
    ['Card guide', () => { openGuide(); wiki(); }],
    ...Object.entries(WIKI).map(([title, line]) => [title, () => say('happy', line, wiki)]),
    ['Back', service]
  ]);

  function ask() {
    say('neutral', 'You can ask me anything. Well, almost.', () => options([
      ...Object.keys(TOPICS).map(t => [t, () => say(...pick(TOPICS[t]), ask)]),
      ['Back', service]
    ]));
  }

  // AI replies come from the spectra-chat Edge Function (mode 'mimi'). sb and getSession live in tfp-ai.js.
  let waiting = false; // what she remembers is saved in this browser, per account
  function free() {
    say('wondering', 'I am listening. Tell me anything.');
    form.hidden = false;
    input.focus();
  }
  form.onsubmit = async e => {
    e.preventDefault();
    const message = input.value.trim();
    if (!message || waiting) return;
    if (!sb) return say('neutral', '(Check the Supabase URL and anon key in tfp-config.js.)');
    waiting = true;
    const now = visit;
    const gone = () => now !== visit || bar.hidden; // Done, a chair, or leaving the counter
    try {
      const session = await getSession();
      if (gone()) return;
      if (!session) return say('neutral', '(Log in to SPECSOFT first, then come back.)');
      await noting;
      const mem = await recall(session, 'mimi');
      if (gone()) return;
      input.value = '';
      say('thinking', 'Mimi is listening...');
      let status = 0, data = null;
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/spectra-chat`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'mimi', message, history: mem.log.slice(-16), memories: [...memoriesFor(mem, message), ...chairFact(mem), `Your bond with the player is ${bondOf(mem)} out of 100. Low means polite and shy, high means close and comfortable.`] }),
          signal: AbortSignal.timeout(30000)
        });
        status = res.status;
        data = await res.json();
      } catch (err) { console.log('Mimi chat failed:', status, err); }
      if (gone()) return;
      if (!data?.text) {
        input.value = message;
        console.log('Mimi chat: status', status, data);
        const why = status === 0 ? 'Could not reach spectra-chat. Check the URL.'
          : status === 401 ? 'Login expired. Log in to SPECSOFT again.'
          : status === 404 ? 'No function called spectra-chat at that URL.'
          : status === 429 ? 'Too fast. Wait a minute.'
          : data && 'text' in data ? 'The model gave no reply. Try again.'
          : 'spectra-chat has no mimi mode yet. Redeploy index.ts.';
        return say('neutral', `(${why})`);
      }
      // safety replies are never remembered
      if (!data.care) {
        mem.log = [...mem.log, { r: 'you', t: message }, { r: 'mimi', t: data.text }].slice(-200);
        if (FACT.test(message)) mem.facts = [...mem.facts, message].slice(-40);
        mem.when = Date.now();
        const sweet = ['happy', 'excited', 'content', 'shy', 'flustered', 'cheer', 'wink'];
        const upset = ['annoyed', 'crying', 'scared', 'grumpy'];
        addBond(mem, sweet.includes(data.mood) ? 2 : upset.includes(data.mood) ? -2 : 1);
        await remember(session, mem, 'mimi');
      }
      say(data.mood || 'neutral', data.text);
      act(mimi, data.action, data.emote);
    } finally { waiting = false; }
  };

  // ---------- meme mode only: yeet a chair at Mimi (and regret it) ----------
  const stool = '<img src="tfp-stool.png" alt="">';
  const yeetBtn = el('button', { id: 'yeet-mimi', type: 'button', hidden: true, innerHTML: stool + '<b></b>' }, bar);
  yeetBtn.setAttribute('aria-label', 'Yeet a chair at Mimi');
  yeetBtn.title = 'Yeet a chair at Mimi';
  const HITS = [
    ['crying', 'Why...? I was just about to make you something warm...'],
    ['scared', 'Did I do something wrong? Please tell me. I will fix it, I promise.'],
    ['crying', 'I polished that chair for you. So you would have a nice place to sit.'],
    ['content', 'It is okay. If throwing it makes your day better... I can take it.'],
    ['crying', 'I even carved a tiny heart under that one. You will never see it now.'],
    ['shy', 'I thought we were friends. Were we not friends?'],
    ['neutral', 'That makes a lot of chairs. I will just stand for the rest of my shift.']
  ];
  let count = 0, readyAt = 0;
  setInterval(() => {
    yeetBtn.hidden = bar.hidden || !SET.memes;
    const left = Math.ceil((readyAt - Date.now()) / 1000);
    yeetBtn.lastChild.textContent = left > 0 ? left : '';
    yeetBtn.classList.toggle('cooling', left > 0);
  }, 250);

  // saves a button moment (chair, sorry) so the AI knows it happened
  let noting = Promise.resolve(); // one save at a time, so none gets overwritten
  const note = (...a) => noting = noting.then(() => saveNote(...a)).catch(e => console.log('Mimi note failed:', e));
  async function saveNote(did, line, chair) {
    const session = await getSession();
    if (!session) return;
    const mem = await recall(session, 'mimi');
    mem.log = [...mem.log, { r: 'you', t: did }, { r: 'mimi', t: line }].slice(-200);
    if (chair) { mem.chairs = (mem.chairs || 0) + 1; mem.chairAt = Date.now(); }
    mem.when = Date.now();
    addBond(mem, chair ? -5 : 1);
    await remember(session, mem, 'mimi');
  }
  const chairFact = m => m.chairs
    ? [`The player (not anyone else) has thrown a chair at you, Mimi, ${m.chairs} time(s). The last one was ${Math.round((Date.now() - m.chairAt) / 60000)} minute(s) ago.`]
    : [];

  const guilt = () => options([
    ['Say sorry', () => {
      const line = 'You mean it? ...Okay. I forgive you. I already made your tea.';
      note('(I said sorry for the chair)', line);
      say('shy', line, service);
    }],
    ['Stay silent', () => say('crying', 'I see... I will just sweep up the pieces, then.', service)]
  ]);

  function thud() {
    if (!SET.meme) return;
    const a = new Audio('tfp-meme-chair.mp3');
    a.volume = SET.meme / 100;
    a.onerror = () => beep(90, .35, 'sawtooth');
    a.play().catch(() => {});
  }

  // same break-apart as Akira's stool: [shape, fly x, fly y, spin]
  const PIECES = [
    ['polygon(0 0,55% 0,45% 33%,0 33%)', -190, -90, -420], ['polygon(55% 0,100% 0,100% 33%,45% 33%)', 200, -130, 380],
    ['polygon(0 33%,42% 33%,36% 68%,0 68%)', -230, 20, -600], ['polygon(42% 33%,62% 33%,66% 68%,36% 68%)', 30, -190, 260],
    ['polygon(62% 33%,100% 33%,100% 68%,66% 68%)', 230, -10, 560], ['polygon(0 68%,50% 68%,44% 100%,0 100%)', -140, 110, -300],
    ['polygon(50% 68%,100% 68%,100% 100%,44% 100%)', 150, 130, 340]
  ];
  function smash(x, y) {
    const boom = el('div', { className: 'boom' }, document.body);
    boom.style.left = x + 'px'; boom.style.top = y + 'px';
    const fx = (className, frames, ms) => el('div', { className }, boom).animate(frames, { duration: ms, easing: 'ease-out', fill: 'forwards' });
    fx('flash', [{ scale: .2, opacity: 1 }, { scale: 2.4, opacity: 0 }], 350);
    fx('ring', [{ scale: .1, opacity: 1 }, { scale: 3.2, opacity: 0 }], 600);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, far = 70 + Math.random() * 170;
      const dx = Math.cos(a) * far, dy = Math.sin(a) * far;
      fx(i % 3 ? 'splinter' : 'dust', [{ translate: '0 0', rotate: '0deg', opacity: 1 },
        { translate: `${dx}px ${dy}px`, rotate: a * 200 + 'deg', opacity: 1, offset: .5 },
        { translate: `${dx * 1.2}px ${dy + 130}px`, rotate: a * 320 + 'deg', opacity: 0 }], 800 + Math.random() * 600);
    }
    for (const [shape, dx, dy, spin] of PIECES) {
      const part = el('div', { className: 'piece', innerHTML: stool }, boom);
      part.style.clipPath = shape;
      part.animate([{ translate: '0 0', rotate: '0deg' },
        { translate: `${dx}px ${dy}px`, rotate: spin * .5 + 'deg', offset: .35, easing: 'ease-in' },
        { translate: `${dx * 1.5}px 80vh`, rotate: spin + 'deg' }], { duration: 1500, easing: 'ease-out', fill: 'forwards' });
    }
    setTimeout(() => boom.remove(), 1700);
    bar.animate([0, -20, 18, -13, 9, -5, 0].map((n, i) => ({ translate: `${n}px ${i % 2 ? -n / 2 : n / 3}px` })), 500);
  }

  yeetBtn.onclick = async () => {
    if (!SET.memes || throwing || leaving || Date.now() < readyAt) return;
    throwing = true;
    readyAt = Date.now() + 30000;
    if (mimi.hidden) face('surprised');
    if (walk) walk.cancel();
    clearInterval(timer); timer = null; after = null;
    const now = ++visit;
    menu.replaceChildren();
    box.hidden = form.hidden = true;
    face('scared');
    if (!calm()) {
      const r = mimi.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height * .4;
      const chair = el('div', { className: 'flying-chair', innerHTML: stool }, document.body);
      await chair.animate([
        { left: innerWidth / 2 - 45 + 'px', top: innerHeight + 'px', scale: 3, rotate: '0deg' },
        { left: x - 45 + 'px', top: y - 60 + 'px', scale: 1, rotate: '720deg' }
      ], { duration: 800, easing: 'ease-in', fill: 'forwards' }).finished;
      chair.remove();
      if (now !== visit) return;
      smash(x, y);
      mimi.animate({ rotate: ['0deg', '-9deg', '6deg', '-3deg', '0deg'] }, { duration: 700 });
    }
    thud();
    throwing = false;
    const [mood, line] = HITS[Math.min(count++ % HITS.length, HITS.length - 1)];
    note('(I just threw a chair at you)', line, true);
    say(mood, line, guilt);
    act(mimi, null, 'shock');
  };

  // Reset each time the counter is opened
  new MutationObserver(() => { if (!bar.hidden) main(); }).observe(bar, { attributeFilter: ['hidden'] });
})();
