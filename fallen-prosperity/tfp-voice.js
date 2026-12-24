// Plays Akira's downloaded voice lines. Load last. A line with no file just stays silent.
(() => {
  const ROUTINE = ['Akira plays her card.', 'Akira draws.', 'You draw a card.', 'Akira deals the cards.', 'Akira watches your hands.'];
  const heard = new Map(), player = new Audio();
  const sayBefore = say;
  say = (third, first, eye) => {
    const done = sayBefore(third, first, eye), id = sayId;
    player.pause();
    if (!first) return done;
    setTimeout(() => {
      if (id !== sayId || ost.muted || !SET.sfx) return;
      // no NPC energy: small talk is only voiced sometimes, and no clip repeats within 4 minutes
      if (ROUTINE.includes(third) && Math.random() > .45) return;
      const file = voiceId(first);
      if (Date.now() - (heard.get(file) || -1e9) < 240000) return;
      heard.set(file, Date.now());
      player.src = `akira-voice-lines/${file}.wav`;
      player.volume = Math.min(1, SET.sfx / 70);
      player.play().catch(() => {});
    }, 1120); // right as her words appear
    return done;
  };
  // counter talk waits for her to finish before the next line
  lines = async list => {
    for (const [third, first, eye] of list) {
      say(third, first, eye);
      await wait(2800);
      while (!player.paused && !player.ended) await wait(200);
    }
  };
})();
