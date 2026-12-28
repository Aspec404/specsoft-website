// Settings page. Loads after tfp.js and wraps its functions, so the game code stays untouched.
const SET = Object.assign({ ost: 50, sfx: 70, hand: 'line', shake: true, track: true, scan: true, flash: false, lang: 'en', roulette: 'classic' },
  (() => { try { return JSON.parse(localStorage.getItem('tfp-settings')); } catch {} })());

// ---------- Filipino ----------
// dialogue: same order as LINES[key] in tfp-lines.js
const FIL = {
  start: ['Kanina pa kita hinihintay, sweetheart.', 'Upo ka. Patingin nga sa iyo.', 'Bagong round. Bagong chance na angkinin ka.', 'Bawal sumilip, sweetie.', 'Binalasa ko nang may pagmamahal. Halos.'],
  akiraPlay: ['Ikaw na, sweetie.', 'Ang linis, ’di ba?', 'Take your time. Forever ang oras ko.', 'Nanginginig ang mga daliri mo.', 'Ano ’yang tinatago mo sa akin?', 'Masdan. Isang rektanggulo.', 'Buong gabi kong pinraktis ’yang pitik.', 'Mas maganda ang baraha ko kaysa sa iyo.'],
  akiraAttack: ['Saluhin mo para sa akin, sweetie. +{n}.', 'Munting regalo. +{n}.', '+{n}! Yakapin mo sila.', 'Mas maraming baraha, mas matagal tayo. +{n}.', 'Special delivery! +{n}.', 'Kolektahin mo lahat, sweetie. +{n}.', 'Bawal ang refund. +{n}.'],
  akiraMulti: ['Natakot ka ba?', 'Sabay-sabay, para lang sa iyo.', 'Inipon ko talaga ’yan.'],
  akiraDraw: ['Hm. Mahiyain ang deck.', 'Huwag kang masyadong matuwa.', 'Isa pa, wala namang masama.', 'Binu-bully ako ng deck na ’to.', 'Sinadya ko ’yon.', 'Card shopping. Huwag mo akong husgahan.'],
  akiraTakes: ['Aray. Ang sama mo.', 'Sinadya mo ’yon!', 'Tatandaan ko ’to, sweetie.', 'Ayaw ko rin namang manalo!', 'Ang liit ng kamay ko para dito!'],
  akiraLast: ['UNO! Takot ka?', 'Paalam na sa lamang mo, sweetie.'],
  unoMissed: ['Nakalimutan mong sumigaw! Dalawa pa, sweetie.', 'Ang bagal! +2 sa iyo.', 'Naputulan ka ng dila? Hindi raw, sabi ni Kitty.', 'Iisa lang ang trabaho mo.'],
  akiraForgot: ['Teka, nakalimutan kong sabihin! ...+2.', 'Kasalanan mo ’yon. Dinistract mo ako.'],
  akiraColor: ['Mas bagay sa akin ang {n}.', '{n} na ngayon, sweetie.'],
  youColor: ['Tatakas sa bagong kulay?', 'Madiskarte ka, sweetheart.'],
  youLast: ['Isa na lang?! Agad?!', 'Teka, teka. Dahan-dahan.'],
  youAttack: ['Bastos, sweetheart.', 'Ganyan ka ba sa isang lady?', 'Ay, may kuko ka pala.', 'Isusumbong kita sa pagong.', 'Kalansay ang abogado ko. Ingat.'],
  youMulti: ['Saan galing lahat ng ’yan?', 'Ang takaw mo.'],
  youSwap: ['AKIN ’yang mga ’yan.', 'Tinago mo pa ’to? Seryoso?'],
  youRefresh: ['Tinatakasan mo ang pinili mo?', 'Bagong baraha, parehong tadhana.'],
  youSkip: ['Ni-skip mo ako?', 'Huwag mo akong balewalain.'],
  youTake: ['Sa iyo lahat ’yan, sweetie.', 'Bagay sa iyo.', 'Uy, nagpapatayo ka na ng bahay.', 'Ang daming baraha. Ang konting braincells.'],
  youDraw: ['Walang mailaro? Kawawa naman.', 'Bunot lang. Dito ka muna.', 'Nangingisda ka na naman, sweetie?', 'Hindi ka mahal ng deck gaya ko.'],
  youWin: ['Pinagbigyan lang kita, sweetie.', 'Ulit. Hindi ako nakatingin.', 'Lag ’yon. Lag talaga.', 'Natakpan ng halo ang mata ko!'],
  youLose: ['Halos malasahan na kita, sweetheart.', 'Muntik na. Muntik na talaga.', 'Skill issue, sweetheart.', 'Iyak lang. Iipunin ko ang luha.'],
  devour: ['Hindi na kita kailangang pakawalan.'],
  iceDeath: ['Shh. Saglit lang ang sakit.'],
  ice: ['Ingat, sweetie. KALULUWA ko ’yan.', 'Huwag mong saktan ang akin!'],
  eye: ['Sumisilip ka ba?', 'Private ’yan!'],
  mind: ['Oh? Dito ka muna.', 'Ingat. Masikip dito.'],
  idle: ['Gisingin mo ako ’pag nakapili ka na, sweetie.', 'Limang minuto pa...', 'Natulog ka ba sa hotel KO?', 'Tumanda na ako ng isang daang taon.']
};
const CHAT_FIL = [
  'Dito ka muna nang kaunti, sweetheart.', 'Walang totoong nakakaalis dito.', 'Kumakain ka ba nang maayos, sweetie?', 'Gusto kong malusog ang kaluluwa mo.',
  'May mga nagdarasal sa akin dati, alam mo ba.', 'Ngayon, isang tao na lang ang kailangan ko.', 'Ang mahal maningil ni Kitty. Chineck ko.', 'Ubusin mo lahat. Tapos tumira ka rito nang walang pera.',
  'Tatlo ang gilid. Sira ang isa.', 'Huwag mong itanong kung alin ako.', 'Ano ang paborito mong kulay?', 'Sabihin mong violet. Sabihin mo.', 'May pakpak ako dati. Ang bigat.', 'Basta! Baraha?'
];
const T = {
  // narration
  'Akira shuffles the deck.': 'Binabalasa ni Akira ang deck.', 'Akira deals the cards.': 'Namimigay si Akira ng baraha.', 'Akira plays her card.': 'Nilapag ni Akira ang baraha niya.',
  'Akira watches your hands.': 'Pinapanood ni Akira ang mga kamay mo.', 'Akira slides a card forward.': 'Inusog ni Akira ang isang baraha.', 'Akira laughs softly.': 'Mahinang tumawa si Akira.',
  'Akira slams down {n} cards.': 'Hinampas ni Akira ang {n} baraha.', 'Akira draws.': 'Bumunot si Akira.', 'Akira gathers the stack.': 'Iniipon ni Akira ang stack.',
  'Akira holds up one card.': 'Itinaas ni Akira ang isang baraha.', "You take the cards.": 'Kinuha mo ang mga baraha.', 'You draw a card.': 'Bumunot ka ng baraha.',
  'Akira stares at the table.': 'Nakatitig si Akira sa mesa.', 'Akira smiles sweetly.': 'Matamis na ngumiti si Akira.', 'Akira scowls.': 'Sumimangot si Akira.', 'Akira blinks.': 'Kumurap si Akira.', 'Akira pouts.': 'Nagtampo si Akira.', 'Akira dozes off.': 'Nakaidlip si Akira.',
  // screens
  'Challenge Akira': 'Hamunin si Akira', 'Resume the match': 'Ituloy ang laban', 'Talk to her': 'Kausapin siya', 'Talk to her freely': 'Malayang makipag-usap', 'Actually, nevermind': 'Huwag na lang',
  'Sort': 'Ayusin', 'Shuffle': 'Balasahin', 'SHOUT UNO!': 'SUMIGAW NG UNO!', 'Send': 'Ipadala', 'Forget me': 'Kalimutan ako', 'Done': 'Tapos', 'Keep it': 'Huwag', 'Draw': 'Bumunot', 'Take +{n}': 'Kunin +{n}',
  'Your hand: {n}': 'Baraha mo: {n}', 'Level {n}': 'Level {n}',
  'Pick the next color': 'Pumili ng kulay', 'How cruel are we?': 'Gaano tayo kalupit?', 'Refresh whose hand?': 'Kaninong baraha ang papalitan?', 'Mine': 'Akin', "Akira's": 'Kay Akira',
  'Cancel': 'Kanselahin', 'Let it hit': 'Tanggapin', 'Round lost': 'Talo sa round', 'Try again': 'Subukan ulit', 'Next level': 'Susunod na level', 'Play again': 'Maglaro ulit', 'Start over': 'Umulit', 'Leave': 'Umalis',
  'Your soul was devoured': 'Nilamon ang kaluluwa mo',
  // settings
  'Settings': 'Mga Setting', 'OST volume': 'Lakas ng musika', 'SFX volume': 'Lakas ng sound effects', 'Card handling': 'Ayos ng baraha', 'Horizontal line': 'Tuwid na linya', 'Bended curve': 'Nakakurba',
  'Screen shake': 'Pagyanig ng screen', 'Roulette style': 'Estilo ng roulette', 'Classic': 'Klasiko', 'Chamber': 'Chamber', 'Cursor tracking': 'Pagsunod sa cursor', 'CRT scanlines': 'CRT na guhit', 'Language': 'Wika', 'Close': 'Isara'
};
Object.entries(FIL).forEach(([k, list]) => list.forEach((s, i) => { T[LINES[k][i][1]] = s; }));
LINES.chat.flat().forEach((l, i) => { T[l[1]] = CHAT_FIL[i]; });
const patterns = Object.keys(T).filter(k => k.includes('{n}')).map(k =>
  [new RegExp('^' + k.split('{n}').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), T[k]]);
function tr(s) {
  if (SET.lang !== 'fil' || !s) return s;
  if (T[s]) return T[s];
  for (const [re, out] of patterns) { const m = s.match(re); if (m) return out.replace('{n}', m[1]); }
  return s;
}

// ---------- sound effects (made in code, no files needed) ----------
let audio;
function beep(freq, len = .08, type = 'triangle') {
  if (!SET.sfx) return;
  audio ??= new AudioContext();
  audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 2, t + len);
  g.gain.setValueAtTime(SET.sfx / 400, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
function shake() {
  if (!SET.shake || calm()) return;
  document.querySelectorAll('.akira, .table, #hand').forEach(el => el.animate([0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 350 }));
}

// ---------- hooks ----------
const base = { say, render, ask, choices, play, fly, bark };
say = (third, first, eye) => base.say(tr(third), tr(first), eye);
ask = (title, options, extra) => base.ask(tr(title), options.map(([l, v]) => [tr(l), v]), extra);
choices = show => { base.choices(show); $('challenge').textContent = tr($('challenge').textContent); };
play = (...a) => { beep(520); return base.play(...a); };
fly = (...a) => { beep(300, .15, 'sine'); return base.fly(...a); };
bark = (key, n) => {
  if (['akiraAttack', 'akiraMulti', 'youTake', 'unoMissed', 'ice', 'devour', 'iceDeath'].includes(key)) { shake(); beep(110, .3, 'sawtooth'); }
  return base.bark(key, n);
};
function fan() {
  const hand = $('hand'), cards = [...hand.children], curve = SET.hand === 'curve';
  hand.classList.toggle('curve', curve);
  cards.forEach((c, i) => {
    const x = cards.length > 1 ? i / (cards.length - 1) * 2 - 1 : 0; // -1 left edge, 1 right edge
    c.style.setProperty('--fan', curve ? x * 14 + 'deg' : '0deg');
    c.style.setProperty('--arc', curve ? x * x * 22 + 'px' : '0px');
  });
}
render = () => {
  base.render();
  fan();
  if (SET.lang !== 'fil') return;
  $('draw').textContent = tr($('draw').textContent);
  $('count').textContent = tr($('count').textContent);
  $('stats').textContent = $('stats').textContent.replace(' of ', ' sa ').replace('Coins', 'Barya').replace('Souls left', 'Natitirang kaluluwa');
  $('info').textContent = $('info').textContent.replace(/(\d+) cards/, '$1 baraha').replace('Color:', 'Kulay:').replace('Incoming:', 'Paparating:').replace('Bonus turns', 'Bonus na tira').replace('Her mind', 'Isip niya');
};

// ---------- the settings page ----------
const gear = Object.assign(document.createElement('button'), { id: 'gear', className: 'orb', textContent: '⚙' });
const panel = Object.assign(document.createElement('dialog'), { id: 'settings' });
const row = (text, control) => `<label><span data-t>${text}</span>${control}</label>`;
panel.innerHTML = '<h2 data-t>Settings</h2>'
  + row('OST volume', '<input type="range" name="ost" min="0" max="100">')
  + row('SFX volume', '<input type="range" name="sfx" min="0" max="100">')
  + row('Card handling', '<select name="hand"><option value="line" data-t>Horizontal line</option><option value="curve" data-t>Bended curve</option></select>')
  + row('Roulette style', '<select name="roulette"><option value="classic" data-t>Classic</option><option value="chamber" data-t>Chamber</option></select>')
  + row('Screen shake', '<input type="checkbox" name="shake">')
  + row('Cursor tracking', '<input type="checkbox" name="track">')
  + row('CRT scanlines', '<input type="checkbox" name="scan">')
  + row('Level 15 calm mode', '<input type="checkbox" name="calm">')
  + row('Flashing effects (seizure risk)', '<input type="checkbox" name="flash">')
  + row('Language', '<select name="lang"><option value="en">English</option><option value="fil">Filipino</option></select>')
  + '<button type="button" aria-label="Close"></button>';
document.body.append(gear, panel);

function apply() {
  ost.volume = SET.ost / 100;
  document.documentElement.classList.toggle('notrack', !SET.track);
  document.documentElement.classList.toggle('noscan', !SET.scan);
  document.documentElement.lang = SET.lang;
  document.querySelectorAll('[data-t], #talk, #free, #nevermind, #sort, #shuffle, #uno, #chat button').forEach(el => {
    el.dataset.en ??= el.textContent;
    el.textContent = tr(el.dataset.en);
  });
  $('chat-text').placeholder = SET.lang === 'fil' ? 'May sabihin kay Akira...' : 'Say something to Akira...';
  $('challenge').textContent = tr(started ? 'Resume the match' : 'Challenge Akira');
  gear.setAttribute('aria-label', tr('Settings'));
  if (you) render();
}
panel.querySelectorAll('input, select').forEach(el => {
  if (el.type === 'checkbox') el.checked = SET[el.name]; else el.value = SET[el.name];
  el.oninput = () => {
    SET[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    try { localStorage.setItem('tfp-settings', JSON.stringify(SET)); } catch {}
    apply();
    if (el.name === 'sfx') beep(520);
    if (el.name === 'shake') shake();
  };
});
gear.onclick = () => panel.showModal();
$('mute').addEventListener('click', () => $('mute').classList.toggle('off', ost.muted));
panel.querySelector('button').onclick = () => panel.close();
apply();
// mouse wheel scrolls a big hand now that the scrollbar is gone
$('hand').addEventListener('wheel', e => { $('hand').scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });

// ---------- settings tabs ----------
// Sorts every row into a tab, including rows other scripts add later, so their code stays untouched.
{
  Object.assign(T, { General: 'Pangkalahatan', Audio: 'Tunog', Effects: 'Mga Epekto', Miscs: 'Iba pa' });
  const names = ['General', 'Audio', 'Effects', 'Miscs'];
  const bar = Object.assign(document.createElement('nav'), { className: 'tabs' });
  const pages = names.map(() => Object.assign(document.createElement('section'), { className: 'page' }));
  const show = i => {
    pages.forEach((p, k) => p.hidden = k !== i);
    [...bar.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  };
  names.forEach((n, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: tr(n), onclick: () => show(i) });
    b.dataset.t = ''; b.dataset.en = n;
    bar.append(b);
  });
  panel.querySelector('h2').after(bar, ...pages);
  show(0);

  let inVolume = false; // rows under a "Volume" heading belong to Audio
  const tabFor = el => {
    const field = el.querySelector('input, select')?.name || '';
    const text = `${el.querySelector('[data-en]')?.dataset.en || el.textContent} ${field}`;
    if (/^\s*volume\s*$/i.test(el.textContent)) { inVolume = true; return 1; }
    if (/volume|music|sound|\bsfx\b|\bost\b|voice/i.test(text)) return 1;
    if (/card handling|roulette|language/i.test(text)) return 0;
    if (/shake|scanline|flash|calm|tracking|effect/i.test(text)) return 2;
    return inVolume ? 1 : 3;
  };
  const sort = () => [...panel.children].forEach(el => {
    if (el === bar || pages.includes(el) || el.matches('h2, style, script, [aria-label="Close"]')) return;
    // checkbox-first rows get flipped so every switch sits on the right
    if (el.firstElementChild?.matches('input[type=checkbox]')) el.classList.add('flip');
    pages[tabFor(el)].append(el);
  });
  sort();
  new MutationObserver(sort).observe(panel, { childList: true });
}

// ---------- our own dropdowns: the browser's popup ignores the custom cursor ----------
panel.querySelectorAll('select').forEach(sel => {
  const box = Object.assign(document.createElement('span'), { className: 'pick' });
  const head = Object.assign(document.createElement('button'), { type: 'button' });
  const list = Object.assign(document.createElement('span'), { className: 'list', hidden: true });
  const open = on => { list.hidden = !on; head.setAttribute('aria-expanded', on); };
  const draw = () => {
    head.textContent = sel.selectedOptions[0]?.textContent || '';
    list.replaceChildren(...[...sel.options].map(o => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: o.textContent });
      b.setAttribute('aria-pressed', o.selected);
      b.onclick = e => {
        e.preventDefault();
        sel.value = o.value;
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        draw(); open(false); head.focus();
      };
      return b;
    }));
  };
  head.onclick = e => { e.preventDefault(); draw(); open(list.hidden); };
  box.onkeydown = e => { if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); open(false); } };
  panel.addEventListener('click', e => { if (!box.contains(e.target)) open(false); });
  sel.hidden = true;
  box.append(head, list);
  sel.after(box);
  draw(); open(false);
  new MutationObserver(draw).observe(sel, { childList: true, subtree: true, characterData: true }); // language switch
});
