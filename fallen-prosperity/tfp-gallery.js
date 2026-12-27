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

  // stories and cutscenes use the full-body art: every face name maps to one of the poses
  const POSES = {
    akira: { fallback: 'smirk', smirk: 'smirk', grin: 'grin', wink: 'wink wink_laugh', reach: 'reach offering_hand yandere obsessed',
      giggle: 'giggle dreamy', laugh: 'laugh hide', joyful: 'joyful sleep', stare: 'stare bored dots angry dark_stare menace void',
      shock: 'shock', cry: 'scared', shy: 'shy flustered', glance: 'confused' },
    mimi: { fallback: 'neutral', happy: 'happy cheer excited wink content', shy: 'shy flustered surprised scared',
      annoyed: 'annoyed suspicious', grumpy: 'grumpy', crying: 'crying' }
  };
  function fullBody() {
    const img = document.querySelector('#cut img');
    const m = img?.getAttribute('src')?.match(/(?:tfp-(akira)-|(mimi)-expressions\/)(\w+)\.webp/);
    if (!m) return;
    const who = m[1] || m[2], { fallback, ...poses } = POSES[who];
    const pose = Object.keys(poses).find(k => poses[k].split(' ').includes(m[3])) || fallback;
    img.src = `tfp-full-${who}-${pose}.webp?v=1`;
  }
  new MutationObserver(fullBody).observe(document.body, { childList: true, subtree: true, attributeFilter: ['src'] });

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
  // Episode 1: narration only. A line is ['', text, null, scene]; a scene stays until another line changes it
  const N = (text, scene) => ['', text, null, scene];
  // Xandra, your boss: poses are crossed, cold, facepalm, snap
  const X = (text, pose, scene) => ['Xandra', text, `tfp-full-xandra-${pose}.webp?v=1`, scene];
  // what you say while she stays on screen
  const Y = (text, pose) => ['You', text, `tfp-full-xandra-${pose}.webp?v=1`];
  const PROLOGUE = () => [
    N('6:00 AM. The alarm goes off. You bargain with it for five more minutes, and lose.', 'morning'),
    N('Cold water. Yesterday’s shirt. Coffee that tastes like nothing.'),
    N('Your head feels heavy. Probably just sleep, you tell yourself.'),
    N('The commute is the same as always. Same faces, same noise, same you.', 'street'),
    N('Work. Emails, errands, smile, nod, repeat.', 'office'),
    N('By noon the screen is swimming. Your skin is hot. Your hands are cold.'),
    N('Heels. Sharp, even steps. They stop right behind your chair.'),
    X('We need to talk.', 'crossed'),
    X('Meeting room. Now.', 'cold'),
    X('Sit.', 'cold', 'meeting'),
    X('Three late reports. Two missed calls. And this morning you stared at a blank screen for an hour.', 'crossed'),
    X('I covered for you on Monday. I covered for you yesterday.', 'facepalm'),
    X('Are you even listening to me?!', 'snap'),
    X('...Restructuring. Difficult decision. Effective today.', 'cold'),
    N('Your whole job fits in one small box. It is lighter than it should be.'),
    N('It starts raining halfway home. Of course it does.', 'rain'),
    N('You drop the box by the door and fall onto the couch without changing.', 'room'),
    N('Thirty-nine point something. The number stops making sense.'),
    N('Bills. Rent. What you will tell people. The thoughts go around and around...'),
    N('...until they go quiet, and you doze off.', 'dark'),
    N('...', 'dark'),
    N('Something is off. The rain has stopped. All of it, at once.'),
    N('KNOCK.', 'knock'),
    N('KNOCK.  KNOCK.', 'knock'),
    N('Nobody visits you. Not this late.'),
    N('You slowly open your eyes and—', 'eyes'),
    N('TO BE CONTINUED', 'black')
  ];

  // Episode 2. C is Old Man Crane (no art yet), P is you, pick() is a choice written in place
  const C = (text, scene) => ['Old Man Crane', text, null, scene];
  const P = text => ['You', text, null];
  const pick = (...options) => ({ options: options.map(([label, ...replies]) => label[0] === '“' ? [label, P(label), ...replies] : [label, ...replies]) });
  const INVITATION = () => [
    N('BANG. BANG. BANG.', 'knock'),
    C('Open the damn door. I can hear you breathing.'),
    N('Your eyes open. The room tilts. The fever has not moved an inch.', 'eyes'),
    N('BANG BANG BANG.', 'knock'),
    C('Don’t you play dead on me. Dead people don’t leave the lights on!'),
    N('You drag yourself up and open the door. It is raining again.', 'door'),
    N('Old Man Crane. Slippers, stained undershirt, and the notebook where he writes down every debt.'),
    C('Where is my payment? Where is my rent?'),
    C('Two months. TWO. I’ve seen mold pay more attention to this apartment than you.'),
    pick(['“Good evening, Mr. Crane.”', C('Don’t “good evening” me. It stopped being good when you stopped paying.')],
      ['“Do you know what time it is?”', C('Yeah. It’s rent o’clock, you mouthy little freeloader.')]),
    P('I got fired today.'),
    N('He stares at you. For one second you think he might be kind.'),
    C('Fired. FIRED? Oh, for fuck’s sake.'),
    C('Of course you did. Look at you. I wouldn’t hire you to hold a door shut.'),
    C('And what do I do with that, huh? Pay the water bill with your sad little story?'),
    C('I’ve got a roof to patch and pills that cost more than your whole damn couch.'),
    pick(['“Give me until Friday.”', C('You said that last Friday. I wrote it down. Page nine.')],
      ['“Take half from my final pay.”', C('Half. When? I want a date, in writing, signed. Your word is worth shit to me.')],
      ['“You can’t just throw me out.”', C('No, I can’t. There’s a process, smartass. Written notice. I start it tomorrow.')]),
    C('And don’t cry. Crying isn’t currency.'),
    N('Your throat burns. You hate that your eyes are stinging anyway.'),
    pick(['Snap back.', P('I’m sick, I’m broke, and you’re enjoying this.'), C('Enjoying it? I’m sixty-eight and climbing stairs for money that’s already mine. Piss off.')],
      ['Swallow it.', N('You nod. Every word he says goes somewhere deep and stays there.'), C('Good. Nodding’s free. Rent isn’t.')]),
    N('Your knees give. You catch the door frame.'),
    C('...Shit. You look like death.'),
    N('For a moment the anger drains out of his face, and he is only tired.'),
    C('Seven days. The full amount, or you get the written notice.'),
    C('Drink some water. A corpse can’t pay me.'),
    N('His slippers slap down the stairs. You shut the door and slide to the floor.', 'room'),
    N('Seven days. No job. You count your money twice. It does not grow.'),
    N('Something brushes your hand. A black envelope, lying on your side of the door.'),
    N('That was not there before. Nobody slid it under. You were sitting right here.'),
    N('The card inside is warm. “Debts can be settled. You are invited.”'),
    N('Under it, in fresh ink: your name. And the number of days Crane gave you.'),
    pick(['Tear it up.', N('You rip it in half. When you look down, it is whole again.')],
      ['Keep it.', N('You hold it to your chest. It feels like it is breathing.')]),
    N('On the back is an address. Three streets away. You have never seen it.'),
    N('You should sleep. You should call someone. Instead, you put on your shoes.'),
    N('The rain has quit again. Only puddles are left to remember it.', 'walk'),
    N('Every shop is closed. The names on the signs are all slightly wrong.'),
    N('The card grows warmer with each step, like it is pleased with you.'),
    N('One door at the end of the street is lit violet.'),
    N('It opens before you can touch it.', 'hall'),
    [...akira('You’re late.', 'CHECK'), 'hall'],
    N('TO BE CONTINUED', 'black')
  ];

  const EPISODES = [
    ['An Ordinary Day', () => true, '', '', PROLOGUE],
    ['The Invitation', () => true, '', '', INVITATION],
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

  // player choices: [after which line (-1 = the end), [[what you say, ...replies]]]
  const A = (text, mood) => akira(text, mood), M = (text, face) => mimi(text, face);
  const CHOICES = {
    'An Ordinary Day': [[2, [
      ['Take medicine first.', N('You check the drawer. Empty. Later, then.')],
      ['No time. Just go.', N('You will deal with it later. You always do.')]]],
      [9, [
      ['“I’m sick. I can barely stand.”', Y('I’m sick. I can barely stand.', 'crossed'), X('Then you should have said something a week ago.', 'facepalm')],
      ['“I’ve given this place everything.”', Y('I’ve given this place everything.', 'cold'), X('Everything? Then why am I the one cleaning it up?', 'snap')],
      ['Stay quiet.', Y('...', 'cold'), X('Nothing? You won’t even argue with me?', 'facepalm')]]],
      [13, [
      ['“Did I do something wrong?”', Y('Did I do something wrong?', 'cold'), X('...It’s not about you.', 'facepalm'), N('Somehow that is worse.')],
      ['“Say it to my face, Xandra.”', Y('Say it to my face, Xandra.', 'crossed'), X('Fine. You’re done here.', 'snap'), X('...Go home. You look awful.', 'facepalm')]]],
      [24, [
      ['“Who is it?”', N('No answer. Only the knock, waiting for you.')],
      ['Pretend to be asleep.', N('“I can hear you breathing in there,” a voice growls.')]]]],
    'Check-In': [[0, [
      ['I came to see you.', A('...Say that again. Slower. I want to keep it.', 'HEART')],
      ['I came to win.', A('Cute. Bring that confidence to the table, sweetie.', 'CHECK')],
      ['I am just lost.', A('Lost things belong to whoever finds them. Hi.', 'GLEE')]]],
      [-1, [
      ['Deal the cards.', A('Gladly. Try not to stare at me while you lose.', 'CHECK')],
      ['Can I leave after this?', A('You can ask. Asking is free.', 'X')]]]],
    'Counter Talk': [[1, [
      ['I can stay a while.', A('A while. I will stretch that word as far as it goes.', 'HEART')],
      ['The door looks nice too.', A('The door is not nice. The door lies.', 'X')]]],
      [10, [
      ['Violet.', A('Good answer. You may keep your fingers.', 'GLEE')],
      ['Anything but violet.', A('Wrong. Try again in your heart.', 'OW')]]]],
    'The Bartender': [[0, [
      ['Something sweet, please.', M('Sweet it is! You look like you need it.', 'happy')],
      ['Do you ever rest?', M('Rest? Um... if I rest, who checks on everyone?', 'flustered')]]],
      [3, [
      ['I will keep her company.', M('You would? Please be gentle with her. And with yourself.', 'content')],
      ['She scares me.', M('That is okay. My counter is a safe place to shake a little.', 'content')]]]],
    'Devoured': [[0, [
      ['Let me go.', A('Go where? You are already home.', 'VOID')],
      ['...Were you lonely?', A('...Do not look at me like that while I am winning.', 'PEEK')]]]]
  };

  let speed = 24;
  function novel(lines, title, number) {
    const script = [...lines];
    // added back to front, so earlier positions do not shift
    (CHOICES[title] || []).map(([after, options]) => [after < 0 ? lines.length - 1 : after, options])
      .reverse().forEach(([after, options]) => script.splice(after + 1, 0, { options }));
    stop(); enter();
    stage.innerHTML = '<div id="cut" class="vn"><div class="vn-bg"></div><img alt="">' +
      '<nav>' + ['Auto', 'Skip', 'Log', 'Settings'].map(n => `<button type="button" aria-label="${n}"></button>`).join('') + '</nav>' +
      '<menu class="vn-pick" hidden></menu><strong class="vn-title"></strong><span class="vn-fade"></span>' +
      '<div class="vn-panel" hidden></div><div class="vn-box"><b class="vn-name"></b><div class="vn-text" aria-live="polite"></div></div></div>';
    const q = x => stage.querySelector(x), cut = q('#cut'), img = q('img'), name = q('.vn-name'), text = q('.vn-text'), panelBox = q('.vn-panel'), pickBox = q('.vn-pick'), history = [];
    if (lines.some(l => l[3])) ['morning', 'street', 'office', 'meeting', 'rain', 'room', 'door', 'midnight'].forEach(n => { new Image().src = `tfp-bg-${n}.webp?v=1`; });
    if (lines.some(l => l[0] === 'Xandra')) ['crossed', 'cold', 'facepalm', 'snap'].forEach(n => { new Image().src = `tfp-full-xandra-${n}.webp?v=1`; });
    q('.vn-title').textContent = `Episode ${number}: ${title}`;
    const [autoButton, skipButton, logButton, setButton] = cut.querySelectorAll('nav button');
    let at = 0, auto = false, typing = false, choosing = false, moving = false, now = ['', ''];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function finish() {
      clear(); typing = false;
      text.textContent = now[1];
      if (auto) later(next, 1400 + now[1].length * 30);
    }
    function paint([who, , src, scene]) {
      if (scene) cut.dataset.scene = scene;
      img.style.visibility = src ? '' : 'hidden';
      name.style.visibility = who ? '' : 'hidden';
      name.textContent = who;
      if (!src) return;
      if (img.getAttribute('src') !== src && !calm()) img.animate([{ opacity: .3, translate: '-50% 14px' }, { opacity: 1, translate: '-50% 0' }], 220);
      img.src = src;
    }
    function line() {
      clear();
      if (script[at].options) return choose(script[at].options);
      const scene = script[at][3];
      if (scene && cut.dataset.scene && scene !== cut.dataset.scene && !['knock', 'eyes', 'door'].includes(scene) && cut.dataset.scene !== 'door' && !calm()) return change(scene);
      show();
    }
    // fade to black, swap the room, fade back in
    const CARDS = { street: 'The commute', office: 'Work', meeting: '12:00 PM', rain: 'On the way home', walk: 'Midnight', room: 'Home', black: '' };
    function change(scene) {
      moving = true; typing = false; text.textContent = ''; name.style.visibility = 'hidden';
      const fade = q('.vn-fade');
      fade.textContent = CARDS[scene] || '';
      fade.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .7 }, { opacity: 0 }], 1600);
      later(() => paint(script[at]), 650);
      later(() => { moving = false; show(); }, 1300);
    }
    function show() {
      typing = true;
      const [who, words, src] = now = script[at];
      history.push(now);
      paint(now);
      if (now[3] === 'knock') {
        if (typeof beep === 'function') beep(70, .25, 'square');
        if (!calm()) cut.animate([0, -14, 12, -8, 5, 0].map(x => ({ translate: x + 'px 0' })), 380);
      }
      let n = 0;
      (function type() {
        text.textContent = words.slice(0, ++n);
        if (n >= words.length || calm()) finish(); else later(type, speed);
      })();
    }
    function next() { if (at + 1 >= script.length) return episodes(); at++; line(); }
    function choose(options) {
      choosing = true; typing = false; pickBox.hidden = false;
      pickBox.replaceChildren(...options.map(([label, ...replies]) => button(label, e => {
        e.stopPropagation();
        choosing = false; pickBox.hidden = true;
        history.push(['You', label]);
        script.splice(at, 1, ...replies);
        line();
      })));
    }
    cut.onclick = () => { if (!panelBox.hidden || choosing || moving) return; if (typing) finish(); else next(); };
    // closing Log or Settings lets Auto carry on
    const shut = () => { panelBox.hidden = true; if (auto && !choosing) finish(); };
    const panel = (title, items) => {
      if (moving) return;
      const same = !panelBox.hidden && panelBox.dataset.title === title;
      clear(); typing = false; text.textContent = now[1];
      if (same) return shut();
      panelBox.hidden = false;
      panelBox.dataset.title = title;
      panelBox.replaceChildren(Object.assign(document.createElement('h3'), { textContent: title }), ...items,
        button('Close', shut));
    };
    panelBox.onclick = e => e.stopPropagation();
    autoButton.setAttribute('aria-pressed', 'false');
    autoButton.onclick = e => { e.stopPropagation(); auto = !auto; autoButton.setAttribute('aria-pressed', auto); if (!typing && !choosing && !moving) finish(); };
    // skip jumps to your next choice, or out if there is none
    skipButton.onclick = e => {
      e.stopPropagation();
      if (choosing || moving) return;
      const i = script.findIndex((l, k) => k > at && l.options);
      if (i < 0) return episodes();
      script.slice(at + 1, i).forEach(l => history.push(l));
      script.slice(at + 1, i).forEach(paint);
      now = script[i - 1]; paint(now); text.textContent = now[1];
      at = i; line();
    };
    logButton.onclick = e => { e.stopPropagation(); panel('Log', history.map(([who, words]) => {
      const p = document.createElement('p'), b = document.createElement('b');
      b.textContent = who + ': '; p.append(b, words);
      return p;
    })); };
    setButton.onclick = e => { e.stopPropagation(); panel('Text speed', [['Slow', 45], ['Normal', 24], ['Fast', 8]].map(([label, ms]) =>
      button(label, () => { speed = ms; shut(); }))); };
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
      const b = button('', () => { const made = make(); if (typeof made === 'function') replay(made); else novel(made, title, i + 1); });
      b.className = 'shot' + (open() ? '' : ' locked');
      b.disabled = !open();
      if (open() && face) {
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
