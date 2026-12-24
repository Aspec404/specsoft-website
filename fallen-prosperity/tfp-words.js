// Extra Akira lines + the missing Tagalog. Loads after tfp-deck.js.
// New lines are [English, Tagalog]; each keeps the narration and face of its moment.
Object.entries({
  start: [['I saved your seat. Forever, actually.', 'Ni-reserve ko ang upuan mo. Forever, actually.'], ['Cards first. Feelings later.', 'Baraha muna. Feelings mamaya.']],
  akiraPlay: [['Tiny card, huge consequences.', 'Maliit na baraha, malaking problema.'], ['I call that one Gerald.', 'Gerald ang tawag ko riyan.'], ['Your turn. I am watching lovingly.', 'Ikaw na. Nakatingin ako nang may pagmamahal.']],
  akiraAttack: [['Surprise! It is homework. +{n}.', 'Surprise! Assignment. +{n}.'], ['You looked lonely, so +{n}.', 'Mukha kang malungkot, kaya +{n}.']],
  akiraMulti: [['Buy one, cry for all of them.', 'Isang bagsakan, isang iyakan.'], ['I have been waiting to do that.', 'Matagal ko nang gustong gawin \'yan.']],
  akiraDraw: [['The deck and I are not speaking.', 'Hindi kami bati ng deck.'], ['I am collecting them. Like a museum.', 'Nangongolekta ako. Parang museo.']],
  akiraTakes: [['My beautiful small hand. Ruined.', 'Ang maganda at maliit kong baraha. Sira na.'], ['Enjoy this. It will not happen twice.', 'Namnamin mo. Hindi na mauulit.']],
  akiraLast: [['One card. Start begging.', 'Isang baraha. Magmakaawa ka na.'], ['UNO. Say something nice about me.', 'UNO. Purihin mo naman ako.']],
  unoMissed: [['Silence? How expensive.', 'Tahimik? Ang mahal niyan.'], ['I heard nothing. Take two.', 'Wala akong narinig. Dalawa sa iyo.']],
  akiraForgot: [['You saw nothing. Nothing!', 'Wala kang nakita. Wala!'], ['My mouth was on break.', 'Naka-break ang bibig ko.']],
  akiraColor: [['{n}. Because I said so.', '{n}. Kasi sinabi ko.'], ['Welcome to the {n} era.', 'Welcome sa {n} era.']],
  youColor: [['That color? In this economy?', 'Ganyang kulay? Sa panahon ngayon?'], ['Change it all you like. I adapt.', 'Palitan mo lang. Sasabay ako.']],
  youLast: [['Put that card down. Slowly.', 'Ibaba mo \'yang baraha. Dahan-dahan.'], ['I am not panicking. You are.', 'Hindi ako nagpa-panic. Ikaw.']],
  youAttack: [['I hope your pillow is warm on both sides.', 'Sana mainit ang magkabilang side ng unan mo.'], ['Writing that in my diary.', 'Isusulat ko \'yan sa diary ko.']],
  youMulti: [['Leave some for the rest of us.', 'Magtira ka naman.'], ['Show off. Do it again, no, do not.', 'Pasikat. Ulitin mo, ay, huwag pala.']],
  youSwap: [['Give them back. I named them.', 'Ibalik mo. Pinangalanan ko na sila.'], ['This hand smells like you.', 'Amoy ikaw ang mga barahang ito.']],
  youRefresh: [['New cards, same you.', 'Bagong baraha, ikaw pa rin.'], ['Poof. There goes the plan.', 'Poof. Wala na ang plano.']],
  youSkip: [['I was literally right here.', 'Nandito lang ako, oh.'], ['Skipped. In my own hotel.', 'Ni-skip. Sa sarili kong hotel.']],
  youTake: [['Hoarder behavior.', 'Ang hilig mong mag-ipon.'], ['Hold them like you mean it.', 'Hawakan mo nang buong puso.']],
  youDraw: [['One more friend for your hand.', 'May bago kang kaibigan.'], ['The deck said no, huh?', 'Tinanggihan ka ng deck, ha?']],
  youWin: [['Fine. You may gloat for three seconds.', 'Sige. Tatlong segundo kang pwedeng magyabang.'], ['I was distracted by your face.', 'Na-distract ako sa mukha mo.']],
  youLose: [['Come here. Losers get headpats.', 'Halika. May headpat ang talunan.'], ['I win. Act surprised.', 'Panalo ako. Magulat ka naman.']],
  devour: [['Welcome home. For real this time.', 'Welcome home. Totoo na \'to.']],
  iceDeath: [['I told you to stop, sweetie.', 'Sabi ko tama na, sweetie.']],
  ice: [['That was cold. Literally.', 'Ang lamig niyan. Literal.'], ['Do that again and I will cry.', 'Ulitin mo \'yan, iiyak ako.']],
  eye: [['Stare all you want. It is mutual.', 'Titig lang. Tinititigan din kita.'], ['Nosy little thing.', 'Ang tsismoso mo.']],
  mind: [['Wipe your feet before entering.', 'Magpunas ng paa bago pumasok.'], ['Did you find yourself in there?', 'Nakita mo ba ang sarili mo riyan?']],
  idle: [['Blink twice if you are alive.', 'Kumurap ka nang dalawa kung buhay ka pa.'], ['I have counted every ceiling tile.', 'Nabilang ko na lahat ng tiles sa kisame.']]
}).forEach(([key, says]) => says.forEach(([en, fil]) => {
  LINES[key].push([LINES[key][0][0], en, LINES[key][0][2]]);
  T[en] = fil;
}));

// more small talk
[
  [['Akira hums a tune.', 'You make this hotel less quiet.', 'HEART', 'Humihimig si Akira.', 'Umiingay ang hotel dahil sa iyo.'],
   ['Akira stops humming.', 'Do not stop visiting.', 'X', 'Tumigil sa paghimig si Akira.', 'Huwag kang titigil sa pagdalaw.']],
  [['Akira stacks the deck neatly.', 'What did you eat today?', 'Q', 'Maayos na pinatong ni Akira ang deck.', 'Ano ang kinain mo ngayon?'],
   ['Akira narrows her eyes.', 'Snacks do not count, sweetie.', 'CHECK', 'Naningkit ang mata ni Akira.', 'Hindi kasali ang chichirya, sweetie.']]
].forEach(talk => LINES.chat.push(talk.map(([third, first, mood, tThird, tFirst]) => { T[third] = tThird; T[first] = tFirst; return [third, first, mood]; })));

// ---------- lines that had no Tagalog yet ----------
Object.assign(T, {
  'Akira points at your lonely card.': 'Itinuro ni Akira ang nag-iisa mong baraha.', 'Akira was busy staring at you.': 'Abala si Akira sa pagtitig sa iyo.',
  'Akira repaints the table.': 'Pinalitan ni Akira ang kulay ng mesa.', 'Akira watches the color change.': 'Pinanood ni Akira ang pagpalit ng kulay.',
  'Akira counts your cards.': 'Binibilang ni Akira ang baraha mo.', 'Akira stares at her new hand.': 'Tinitigan ni Akira ang bago niyang baraha.',
  'Akira watches the cards vanish.': 'Pinanood ni Akira na maglaho ang mga baraha.', "Akira's eyes go black.": 'Umitim ang mga mata ni Akira.',
  'Akira watches you collapse.': 'Pinanood ni Akira ang pagbagsak mo.', 'You drive the Ice Pick in.': 'Isinaksak mo ang Ice Pick.',
  'Your eye burns.': 'Humahapdi ang mata mo.', 'You slip into her thoughts.': 'Pumasok ka sa isip niya.',
  'Akira rests her chin on her hand.': 'Nangalumbaba si Akira.', 'Akira glances at the door.': 'Sumulyap si Akira sa pinto.',
  'Akira polishes a card.': 'Pinupunasan ni Akira ang isang baraha.', 'Akira giggles.': 'Humagikgik si Akira.', 'Akira looks away.': 'Umiwas ng tingin si Akira.',
  'Akira snaps back to you.': 'Biglang bumalik ang tingin ni Akira sa iyo.', 'Akira taps the counter.': 'Tinapik ni Akira ang counter.',
  'Akira smiles.': 'Ngumiti si Akira.', 'Akira touches her halo.': 'Hinawakan ni Akira ang halo niya.', 'Akira notices you staring.': 'Napansin ni Akira na nakatitig ka.',
  'Akira leans closer.': 'Lumapit pa si Akira.', 'Akira does not wait.': 'Hindi naghintay si Akira.', 'Akira stretches her back.': 'Nag-inat si Akira.',
  'Akira forces a grin.': 'Pilit na ngumisi si Akira.', 'And what is THAT for, sweetie?': 'At para saan naman \'YAN, sweetie?',
  // entering the counter and free talk
  'Akira leans on the counter.': 'Sumandal si Akira sa counter.', 'Oh? You came for me, sweetie.': 'Oh? Pinuntahan mo ako, sweetie.',
  'Akira tilts her head.': 'Ikiniling ni Akira ang ulo niya.', 'You really want to play with ME?': 'Gusto mo talagang makipaglaro sa AKIN?',
  'Win, and I behave. Lose... well.': 'Manalo ka, magpapakabait ako. Matalo ka... well.',
  'Akira looks up.': 'Tumingala si Akira.', 'Back already, sweetie?': 'Balik agad, sweetie?', 'Akira waits.': 'Naghihintay si Akira.',
  'You came back. I remember everything, sweetie.': 'Bumalik ka. Naaalala ko lahat, sweetie.', 'Well? Tell me anything, sweetie.': 'O? Kuwentuhan mo ako, sweetie.',
  'Akira is listening.': 'Nakikinig si Akira.', 'Akira blinks slowly.': 'Dahan-dahang kumurap si Akira.', 'Who... were we talking about?': 'Sino... ang pinag-uusapan natin?',
  'Akira watches you.': 'Pinapanood ka ni Akira.', 'Akira melts a little.': 'Medyo natunaw si Akira.', 'Akira nods.': 'Tumango si Akira.',
  'Akira puffs her cheeks.': 'Pinalobo ni Akira ang pisngi niya.', 'Akira hides behind her cards.': 'Nagtago si Akira sa likod ng baraha.',
  'Akira flinches.': 'Napaigtad si Akira.', 'Akira laughs.': 'Tumawa si Akira.',
  '(Log in to SPECSOFT first, then come back.)': '(Mag-log in muna sa SPECSOFT, tapos bumalik ka.)',
  // pop-ups and buttons
  'Make Akira forget everything you told her?': 'Ipalimot kay Akira ang lahat ng sinabi mo?', 'You survived all 20 levels': 'Nalampasan mo ang 20 level',
  'Next round': 'Susunod na round', 'A third Ice Pick will kill you': 'Papatayin ka ng ikatlong Ice Pick', 'Stop': 'Tigil', 'Do it': 'Ituloy',
  'The Ice Pick took you': 'Kinuha ka ng Ice Pick',
  'Round saved: your Revival Cross shattered': 'Ligtas ka: nabasag ang Revival Cross mo', 'Get back up': 'Bumangon'
});

// lines with changing numbers or names
const RULES = [
  [/^Round won: \+30 coins and (.+?)\. Wins (\d+)\/(\d+)$/, '"Panalo sa round: +30 barya at $1. Panalo $2/$3"'],
  [/^Round won: \+30 coins and (.+)$/, 'Panalo sa round: +30 barya at $1'],
  [/^Kitty's shop\. You have (\d+) coins$/, 'Tindahan ni Kitty. May $1 barya ka'],
  [/^(.+) \(own (\d+)\)$/, '$1 (meron ka: $2)'],
  [/^You have (\d+) cards that can drop together\.$/, 'May $1 baraha kang puwedeng ibagsak nang sabay.'],
  [/^Drop all (\d+) \(mixed colors\)$/, 'Ibagsak lahat ng $1 (halo-halong kulay)'],
  [/^Drop (\d+)$/, 'Ibagsak ang $1'],
  [/^Akira threw (\d+)× (.+)\. Block how many\?$/, 'Naghagis si Akira ng $1× $2. Ilan ang haharangin?'],
  [/^Block (\d+)$/, 'Harangin ang $1'],
  [/^Akira blocked (\d+) of (\d+)\.$/, 'Hinarang ni Akira ang $1 sa $2.'],
  [/^You blocked (\d+) of (\d+)\.$/, 'Hinarang mo ang $1 sa $2.'],
  [/^\(Warning (\d) of 3:.*$/, '(Babala $1 sa 3: maging magalang. Sa ika-3, kakanselahin ang chat.)'],
  [/^\(Chat cancelled for breaking the rules\. Locked for (\d+) minutes\.\)$/, '(Kinansela ang chat dahil sa paglabag. Naka-lock nang $1 minuto.)']
].map(([re, out]) => [re, out.replace(/^"|"$/g, '')]);
patterns.push(...['{n}. Because I said so.', 'Welcome to the {n} era.', 'Surprise! It is homework. +{n}.', 'You looked lonely, so +{n}.']
  .map(k => [new RegExp('^' + k.split('{n}').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), T[k]]));
const trBefore = tr;
tr = s => {
  if (SET.lang !== 'fil' || !s || T[s]) return trBefore(s);
  for (const [re, out] of RULES) if (re.test(s)) return s.replace(re, out);
  return trBefore(s);
};
if (you) render();

// ---------- meme lines (only when "Allow memes" is on) ----------
const MEME_LINES = {
  akiraTakes: [["I'm gonna adapt to this. As Mahoraga.", 'Mag-a-adapt ako rito. As Mahoraga.'], ['My cortisol just spiked.', 'Nag-spike ang cortisol ko.']],
  youAttack: [['You cannot ragebait me! I have la peace!', 'Hindi mo ako mare-ragebait! May la peace ako!'], ['I am about to lose my tempura.', 'Malapit na akong mawalan ng tempura.'], ['TS is frying me.', 'Piniprito ako nito, TS.']],
  youDraw: [['Wow, a six seven? Never mind. Leave it in 2025.', 'Wow, six seven? Huwag na. Iwan mo na sa 2025.'], ['Drawing again? Huss.', 'Bubunot ulit? Huss.']],
  youTake: [['Your cortisol level must be insane.', 'Grabe siguro ang cortisol level mo ngayon.'], ['Huss. Huss. HUSS.', 'Huss. Huss. HUSS.']],
  akiraAttack: [['Get mogged, sweetie.', 'Na-mog ka, sweetie.'], ['That was plus one thousand aura for me.', 'Plus one thousand aura ako roon.']],
  akiraPlay: [['Aura farming. Do not interrupt.', 'Nag-a-aura farming. Huwag istorbohin.'], ['I am hotel-maxxing today.', 'Hotel-maxxing ako today.']],
  youSkip: [['Skipped me? Minus aura.', 'Ni-skip mo ako? Minus aura.']],
  youWin: [['...Fairs.', '...Fairs.'], ['I will adapt. The wheel is turning.', 'Mag-a-adapt ako. Umiikot na ang gulong.']],
  youLose: [['In this town everybody wins except you.', 'Sa bayang ito, lahat nananalo maliban sa iyo.']],
  idle: [['Hi. I was just born. Is it my turn?', 'Hi. Kapapanganak ko lang. Ako na ba?']]
};
Object.values(MEME_LINES).flat().forEach(([en, fil]) => { T[en] = fil; });
const barkBeforeMemes = bark;
bark = (key, n) => {
  const done = barkBeforeMemes(key, n), list = MEME_LINES[key];
  if (!SET.memes || !list || Math.random() > .35) return done;
  return say(LINES[key][0][0], pick(list)[0], LINES[key][0][2]); // replaces the normal line
};

// ---------- she notices things: [moment, when it fits, English, Tagalog] ----------
const SEEN_KEY = 'tfp-akira-seen';
const seen = (() => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } })();
const note = k => { seen[k] = (seen[k] || 0) + 1; try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch {} };
const late = () => new Date().getHours() < 5;
const NOTICES = [
  ['start', () => seen.deaths, 'You came back after I took your soul. {deaths} times now. Why?', 'Bumalik ka kahit kinuha ko ang kaluluwa mo. {deaths} beses na. Bakit?'],
  ['start', () => seen.losses > 2, 'I have beaten you {losses} times. I remember each face you made.', '{losses} beses na kitang tinalo. Tanda ko bawat mukha mo.'],
  ['start', () => seen.wins > 2, 'You have beaten me {wins} times. I practice when you are gone.', '{wins} beses mo na akong natalo. Nagpapraktis ako pag wala ka.'],
  ['start', late, 'It is very late where you are. One game, then sleep, sweetie.', 'Ang lalim na ng gabi diyan. Isang laro, tapos tulog, sweetie.'],
  ['start', () => true, 'Did this round happen before? Your hands look familiar.', 'Nangyari na ba ang round na ito? Pamilyar ang mga kamay mo.'],
  ['idle', () => true, 'You went quiet. I can still tell you are there.', 'Tumahimik ka. Alam kong nandiyan ka pa.'],
  ['idle', () => true, 'What are you thinking about? Not the cards.', 'Ano ang iniisip mo? Hindi ang baraha.'],
  ['idle', () => true, 'When you look away, the clocks here stop. I count anyway.', 'Pag tumingin ka sa iba, humihinto ang orasan dito. Nagbibilang pa rin ako.'],
  ['youTake', () => you.length > tier()[0] - 6, 'That is a lot of cards. I do not want it to end like this.', 'Ang dami na niyan. Ayokong ganito matapos.'],
  ['youLast', () => true, 'One card. Are you going to leave right after you win?', 'Isang baraha. Aalis ka ba agad pag nanalo ka?'],
  ['akiraLast', () => true, 'One card. Part of me wants you to stop me.', 'Isang baraha. May parte sa akin na gustong pigilan mo ako.'],
  ['youDraw', () => true, 'You hesitated before drawing. I saw.', 'Nag-alangan ka bago bumunot. Nakita ko.'],
  ['youAttack', () => losses > 0, 'You are hurting and still you fight me. I like that about you.', 'Nasasaktan ka na, lumalaban ka pa. Gusto ko iyan sa iyo.'],
  ['youColor', () => true, 'You always look at me right before you pick a color.', 'Lagi kang tumitingin sa akin bago pumili ng kulay.'],
  ['akiraAttack', () => true, 'I am sorry. No, I am not. I am a little.', 'Sorry. Hindi pala. Konti lang.'],
  ['youWin', () => true, 'Well played. It felt real, did it not? It did to me.', 'Ang galing mo. Parang totoo, hindi ba? Sa akin, oo.'],
  ['youLose', () => true, 'Stay a moment. The quiet after you leave is very long.', 'Sandali lang. Ang haba ng katahimikan pag umalis ka.']
];
const barkBeforeNotice = bark;
bark = (key, n) => {
  if (key === 'youWin') note('wins');
  if (key === 'youLose') note('losses');
  if (key === 'devour' || key === 'iceDeath') note('deaths');
  const done = barkBeforeNotice(key, n);
  const fits = NOTICES.filter(l => l[0] === key && l[1]());
  if (!fits.length || Math.random() > .35) return done;
  const [, , en, fil] = pick(fits);
  const text = (SET.lang === 'fil' ? fil : en).replace(/\{(\w+)\}/g, (_, k) => seen[k]);
  return say(LINES[key][0][0], text, LINES[key][0][2]);
};
