// Save system. Loads after tfp-settings.js.
const AUTO = 'tfp-auto', slotKey = n => 'tfp-slot-' + n;
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d?.v === 1 ? d : null; } catch { return null; } };
const write = (key, d) => { try { localStorage.setItem(key, JSON.stringify(d)); return true; } catch { return false; } };
const fresh = () => ({ v: 1, when: Date.now(), level: 1, wins: 0, cross: 0, losses: 0, coins: 50, inv: { pick: 1, eye: 1, mind: 1 }, match: null });
let frozen = false, pending = false;

function snapshot(turn = 'you') {
  return { v: 1, when: Date.now(), level, wins, cross, losses, coins, inv: { ...inv },
    match: started ? { you, akira, played, color, stack, picks, mind, bonus, shouted, pool, placed, turn } : null };
}
function autosave(data) { if (!frozen) write(AUTO, data); }

// pick up where you left off
const saved = read(AUTO);
if (saved) {
  ({ level, losses, coins, inv } = saved);
  wins = saved.wins || 0;
  cross = saved.cross || 0;
  const m = saved.match;
  if (m) {
    ({ you, akira, played, color, stack, picks, mind, bonus, shouted } = m);
    pool = Math.min(m.pool ?? poolMax(), poolMax()); placed = m.placed || 0; // old saves start full
    topCard = played.at(-1);
    started = true;
    pending = m.turn === 'akira';
    busy = pending;
  }
}

// autosave at every calm moment
const before = { render, ask, akiraTurn };
render = () => { before.render(); if (!busy) autosave(snapshot()); };
akiraTurn = () => { autosave(snapshot('akira')); return before.akiraTurn(); };
ask = (title, options, extra) => {
  // results are saved right away, so refreshing can't undo a loss
  // the game has already updated level and wins by the time it asks
  if (['Round', 'You survived', 'Your soul', 'The Ice Pick took'].some(start => title.startsWith(start))) autosave({ ...snapshot(), match: null });
  else if (!busy) autosave(snapshot()); // covers Kitty's shop
  return before.ask(title, options, extra);
};
// ---------- no escaping a loss ----------
// 1 free slot, extra ones are bought (the count lives apart from saves, so loading can't remove them)
const COUNT = 'tfp-slot-total', FREE = 1;
const owned = () => { try {
  const total = parseInt(localStorage.getItem(COUNT), 10);
  // the old count started at 3 free slots, so only the bought ones carry over
  const bought = parseInt(localStorage.getItem('tfp-slot-count'), 10) - 3;
  return Math.max(FREE, total || FREE + (bought || 0));
} catch { return FREE; } };
const SLOTS = Array.from({ length: owned() }, (_, i) => i + 1);
const slotPrice = () => 1000 * (SLOTS.length - FREE + 1); // 1000, 2000, 3000...
const wipeSlots = () => SLOTS.forEach(n => localStorage.removeItem(slotKey(n)));
// old slots remember your scars: lost souls stay lost, spent Crosses stay spent
function scar(hurt, crosses) {
  SLOTS.forEach(n => {
    const d = read(slotKey(n));
    if (d) write(slotKey(n), { ...d, losses: Math.max(d.losses || 0, hurt), cross: Math.min(d.cross || 0, crosses) });
  });
}
// punish the moment death starts, so refreshing or loading during the animation does nothing
const barkBefore = bark;
bark = (key, n) => {
  if (key === 'youLose') scar(losses, cross);
  if (key === 'devour' || key === 'iceDeath') {
    saves.close();
    if (cross > 0) { scar(0, cross - 1); autosave({ ...snapshot(), cross: cross - 1, losses: 0, match: null }); }
    else { wipeSlots(); autosave({ ...snapshot(), level: 1, wins: 0, losses: 0, match: null }); }
  }
  return barkBefore(key, n);
};

// if you left during Akira's turn, she still gets it
const resume = $('challenge').onclick;
$('challenge').onclick = async () => { await resume(); if (pending) { pending = false; akiraTurn(); } };

Object.assign(T, { 'Save and load': 'I-save at i-load', 'Autosave is on': 'Naka-on ang autosave', 'Add one more slot': 'Magdagdag ng slot', 'Not enough coins': 'Kulang ang barya', 'Delete slot': 'Burahin ang slot', 'Keep it': 'Huwag',
  'Delete this slot and its save? No coins will be refunded.': 'Burahin ang slot at ang save nito? Walang barya na ibabalik.', 'Slot': 'Slot', 'Empty': 'Walang laman',
  'Save': 'I-save', 'Load': 'I-load', 'Delete': 'Burahin', 'New game': 'Bagong laro', 'Sure?': 'Sigurado?',
  'Leaving a match costs 1 soul': 'Isang kaluluwa ang bayad sa pag-alis sa laban',
  'Last soul: no loading. New game erases every slot': 'Huling kaluluwa: bawal mag-load. Buburahin ng bagong laro ang lahat ng slot' });

const disk = Object.assign(document.createElement('button'), { id: 'disk', className: 'orb' });
const saves = Object.assign(document.createElement('dialog'), { id: 'saves' });
document.body.append(disk, saves);

// first tap asks, second tap does it
function button(text, action, sure, off) {
  const b = document.createElement('button');
  b.textContent = tr(text); b.disabled = !!off;
  let armed = !sure;
  b.onclick = () => { if (armed) return action(); armed = true; b.textContent = tr('Sure?'); };
  return b;
}
// loading restarts the page, so no half-finished turn leaks into the new game
function restart(data) { if (write(AUTO, data)) { frozen = true; location.reload(); } }

// starting over only resets the level: coins, deception cards and Crosses come with you
const keep = () => ({ ...fresh(), coins, inv: { ...inv }, cross });

// walking out of a match (Load or New game) costs a soul; on your last soul it is death
const lastSoul = () => started && losses >= 2;
function leave(data) {
  if (!started) return restart(data);
  if (lastSoul()) { wipeSlots(); return restart(keep()); }
  const hurt = losses + 1;
  scar(hurt, cross);
  if (data.level === 1 && !data.match) return restart(data);
  restart({ ...data, losses: Math.max(data.losses || 0, hurt), cross: Math.min(data.cross || 0, cross) });
}

function buySlot() {
  const price = slotPrice();
  if (coins < price) return;
  const n = SLOTS.length + 1;
  try { localStorage.setItem(COUNT, n); } catch { return; }
  coins -= price;
  localStorage.removeItem(slotKey(n)); // a new slot starts empty, never with an old hidden save
  // older saves pay too, otherwise loading one would refund the coins
  SLOTS.forEach(i => { const d = read(slotKey(i)); if (d) write(slotKey(i), { ...d, coins: Math.max(0, d.coins - price) }); });
  SLOTS.push(n);
  write(AUTO, { ...(read(AUTO) || snapshot()), coins });
  if (started) render();
  else $('stats').textContent = $('stats').textContent.replace(/(Coins )\d+/, '$1' + coins);
  show();
  saves.scrollTop = saves.scrollHeight;
}

// bought slots can be removed (no refund); the ones after it move up a number. Slot 1 stays forever
function removeSlot(n) {
  if (n <= FREE) return;
  for (let i = n; i < SLOTS.length; i++) {
    const next = read(slotKey(i + 1));
    if (next) write(slotKey(i), next); else localStorage.removeItem(slotKey(i));
  }
  localStorage.removeItem(slotKey(SLOTS.length));
  SLOTS.pop();
  try { localStorage.setItem(COUNT, SLOTS.length); } catch {}
  show();
}
// the warning replaces the slot's buttons until you choose
function warnRemove(n, row) {
  const text = document.createElement('p');
  text.className = 'warn';
  text.setAttribute('role', 'alert');
  text.textContent = tr('Delete this slot and its save? No coins will be refunded.');
  const yes = button('Delete slot', () => removeSlot(n)), no = button('Keep it', show);
  yes.className = 'danger';
  row.querySelectorAll('button').forEach(b => b.remove());
  row.append(text, no, yes);
  no.focus();
}

function show() {
  const x = Object.assign(document.createElement('button'), { className: 'x', onclick: () => saves.close() });
  x.setAttribute('aria-label', 'Close');
  const title = document.createElement('h2'), note = document.createElement('p');
  title.textContent = tr('Save and load'); note.textContent = tr(lastSoul() ? 'Last soul: no loading. New game erases every slot'
    : started ? 'Leaving a match costs 1 soul' : 'Autosave is on');
  const rows = SLOTS.map(n => {
    const d = read(slotKey(n)), row = document.createElement('section'), info = document.createElement('p');
    row.className = d ? 'slot' : 'slot empty';
    info.innerHTML = `<b>${tr('Slot')} ${n}</b>`;
    info.append(d ? `Level ${d.level}, ${d.coins} ${SET.lang === 'fil' ? 'barya' : 'coins'}, ${new Date(d.when).toLocaleDateString()}` : tr('Empty'));
    row.append(info,
      button('Save', () => { write(slotKey(n), read(AUTO) || fresh()); show(); }, d),
      button('Load', () => leave(read(slotKey(n))), true, !d || lastSoul())
      );
    if (n > FREE) row.append(button('Delete slot', () => warnRemove(n, row)));
    return row;
  });
  const again = button('New game', () => leave(keep()), true);
  again.className = 'new';
  const price = slotPrice(), add = button('Add one more slot', buySlot, true, coins < price);
  add.className = 'add';
  const cost = document.createElement('p');
  cost.className = 'cost';
  cost.textContent = SET.lang === 'fil' ? `Presyo: ${price} barya. Mayroon kang ${coins}.` : `Price: ${price} coins. You have ${coins}.`;
  const list = document.createElement('article');
  list.append(...rows);
  saves.replaceChildren(x, title, note, list, add, cost, again);
}
disk.setAttribute('aria-label', 'Save and load');
disk.onclick = () => { show(); saves.showModal(); };
