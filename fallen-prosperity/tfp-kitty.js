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

  // Kitty's Store, first person
  const pov = make('section', { id: 'kpov', hidden: true }, document.body);
  pov.setAttribute('aria-label', "Inside Kitty's Store");
  const room = make('div', { className: 'room' }, pov);
  const kitty = make('button', { type: 'button', className: 'cat' }, room);
  kitty.setAttribute('aria-label', 'Kitty');
  const img = make('img', { alt: '' }, kitty);
  const mood = name => { img.src = `kitty-expressions/tfp-kitty-${name}.webp?v=3`; };
  mood('neutral');
  const talk = (name, text) => { mood(name); who.hidden = false; line.textContent = text; };
  const POKES = [['happy', 'Hewwo!! Niyce to see you hwere!'], ['shock', 'Eep!! You poked mwee!'], ['smug', 'My weaw name is Katty, but evewyone cawws mwee Kitty~'], ['boba', 'Mmm, boba bweak. Wan some? Buy youw own!'],
    ['smug', "I'm Akiwa's favowite kitty, you knyow."], ['peace', 'Peace and dweals, nyaa~'], ['grumpy', 'No touchy the mewchandise. Ow the shopkeepew!']];
  let pokes = 0, busy = false, visit = 0;
  const vn = make('div', { className: 'vn' }, pov);
  const box = make('div', { className: 'box' }, vn);
  const who = make('b', { textContent: 'Kitty' }, box);
  const line = make('p', {}, box);
  line.setAttribute('aria-live', 'polite');
  const menu = make('nav', {}, vn);
  const option = (text, onclick) => make('button', { type: 'button', textContent: text, onclick }, menu);
  let timer;

  // Head pats: while patting, the glove is your cursor. It glides after the pointer and she squishes as you stroke
  const hand = make('img', { className: 'pat-hand', src: 'tfp-hand-reach.webp', alt: '', hidden: true }, pov);
  const PATS = [['love', 'Hehe~ mowe head pats, pwease!'], ['shy', 'O-ohh... that feews weawwy niyce...'], ['happy', 'Puwww~ You\'we good at this, nyaa!'],
    ['smug', 'Of couwse you want to pat mwee. I\'m adowable.']];
  let pats = 0, patting = false, frame = 0, to = null, pos, squish = 0, stroked = 0, last = 0;
  function glide(time) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dt = Math.min(64, time - (last || time)); last = time;
    if (to) {
      pos ||= { ...to };
      const ease = still ? 1 : 1 - Math.exp(-dt / 55); // same glide on 60 and 120 Hz screens
      const dx = (to.x - pos.x) * ease, dy = (to.y - pos.y) * ease;
      pos.x += dx; pos.y += dy;
      const r = kitty.getBoundingClientRect();
      const on = pos.x > r.left && pos.x < r.right && pos.y > r.top - r.height * .15 && pos.y < r.top + r.height * .6;
      const moved = on ? Math.hypot(dx, dy) : 0;
      squish += (Math.min(1, moved / 6) - squish) * (1 - Math.exp(-dt / 110));
      const w = Math.round(r.width * .62) + 'px';
      if (hand.style.width !== w) hand.style.width = w;
      hand.style.transform = `translate3d(${pos.x}px,${pos.y}px,0) translate(-50%,-50%) rotate(${-40 + (still ? 0 : Math.max(-14, Math.min(14, dx * 1.4)))}deg)`;
      if (!still) img.style.scale = `${1 + .05 * squish} ${1 - .07 * squish}`;
      const before = stroked;
      stroked += moved;
      if (moved && (!before || Math.floor(before / 700) < Math.floor(stroked / 700))) talk(...PATS[pats++ % PATS.length]);
    }
    hand.hidden = !to;
    const resting = !to || (Math.hypot(to.x - pos.x, to.y - pos.y) < .3 && squish < .01);
    if (resting) { frame = last = 0; img.style.scale = ''; } else frame = requestAnimationFrame(glide);
  }
  function setPat(on) {
    cancelAnimationFrame(frame);
    patting = on; to = pos = null; squish = stroked = last = 0;
    hand.hidden = true; img.style.scale = '';
    pov.classList.toggle('patting', on);
    patButton.textContent = on ? 'Stop patting' : 'Pat Kitty';
    if (on) { talk('shy', 'Head pats?! Otay... move youw hand ovew my head.'); }
    else frame = 0;
  }
  const follow = e => {
    if (!patting) return;
    to = e.target.closest('.vn') ? (pos = null) : { x: e.clientX, y: e.clientY };
    if (!to) hand.hidden = true;
    else frame ||= requestAnimationFrame(glide);
  };
  pov.addEventListener('pointermove', follow);
  pov.addEventListener('pointerdown', follow);
  pov.addEventListener('pointerleave', () => { to = pos = null; });

  // Gifts are bought in the shop window (tfp-shop.js) and given back to her here
  const owned = () => { try { return JSON.parse(localStorage.getItem('tfp-gifts')) || {}; } catch { return {}; } };
  const keep = bag => { try { localStorage.setItem('tfp-gifts', JSON.stringify(bag)); return true; } catch { return false; } };
  // She only takes 3 gifts a day, wears one crown ever, and notices repeats
  const diary = () => {
    let d = {};
    try { d = JSON.parse(localStorage.getItem('tfp-kitty-day')) || {}; } catch {}
    const day = new Date().toDateString();
    return d.day === day ? d : { day, n: 0, last: '', crowned: d.crowned };
  };
  async function give() {
    if (busy) return;
    setPat(false);
    if (diary().n >= 3) return talk('sigh', 'Mwe tummy and pockets awe fuww... come back tomowwow~');
    const bag = owned(), have = Object.keys(TFP_GIFTS).filter(k => bag[k] > 0);
    if (!have.length) return talk('sad', 'You don\'t have any gifts yet... buy one fwom mwee?');
    const now = visit;
    const key = await ask('Give Kitty a gift', [...have.map(k => [`${TFP_GIFTS[k][0]} (${bag[k]})`, k]), ['Cancel', null]]);
    if (!key || now !== visit) return;
    const d = diary();
    if (key === 'crown' && d.crowned) return talk('smug', 'I awweady have a cwown, siwwy. Keep dat one.');
    bag[key]--;
    if (!keep(bag)) return;
    const repeat = d.last === key && key !== 'fish';
    d.n++; d.last = key; d.crowned ||= key === 'crown';
    try { localStorage.setItem('tfp-kitty-day', JSON.stringify(d)); } catch {}
    if (d.n === 3 && window.tfpGrant?.('charm')) return talk('love', `${TFP_GIFTS[key][2]} Hewe, a Souw Chawm fow being niyce!`);
    if (repeat) return talk('question', 'Dat again?? You bought it fwom MY stowe, twice... I\'ww take it, tho.');
    talk(key === 'fish' ? 'excited' : 'love', d.n === 1 ? `Wait, dat's fwom MY stowe! ...${TFP_GIFTS[key][2]}` : TFP_GIFTS[key][2]);
  }

  const call = option('Buy something', async () => {
    const now = visit;
    setPat(false);
    busy = call.disabled = true;
    talk('excited', 'Cowing! Wemme open the shop fow youu!');
    await new Promise(done => { timer = setTimeout(done, 1600); });
    if (now !== visit) return;
    if (await openShop()) talk('love', 'Thaynk youu sou muchh! I apprecite it, and it\'s niyce to see you hwere!');
    else talk('sad', 'No shopping?... Otay, come back soon, pwease.');
    busy = call.disabled = false;
  });
  // Free chat: spectra-chat, mode 'kitty'. Uses the login and memory helpers from tfp-ai.js
  const form = make('form', { hidden: true, autocomplete: 'off' }, vn);
  const input = make('input', { maxLength: 300, placeholder: 'Say something to Kitty...' }, form);
  input.setAttribute('aria-label', 'Message to Kitty');
  make('button', { textContent: 'Send' }, form);
  make('button', { type: 'button', textContent: 'Done', onclick: () => chatting(false) }, form);
  const MOODS = ['neutral', 'happy', 'love', 'sad', 'cry', 'shock', 'question', 'smug', 'shy', 'peace', 'angry', 'surprised', 'grumpy', 'excited', 'sigh', 'boba'];
  let waiting = false;

  function chatting(on) {
    form.hidden = !on;
    menu.hidden = on;
    input.value = '';
    if (on) { talk('excited', 'Yay, chit chat!! Teww me anything!'); input.focus(); }
  }
  option('Chat freely with Kitty', () => { if (!busy) { setPat(false); chatting(true); } });

  form.onsubmit = async e => {
    e.preventDefault();
    const message = input.value.trim();
    if (!message || waiting) return;
    const now = visit;
    const gone = () => now !== visit || form.hidden;
    waiting = true;
    try {
      const session = await getSession();
      if (!session) return talk('sad', '(Log in to SPECSOFT first, then come back.)');
      input.value = '';
      mood('question'); who.hidden = true; line.textContent = 'Kitty is listening...';
      const mem = await recall(session, 'kitty');
      const res = await fetch(`${SUPABASE_URL}/functions/v1/spectra-chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'kitty', message, history: mem.log.slice(-16), memories: memoriesFor(mem, message), lang: SET.lang, state: { coins } })
      });
      const data = await res.json();
      if (gone()) return;
      if (data.care) { mood('neutral'); who.hidden = true; line.textContent = data.text; return; } // safety replies stay plain
      if (data.locked) { chatting(false); who.hidden = true; line.textContent = `(Chat locked for ${data.minutes} minutes for breaking the rules.)`; return; }
      if (data.strike) return talk('grumpy', `(Warning ${data.strike} of 3: keep it respectful.)`);
      // only trust a reply that the kitty mode itself wrote
      if (data.who !== 'kitty' || !data.text) { input.value = message; return talk('sad', "(Kitty's brain isn't on the server yet.)"); }
      mem.log = [...mem.log, { r: 'you', t: message }, { r: 'kitty', t: data.text }].slice(-200);
      if (FACT.test(message)) mem.facts = [...mem.facts, message].slice(-40);
      await remember(session, mem, 'kitty');
      if (gone()) return;
      talk(MOODS.includes(data.mood) ? data.mood : 'neutral', data.text);
      act(kitty, data.action, data.emote);
    } catch (err) {
      console.log('Kitty chat failed:', err);
      if (!gone()) { input.value = message; talk('sad', '(Could not reach Kitty. Try again.)'); }
    } finally { waiting = false; }
  };
  const patButton = option('Pat Kitty', () => { if (!busy) setPat(!patting); });
  option('Give a gift', give);
  option('Just... nevermind', () => goPov(false));
  kitty.onclick = () => { if (!busy && !patting && form.hidden) talk(...POKES[pokes++ % POKES.length]); };

  // Her theme plays inside the store, in place of the main OST. Follows the game's mute and volume
  const theme = new Audio('TFP_Kitty_s_Shop_OST.mp3');
  theme.loop = true; theme.preload = 'none';
  const match = () => { theme.muted = ost.muted; theme.volume = ost.volume; };
  ost.addEventListener('volumechange', match);
  // Silence every other looping track in here, whichever script started it
  const loops = new Set([ost]), held = new Set();
  const realPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this !== theme && this.loop) {
      loops.add(this);
      if (!pov.hidden && !theme.error) { held.add(this); return Promise.resolve(); }
    }
    return realPlay.call(this);
  };
  const playTheme = () => { match(); theme.play().catch(e => { if (e.name !== 'AbortError') console.log('Kitty theme failed:', e); }); };
  theme.addEventListener('error', () => { if (!pov.hidden) release(); });
  const release = () => { held.forEach(a => realPlay.call(a).catch(() => {})); held.clear(); };
  function tune(open) {
    if (open) {
      loops.forEach(a => { if (!a.paused) { held.add(a); a.pause(); } });
      theme.currentTime = 0; playTheme();
    } else { theme.pause(); release(); }
  }
  document.addEventListener('visibilitychange', () => {
    if (pov.hidden) return;
    if (document.hidden) theme.pause(); else playTheme();
  });

  function goPov(open) {
    clearTimeout(timer);
    setPat(false);
    visit++;
    busy = call.disabled = false;
    side.inert = open;
    pov.hidden = !open;
    tune(open);
    chatting(false);
    if (open) talk('happy', "Wewcome to Kitty's Stowe! Niyce to see you hwere!");
    else line.textContent = '';
  }

  // Click circles, same style as the lobby: [name, left %, top %]
  [["Kitty's Store", 85, 61], ['Mascot poster', 68, 67]].forEach(([name, x, y]) => {
    const b = make('button', { type: 'button', className: 'spot' }, stage);
    b.setAttribute('aria-label', name);
    at(b, x, y);
    b.onclick = name === "Kitty's Store" ? () => goPov(true)
      : () => { title.textContent = name; soon.showModal(); };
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

  // The rooms drift after your mouse, like the lobby (skipped on touch and reduced motion)
  let drift = null;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const waiting = drift;
    drift = e;
    if (waiting) return;
    requestAnimationFrame(() => {
      for (const room of [side, bar, pov]) {
        if (room.hidden || room.classList.contains('patting')) continue;
        room.style.setProperty('--px', (drift.clientX / innerWidth - .5) * 32 + 'px');
        room.style.setProperty('--py', (drift.clientY / innerHeight - .5) * 20 + 'px');
      }
      drift = null;
    });
  });

  arrow('r', "Go right to Kitty's Store", hall.firstElementChild, () => go(true));
  arrow('l', 'Back to the lobby', stage, () => go(false));
})();
