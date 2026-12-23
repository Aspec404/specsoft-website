// Save system. Loads after tfp-settings.js.
const AUTO = 'tfp-auto', slotKey = n => 'tfp-slot-' + n;
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d?.v === 1 ? d : null; } catch { return null; } };
const write = (key, d) => { try { localStorage.setItem(key, JSON.stringify(d)); return true; } catch { return false; } };
const fresh = () => ({ v: 1, when: Date.now(), level: 1, wins: 0, losses: 0, coins: 50, inv: { pick: 1, eye: 1, mind: 1 }, match: null });
let frozen = false, pending = false;

function snapshot(turn = 'you') {
  return { v: 1, when: Date.now(), level, wins, losses, coins, inv: { ...inv },
    match: started ? { you, akira, played, color, stack, picks, mind, bonus, shouted, turn } : null };
}
function autosave(data) { if (!frozen) write(AUTO, data); }

// pick up where you left off
const saved = read(AUTO);
if (saved) {
  ({ level, losses, coins, inv } = saved);
  wins = saved.wins || 0;
  const m = saved.match;
  if (m) {
    ({ you, akira, played, color, stack, picks, mind, bonus, shouted } = m);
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
  if (title.startsWith('Round') || title.startsWith('You survived')) autosave({ ...snapshot(), match: null });
  else if (title === 'Your soul was devoured' || title === 'The Ice Pick took you') autosave({ ...snapshot(), level: 1, wins: 0, losses: 0, match: null });
  else if (!busy) autosave(snapshot()); // covers Kitty's shop
  return before.ask(title, options, extra);
};
// if you left during Akira's turn, she still gets it
const resume = $('challenge').onclick;
$('challenge').onclick = async () => { await resume(); if (pending) { pending = false; akiraTurn(); } };

Object.assign(T, { 'Save and load': 'I-save at i-load', 'Autosave is on': 'Naka-on ang autosave', 'Slot': 'Slot', 'Empty': 'Walang laman',
  'Save': 'I-save', 'Load': 'I-load', 'Delete': 'Burahin', 'New game': 'Bagong laro', 'Sure?': 'Sigurado?' });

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

function show() {
  const x = Object.assign(document.createElement('button'), { className: 'x', onclick: () => saves.close() });
  x.setAttribute('aria-label', 'Close');
  const title = document.createElement('h2'), note = document.createElement('p');
  title.textContent = tr('Save and load'); note.textContent = tr('Autosave is on');
  const rows = [1, 2, 3].map(n => {
    const d = read(slotKey(n)), row = document.createElement('section'), info = document.createElement('p');
    row.className = 'slot';
    info.innerHTML = `<b>${tr('Slot')} ${n}</b>`;
    info.append(d ? `Level ${d.level}, ${d.coins} ${SET.lang === 'fil' ? 'barya' : 'coins'}, ${new Date(d.when).toLocaleDateString()}` : tr('Empty'));
    row.append(info,
      button('Save', () => { write(slotKey(n), read(AUTO) || fresh()); show(); }, d),
      button('Load', () => restart(d), true, !d),
      button('Delete', () => { localStorage.removeItem(slotKey(n)); show(); }, true, !d));
    return row;
  });
  const again = button('New game', () => restart(fresh()), true);
  again.className = 'new';
  saves.replaceChildren(x, title, note, ...rows, again);
}
disk.setAttribute('aria-label', 'Save and load');
disk.onclick = () => { show(); saves.showModal(); };
