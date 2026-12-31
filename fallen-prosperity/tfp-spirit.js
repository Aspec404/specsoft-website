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
      else open(name);
    };
    floor.append(b);
  }

  // ---- what each spot opens ----
  const panel = document.createElement('div');
  panel.id = 'spirit-panel'; panel.hidden = true;
  panel.innerHTML = '<section role="dialog" aria-modal="true"><h2></h2><div></div><button>Close</button></section>';
  room.append(panel);
  const [title, body, shut] = panel.firstChild.children;
  let cleanup = null;
  const close = () => { cleanup?.(); cleanup = null; panel.hidden = true; };
  shut.onclick = close;
  panel.onclick = e => { if (e.target === panel) close(); };

  const el = (tag, text = '', parent = body) => {
    const n = document.createElement(tag); n.textContent = text; parent.append(n); return n;
  };
  const any = a => a[Math.random() * a.length | 0];
  const load = () => { try { return JSON.parse(localStorage.getItem('tfp-wishes')) || []; } catch { return []; } };

  const spots = {
    'Memory Wall'() {
      el('p', `Level ${level}. ${coins} Soul Coins. The wall remembers.`);
      for (const [at, text] of [[1, 'The first hand you were dealt.'], [3, 'Akira smiled, and meant it. Maybe.'],
        [5, 'The first time the chamber clicked.'], [8, 'She stopped going easy on you.'],
        [12, 'A seat at the counter that stays yours.'], [15, 'The night you refused to leave.']])
        el('p', level >= at ? text : `Sealed until level ${at}`).className = level >= at ? 'memory' : 'memory sealed';
    },
    'Celestial Spirit Tree'() {
      el('p', 'Hang a wish on the branches. The tree keeps your last 6.');
      const input = el('input'); input.maxLength = 80; input.placeholder = 'I wish...'; input.setAttribute('aria-label', 'Your wish');
      const hang = el('button', 'Hang wish'), list = el('ul');
      const draw = () => { list.textContent = ''; load().forEach(w => el('li', w, list)); };
      hang.onclick = () => {
        const w = input.value.trim(); if (!w) return;
        try { localStorage.setItem('tfp-wishes', JSON.stringify([w, ...load()].slice(0, 6))); } catch { return tfpTapFx.toast('Could not save the wish'); }
        input.value = ''; draw(); tfpTapFx.burst(hang, ['❀', '✿']);
      };
      draw();
    },
    'Astral Observatory'() {
      const note = el('p', 'Tap the stars in order, 1 to 7.'), sky = el('div'); sky.className = 'sky';
      sky.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline/></svg>';
      const line = sky.querySelector('polyline'), pts = [];
      [[12, 70], [28, 40], [45, 55], [52, 18], [68, 42], [88, 25], [80, 78]].forEach(([x, y], i) => {
        const b = el('button', i + 1, sky); b.style.left = x + '%'; b.style.top = y + '%';
        b.onclick = () => {
          if (i !== pts.length) return;
          pts.push(x + ',' + y); b.disabled = true; line.setAttribute('points', pts.join(' '));
          if (pts.length === 7) note.textContent = 'Constellation found: The Gambler’s Crown.';
        };
      });
    },
    'Spirit Plush'() {
      const note = el('p', 'A small rabbit plush. It looks like it has been waiting.');
      const hug = el('button', 'Hug the plush'); let n = 0;
      hug.onclick = () => {
        const lines = ['It is warm. That is strange.', 'One ear flops onto your hand.', 'You hear a tiny sigh.', 'It hugs back. Do not think about it.'];
        note.textContent = `${lines[Math.min(n++, 3)]} (Hugs: ${n})`; tfpTapFx.burst(hug, ['♥']);
      };
    },
    'Gramophone'() {
      // add more records here: ['Name', 'file.mp3', 'length']
      const tracks = [['Main theme', 'tfp-ost.mp3?v=10', '3:21'], ['Lobby', 'tfp-lobby.mp3', '3:25'],
        ['Rock mix', 'tfp-ost-rock.mp3', '4:05'], ['Kitty’s Shop', 'TFP_Kitty_s_Shop_OST.mp3', '3:45']];
      const disc = el('div'); disc.className = 'gp-record';
      const note = el('p', 'Pick a record'); note.className = 'gp-title'; note.setAttribute('aria-live', 'polite');
      const bar = el('div'); bar.className = 'gp-bar';
      const fill = el('div', '', bar);
      const list = el('div'); list.className = 'gp-list';
      const player = new Audio(); player.loop = true; player.volume = .5;
      player.ontimeupdate = () => { fill.style.width = (player.currentTime / player.duration * 100 || 0) + '%'; };
      const wasPlaying = !ost.paused;
      let current = null;
      const rest = () => {
        player.pause(); disc.classList.remove('gp-on'); fill.style.width = '0';
        current?.setAttribute('aria-pressed', 'false'); current = null;
      };
      tracks.forEach(([name, file, length]) => {
        const b = el('button', '', list); b.setAttribute('aria-pressed', 'false');
        el('span', name, b); el('small', length, b);
        b.onclick = async () => {
          if (current === b) { rest(); note.textContent = 'Pick a record'; return; }
          rest();
          if (ost.muted) { note.textContent = 'Unmute the game first'; return; }
          ost.pause(); current = b; player.src = file;
          try {
            await player.play();
            if (current !== b) return;
            b.setAttribute('aria-pressed', 'true'); disc.classList.add('gp-on'); note.textContent = name;
          } catch (e) {
            if (e.name === 'AbortError') return;
            rest(); note.textContent = 'Could not play ' + file.split('?')[0];
          }
        };
      });
      cleanup = () => { rest(); if (wasPlaying) music(); };
    },
    'The Spirit Circle'() {
      el('p', 'Ask the spirits a yes or no question.');
      const input = el('input'); input.maxLength = 120; input.placeholder = 'Will I win tonight?'; input.setAttribute('aria-label', 'Your question');
      const ask = el('button', 'Ask'), answer = el('p'); answer.setAttribute('aria-live', 'polite');
      ask.onclick = () => {
        if (!input.value.trim()) return;
        answer.textContent = any(['Yes. The candles agree.', 'No. Sit this one out.', 'Ask again when she is not listening.',
          'Yes, but it will cost you.', 'The spirits are laughing. That means no.', 'Only if you are brave.']);
        tfpTapFx.burst(ask, ['✧']);
      };
    },
    'Memory Table'() {
      const note = el('p', 'Match all 6 pairs.'), grid = el('div'); grid.className = 'pairs';
      const faces = ['Violet', 'Bone', 'Ash', 'Rose', 'Akira', 'Kitty'];
      const deck = [...faces, ...faces];
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
      let first = null, wait = false, found = 0, tries = 0, timer;
      deck.forEach(face => {
        const b = el('button', '?', grid);
        b.onclick = () => {
          if (wait || b === first?.b || b.disabled) return;
          b.textContent = face;
          if (!first) { first = { b, face }; return; }
          const a = first; first = null; tries++;
          if (a.face === face) {
            a.b.disabled = b.disabled = true;
            if (++found === 6) note.textContent = `All matched in ${tries} tries.`;
          } else { wait = true; timer = setTimeout(() => { a.b.textContent = b.textContent = '?'; wait = false; }, 800); }
        };
      });
      cleanup = () => clearTimeout(timer);
    }
  };
  const open = name => {
    close(); title.textContent = name; body.textContent = '';
    spots[name](); panel.hidden = false; shut.focus();
  };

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
