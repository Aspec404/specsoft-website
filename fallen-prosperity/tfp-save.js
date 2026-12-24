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
const SLOTS = [1, 2, 3];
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

Object.assign(T, { 'Save and load': 'I-save at i-load', 'Autosave is on': 'Naka-on ang autosave', 'Slot': 'Slot', 'Empty': 'Walang laman',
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

function show() {
  const x = Object.assign(document.createElement('button'), { className: 'x', onclick: () => saves.close() });
  x.setAttribute('aria-label', 'Close');
  const title = document.createElement('h2'), note = document.createElement('p');
  title.textContent = tr('Save and load'); note.textContent = tr(lastSoul() ? 'Last soul: no loading. New game erases every slot'
    : started ? 'Leaving a match costs 1 soul' : 'Autosave is on');
  const rows = [1, 2, 3].map(n => {
    const d = read(slotKey(n)), row = document.createElement('section'), info = document.createElement('p');
    row.className = 'slot';
    info.innerHTML = `<b>${tr('Slot')} ${n}</b>`;
    info.append(d ? `Level ${d.level}, ${d.coins} ${SET.lang === 'fil' ? 'barya' : 'coins'}, ${new Date(d.when).toLocaleDateString()}` : tr('Empty'));
    row.append(info,
      button('Save', () => { write(slotKey(n), read(AUTO) || fresh()); show(); }, d),
      button('Load', () => leave(read(slotKey(n))), true, !d || lastSoul()),
      button('Delete', () => { localStorage.removeItem(slotKey(n)); show(); }, true, !d));
    return row;
  });
  const again = button('New game', () => leave(keep()), true);
  again.className = 'new';
  saves.replaceChildren(x, title, note, ...rows, again);
}
disk.setAttribute('aria-label', 'Save and load');
disk.onclick = () => { show(); saves.showModal(); };
