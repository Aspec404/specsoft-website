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
  const POKES = [['happy', 'Hewwo!! Niyce to see you hwere!'], ['shock', 'Eep!! You poked mwee!'], ['boba', 'Mmm, boba bweak. Wan some? Buy youw own!'],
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

  const call = option('Buy something', async () => {
    const now = visit;
    busy = call.disabled = true;
    talk('excited', 'Cowing! Wemme open the shop fow youu!');
    await new Promise(done => { timer = setTimeout(done, 1600); });
    if (now !== visit) return;
    const before = coins;
    await openShop();
    if (coins < before) talk('love', 'Thaynk youu sou muchh! I apprecite it, and it\'s niyce to see you hwere!');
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
  option('Chat freely with Kitty', () => { if (!busy) chatting(true); });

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
  option('Just... nevermind', () => goPov(false));
  kitty.onclick = () => { if (!busy && form.hidden) talk(...POKES[pokes++ % POKES.length]); };

  function goPov(open) {
    clearTimeout(timer);
    visit++;
    busy = call.disabled = false;
    side.inert = open;
    pov.hidden = !open;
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
        if (room.hidden) continue;
        room.style.setProperty('--px', (drift.clientX / innerWidth - .5) * 32 + 'px');
        room.style.setProperty('--py', (drift.clientY / innerHeight - .5) * 20 + 'px');
      }
      drift = null;
    });
  });

  arrow('r', "Go right to Kitty's Store", hall.firstElementChild, () => go(true));
  arrow('l', 'Back to the lobby', stage, () => go(false));
})();
