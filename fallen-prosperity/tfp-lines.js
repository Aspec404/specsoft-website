// Akira's dialogue pack. Format: [narration, what she says, mood]. {n} = a number.
const LINES = (() => {
  const set = (mood, third, ...says) => says.map(s => [third, s, mood]);
  return {
    start: [...set('HI', 'Akira shuffles the deck.', "I've been waiting for you, sweetheart.", 'Sit. Let me look at you.', 'A new round. A new chance to keep you.'),
      ...set('CHECK', 'Akira deals the cards.', 'No peeking, sweetie.', 'I shuffled with love. Mostly.')],
    akiraPlay: [...set('CHECK', 'Akira plays her card.', 'Your turn, sweetie.', 'Neat, is it not?', 'Take your time. I have forever.'),
      ...set('X', 'Akira watches your hands.', 'Your fingers are shaking.', 'What are you hiding from me?')],
    akiraAttack: [...set('HEART', 'Akira slides a card forward.', 'Take it for me, sweetie. +{n}.', 'A little present. +{n}.'),
      ...set('GLEE', 'Akira laughs softly.', '+{n}! Hold them close.', 'More cards, more time with me. +{n}.')],
    akiraMulti: set('GLEE', 'Akira slams down {n} cards.', 'Did that scare you?', 'All at once, just for you.', 'I was saving those.'),
    akiraDraw: set('Q', 'Akira draws.', 'Hm. The deck is being shy.', 'Do not look so pleased.', 'One more will not hurt.'),
    akiraTakes: set('OW', 'Akira gathers the stack.', 'Ow. You meanie.', 'You did that on purpose!', 'I will remember this, sweetie.'),
    akiraLast: set('HEART', 'Akira holds up one card.', 'UNO! Scared?', 'Say goodbye to your lead, sweetie.'),
    unoMissed: set('GLEE', 'Akira points at your lonely card.', 'You forgot to shout! Two more, sweetie.', 'Too slow! +2 for you.'),
    akiraForgot: set('PEEK', 'Akira was busy staring at you.', 'Wait, I forgot to say it! ...+2.', 'That was your fault. You distracted me.'),
    akiraColor: set('CHECK', 'Akira repaints the table.', '{n} suits me better.', 'Now it is {n}, sweetie.'),
    youColor: set('Q', 'Akira watches the color change.', 'Running to a new color?', 'Sneaky, sweetheart.'),
    youLast: set('EX', 'Akira counts your cards.', 'One? Already?!', 'Wait, wait. Not so fast.'),
    youAttack: set('OW', 'Akira scowls.', 'Rude, sweetheart.', 'Is that how you treat a lady?', 'Oh, you have claws.'),
    youMulti: set('EX', 'Akira blinks.', 'Where did all of those come from?', 'Greedy, greedy.'),
    youSwap: set('EX', 'Akira stares at her new hand.', 'Those were MINE.', 'You kept these? Really?'),
    youRefresh: set('Q', 'Akira watches the cards vanish.', 'Running from your choices?', 'Fresh cards, same fate.'),
    youSkip: set('OW', 'Akira pouts.', 'You skipped me?', 'Do not ignore me.'),
    youTake: set('GLEE', 'You take the cards.', 'All of those for you, sweetie.', 'They suit you.'),
    youDraw: set('X', 'You draw a card.', 'Nothing to play? Poor thing.', 'Keep drawing. Stay a while.'),
    youWin: set('OW', 'Akira stares at the table.', 'I let you have that one, sweetie.', 'Again. I was not looking.'),
    youLose: set('GLEE', 'Akira smiles sweetly.', 'I can almost taste you, sweetheart.', 'So close. So very close.'),
    devour: set('VOID', "Akira's eyes go black.", 'Now I never have to let you go.'),
    iceDeath: set('VOID', 'Akira watches you collapse.', 'Shh. It only hurts for a moment.'),
    ice: set('SCARED', 'You drive the Ice Pick in.', 'Careful, sweetie. That is MY soul.', 'Stop hurting what is mine!'),
    eye: set('PEEK', 'Your eye burns.', 'Are you peeking at me?', 'Those are private!'),
    mind: set('HEART', 'You slip into her thoughts.', 'Oh? Stay a while.', 'Careful. It is crowded in here.'),
    idle: set('SLEEP', 'Akira dozes off.', 'Wake me when you decide, sweetie.', 'Five more minutes...'),
    chat: [
      [['Akira rests her chin on her hand.', 'Stay a little longer, sweetheart.', 'HEART'], ['Akira glances at the door.', 'Nobody really leaves this place.', 'X']],
      [['Akira polishes a card.', 'Are you eating well, sweetie?', 'Q'], ['Akira giggles.', 'I want your soul nice and healthy.', 'GLEE']],
      [['Akira looks away.', 'People used to pray to me, you know.', 'X'], ['Akira snaps back to you.', 'Now I only need one person.', 'HEART']],
      [['Akira taps the counter.', 'Kitty overcharges you. I checked.', 'CHECK'], ['Akira smiles.', 'Spend it all. Then stay here broke.', 'GLEE']],
      [['Akira touches her halo.', 'It has three sides. One is broken.', 'X'], ['Akira notices you staring.', 'Do not ask which one is me.', 'Q']],
      [['Akira leans closer.', 'What is your favorite color?', 'Q'], ['Akira does not wait.', 'Say violet. Say it.', 'HEART']],
      [['Akira stretches her back.', 'I had wings once. Heavy things.', 'X'], ['Akira forces a grin.', 'Anyway! Cards?', 'CHECK']]
    ]
  };
})();
const lastLine = {}, bags = {};
// shuffle bag: every line of a moment is used once before any of them comes back
function bark(key, n) {
  let bag = bags[key];
  if (!bag?.length) bag = bags[key] = [...LINES[key]].sort(() => Math.random() - .5);
  let line = bag.pop();
  if (line[1] === lastLine[key] && bag.length) { bag.unshift(line); line = bag.pop(); }
  lastLine[key] = line[1];
  const fill = t => t.replace('{n}', n);
  return say(fill(line[0]), fill(line[1]), line[2]);
}

// extra silly lines: same moment, same face, more chaos
Object.entries({
  akiraPlay: ['Behold. A rectangle.', 'I practiced that flick all night.', 'My card is prettier than yours.'],
  akiraAttack: ['Special delivery! +{n}.', 'Collect them all, sweetie. +{n}.', 'No refunds. +{n}.'],
  akiraDraw: ['This deck is bullying me.', 'I meant to do that.', 'Card shopping. Do not judge.'],
  akiraTakes: ['I did not want to win anyway!', 'My hands are too small for this!'],
  youAttack: ['I am telling the turtle.', 'My lawyer is a skeleton. Beware.'],
  youDraw: ['Fishing again, sweetie?', 'The deck does not love you like I do.'],
  youTake: ['Look, you are building a house.', 'So many cards. So few braincells.'],
  youWin: ['The lag. It was the lag.', 'My halo was in my eyes!'],
  youLose: ['Skill issue, sweetheart.', 'Cry. I will collect the tears.'],
  unoMissed: ['Cat got your tongue? Kitty says no.', 'You had ONE job.'],
  idle: ['Did you fall asleep in MY hotel?', 'I aged a hundred years waiting.']
}).forEach(([key, says]) => says.forEach(s => LINES[key].push([LINES[key][0][0], s, LINES[key][0][2]])));
