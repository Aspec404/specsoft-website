// The spirit room behind the hallway
(() => {
  const LOCKED_UNTIL_RANK_5 = false; // set true to lock the hallway again
  const hall = document.getElementById('hall');
  const stage = hall.querySelector('.stage');
  const door = document.getElementById('door');

  const room = document.createElement('div');
  room.id = 'spirit'; room.hidden = true;
  room.innerHTML = '<button id="spirit-back">← Back to the bar</button><div class="spirit-stage"></div>';
  const dark = document.createElement('div');
  dark.id = 'walk-dark';
  document.body.append(room, dark);
  const floor = room.querySelector('.spirit-stage');

  // name, left %, top %, effect
  for (const [name, x, y, bits] of [
    ['Memory Wall', 24.9, 35, '✦❀'], ['Celestial Spirit Tree', 55.4, 25, '❀✿'],
    ['Astral Observatory', 79.5, 38.5, '✦✧'], ['Spirit Plush', 93.5, 52.8, '♥🐇'],
    ['Gramophone', 89.5, 74, '♪♫'], ['The Spirit Circle', 51.2, 82.5, '👻✧'],
    ['Memory Table', 23.4, 87.7, '✦♥'], ['Spirit Couch', 24.5, 57.4, '♥✧']
  ]) {
    const b = document.createElement('button');
    b.className = 'spot spirit-spot'; // same circle as the lobby
    b.setAttribute('aria-label', name);
    b.style.left = x + '%'; b.style.top = y + '%';
    b.onclick = () => {
      tfpTapFx.burst(b, [...bits]);
      if (name === 'Spirit Couch') tfpCouch.sit();
      else tfpTapFx.toast(name + ': coming soon');
    };
    floor.append(b);
  }

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fade = (from, to, ms) => dark.animate([{ opacity: from }, { opacity: to }], { duration: ms, fill: 'forwards' }).finished;
  let moving = false;

  door.onclick = async () => {
    if (moving) return;
    if (LOCKED_UNTIL_RANK_5) return tfpTapFx.toast('🔒 Unlocks at Rank 5');
    moving = true;
    tfpTapFx.burst(door, ['👻', '✧']);

    // walk: centre the doorway, move closer, bob with each step
    let walk;
    if (!calm()) {
      const r = door.getBoundingClientRect();
      const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
      stage.style.transformOrigin = door.style.left + ' ' + door.style.top;
      walk = stage.animate([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => {
        const t = i / 8;
        return { scale: 1 + 3.5 * t * t, translate: `${dx * t}px ${dy * t + (i % 2 ? 10 : 0)}px` };
      }), { duration: 2200, easing: 'ease-in-out', fill: 'forwards' });
      await new Promise(done => setTimeout(done, 1500));
    }
    await fade(0, 1, 700);
    hall.hidden = true; room.hidden = false;
    walk?.cancel(); stage.style.transformOrigin = '';
    room.scrollTo((floor.offsetWidth - innerWidth) / 2, (floor.offsetHeight - innerHeight) / 2);
    if (!calm()) floor.animate([{ scale: 1.2 }, { scale: 1 }], { duration: 1200, easing: 'ease-out' });
    await fade(1, 0, 800);
    moving = false;
  };

  // two doors that slam shut while the room swaps behind them
  const doors = document.createElement('div');
  doors.id = 'slam'; doors.hidden = true;
  doors.innerHTML = '<div></div><div></div>';
  document.body.append(doors);

  document.getElementById('spirit-back').onclick = async () => {
    if (moving) return;
    moving = true;
    if (calm()) {
      await fade(0, 1, 400);
      room.hidden = true; hall.hidden = false;
      await fade(1, 0, 500);
    } else {
      doors.hidden = false;
      const shut = [...doors.children].map((d, i) => d.animate(
        [{ translate: (i ? 101 : -101) + '% 0' }, { translate: '0 0' }],
        { duration: 380, easing: 'cubic-bezier(.7,0,1,.6)', fill: 'forwards' }));
      await Promise.all(shut.map(a => a.finished));
      // the thud
      await doors.animate([0, -10, 8, -5, 2, 0].map(y => ({ translate: '0 ' + y + 'px' })), 300).finished;
      room.hidden = true; hall.hidden = false;
      await new Promise(done => setTimeout(done, 300));
      // doors melt away and the lobby fades in
      const gone = doors.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
      await gone.finished;
      doors.hidden = true;
      gone.cancel(); shut.forEach(a => a.cancel());
    }
    moving = false;
  };
})();
