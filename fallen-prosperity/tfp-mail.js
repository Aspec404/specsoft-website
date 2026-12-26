// Mailbox. Sample letters for now; real mail and coin claims come from Supabase later.
(() => {
  let MAIL = [
    { id: 's1', type: 'Update', title: 'The hotel got an upgrade', body: 'Akira has new expressions, and the Ice Pick hurts a lot more now.\n\nThe spirit hall is open for wandering.', from: 'SPECSOFT' },
    { id: 's2', type: 'Announcement', title: 'The spirit hall is quiet... for now', body: 'The spirits are still unpacking. Check back soon.', from: 'The Establishment' },
    { id: 's3', type: 'News', title: 'A note from Akira', body: 'I saved your seat, sweetie.\n\nDo not keep me waiting.', from: 'Akira' },
    { id: 's4', type: 'Reward', title: 'A little welcome gift', body: 'Sample reward. Claiming turns on once the wallet is connected.', from: 'Kitty', coins: 100 }
  ];
  // icon and colour per letter type. Swap the icons for spritesheet art later.
  const LOOK = { Update: ['⚙', '#6ee7ff'], Announcement: ['✦', '#c79bff'], News: ['♥', '#ff7ab8'], Reward: ['★', '#ffd54a'] };
  const seal = type => { const s = make('span', 'mail-icon ' + type.toLowerCase()); s.style.setProperty('--c', LOOK[type][1]); return s; };
  let motion = 'list'; // what should animate on the next draw
  const KEY = 'tfp-mail-read';
  let seen = [], tab = 'All', open = null;
  try { seen = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
  const spot = document.getElementById('mail'), box = make('dialog');
  box.id = 'mailbox';
  document.body.append(box);
  const badge = make('b', 'mail-badge');
  spot.append(badge);
  const count = () => { const n = MAIL.filter(m => !seen.includes(m.id)).length; badge.textContent = n; badge.hidden = !n; };

  function read(m) {
    open = m;
    motion = 'letter';
    if (!seen.includes(m.id)) { seen.push(m.id); try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} }
    draw();
  }
  function draw() {
    const scroll = box.querySelector('ul')?.scrollTop || 0;
    const head = make('header'), close = make('button', 'mail-x', '×');
    close.setAttribute('aria-label', 'Close mail');
    close.onclick = () => box.close();
    head.append(make('h2', '', '✉ Mailbox'), close);
    const tabs = make('nav');
    for (const t of ['All', 'Update', 'Announcement', 'News', 'Reward']) {
      const b = make('button', t === tab ? 'on' : '', t);
      b.onclick = () => { tab = t; open = null; motion = 'list'; draw(); };
      tabs.append(b);
    }
    const list = make('ul'), pane = make('article');
    for (const m of MAIL.filter(m => tab === 'All' || m.type === tab)) {
      const li = make('li'), b = make('button', (seen.includes(m.id) ? '' : 'new ') + (open === m ? 'on' : ''));
      li.style.setProperty('--i', list.children.length);
      b.style.setProperty('--c', LOOK[m.type][1]);
      b.append(seal(m.type), make('small', '', m.type + (m.coins ? ` · ${m.coins} Soul Coins` : '')), make('strong', '', m.title));
      b.onclick = () => read(m);
      li.append(b); list.append(li);
    }
    if (open) {
      const back = make('button', 'mail-back', '← All letters');
      back.onclick = () => { open = null; draw(); };
      pane.style.setProperty('--c', LOOK[open.type][1]);
      pane.append(back, seal(open.type), make('small', '', open.type + ' · from ' + open.from), make('h3', '', open.title), make('p', '', open.body));
      if (open.coins) {
        const claim = make('button', 'mail-claim', `✦ ${open.coins} Soul Coins: claiming soon`);
        claim.disabled = true;
        pane.append(claim);
      }
    } else pane.append(make('p', 'mail-empty', 'Pick a letter to open it.'));
    box.replaceChildren(head, tabs, list, pane);
    box.classList.toggle('reading', !!open);
    box.dataset.motion = motion; motion = '';
    list.scrollTop = scroll;
    count();
  }
  // caught on the way down, so the old "coming soon" never fires
  document.addEventListener('click', e => {
    if (!e.target.closest('#mail')) return;
    e.stopPropagation();
    open = null; tab = 'All'; motion = 'list'; draw(); box.showModal();
  }, true);
  count();

  // real letters from the admin console replace the samples
  async function load() {
    if (typeof sb === 'undefined' || !sb) return;
    const { data, error } = await sb.from('tfp_mail').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) return console.log('Mail load failed:', error.message);
    MAIL = data.map(m => ({ id: m.id, type: m.type, title: m.title, body: m.body, from: m.sender }));
    open = MAIL.find(m => m.id === open?.id) || null;
    if (box.open) draw(); else count();
  }
  load();
  spot.addEventListener('pointerdown', load);
  setInterval(() => { if (!document.hidden) load(); }, 60000);
})();
