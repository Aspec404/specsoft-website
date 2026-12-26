// Main menu. Loads last.
(() => {
  // EDIT ME: who made what (one name or reference per line)
  const CREDITS = [
    ['Creation by', 'SPECSOFT Productions Team'],
    ['Lead Developer', 'Aspec_404'],
    ['Development Team', 'RIASEC, Anthrospec, Nxyon, Sorachii'],
    ['Quality Assurance', 'Solarnamer, Zulia'],
    ['OST Team', 'AspecLite, Voxel×64'],
    ['Honorable Credits', 'Chara, Verdancyx, Mainframe, Theodore, Andea, Inaproporiate Name, Escobedo, Halyova, mith0809'],
    ['References and inspirations', 'Mattel: UNO\nGameboyJones: Jackpot Hakari dance meme\nDrunken Goddess Reflux: inspiration'],
    ['Fonts', 'Chakra Petch and Rubik Glitch, Google Fonts (SIL Open Font License)'],
    ['Online services', 'supabase-js (MIT License)']
  ];
  // achievements stay unlocked even after a new life
  const DONE = 'tfp-achievements';
  const LIST = [
    ['star', 'First steps', 'Reach level 2', () => level >= 2],
    ['flower', 'Getting serious', 'Reach level 5', () => level >= 5],
    ['moon', 'Halfway there', 'Reach level 10', () => level >= 10],
    ['crown', 'Top of the bar', 'Reach level 20', () => level >= 20],
    ['dice', 'Full pockets', 'Hold 500 coins', () => coins >= 500],
    ['heart', 'Blessed', 'Own a Cross', () => cross >= 1],
    ['skull', 'Room for one more', 'Buy a save slot', () => SLOTS.length > 1],
    ['butterfly', 'Cozy spirit', 'Sit on the Spirit Couch', null]
  ];
  const unlocked = () => { try { return new Set(JSON.parse(localStorage.getItem(DONE)) || []); } catch { return new Set(); } };
  function check(extra) {
    const got = unlocked(), size = got.size;
    LIST.forEach(([id, , , test]) => { if (id === extra || test?.()) got.add(id); });
    if (got.size > size) try { localStorage.setItem(DONE, JSON.stringify([...got])); } catch {}
    return got;
  }
  const draw = render;
  render = () => { draw(); check(); };
  if (window.tfpCouch) { const sit = tfpCouch.sit; tfpCouch.sit = () => { check('butterfly'); return sit(); }; }
  check();

  const SKIP = 'tfp-skip-menu';
  // loading a slot or starting over reloads the page: go straight into the game then
  const reload = restart;
  restart = data => { try { sessionStorage.setItem(SKIP, '1'); } catch {} reload(data); };
  try { if (sessionStorage.getItem(SKIP)) { sessionStorage.removeItem(SKIP); return; } } catch {}

  const menu = document.createElement('div');
  menu.id = 'menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Main menu');
  menu.innerHTML = `
    <i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i>
    <div class="menu-col">
      <h1><small>The</small>Fallen <br>Prosperity</h1>
      <i class="bow"></i>
      <button type="button" data-go="continue">Continue<small></small></button>
      <button type="button" data-go="new">Start a new life</button>
      <button type="button" data-go="achievements">Achievements<small></small></button>
      <button type="button" data-go="settings">Settings</button>
      <button type="button" data-go="credits">Credits &amp; Attributions</button>
      <p class="menu-note" role="alert"></p>
    </div>`;
  const credits = document.createElement('dialog');
  credits.id = 'credits';
  credits.innerHTML = '<h2>Credits &amp; Attributions</h2><dl></dl><button type="button">Close</button>';
  for (const [role, who] of CREDITS) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = role; dd.textContent = who;
    credits.querySelector('dl').append(dt, dd);
  }
  credits.querySelector('button').onclick = () => credits.close();
  const trophies = document.createElement('dialog');
  trophies.id = 'trophies';
  trophies.innerHTML = '<h2>Achievements</h2><p></p><progress></progress><ul></ul><button type="button">Close</button>';
  trophies.querySelector('button').onclick = () => trophies.close();
  function showTrophies() {
    const got = check();
    trophies.querySelector('p').textContent = `${got.size} of ${LIST.length} unlocked`;
    Object.assign(trophies.querySelector('progress'), { max: LIST.length, value: got.size });
    trophies.querySelector('ul').replaceChildren(...LIST.map(([id, name, how]) => {
      const li = document.createElement('li');
      li.className = got.has(id) ? 'got' : 'locked';
      li.innerHTML = `<img src="tfp-ach-${id}.png" alt=""><span><b>${name}</b>${how}<em>${got.has(id) ? 'Unlocked' : 'Locked'}</em></span>`;
      return li;
    }));
    trophies.showModal();
  }
  document.body.append(menu, credits, trophies);
  // keep keyboard and screen readers on the menu while it is up
  const behind = [...document.body.children].filter(el => el !== menu && el.tagName !== 'DIALOG' && el.tagName !== 'SCRIPT' && !el.inert);
  behind.forEach(el => el.inert = true);

  const go = name => menu.querySelector(`[data-go="${name}"]`);
  const note = menu.querySelector('.menu-note');
  const close = async () => {
    behind.forEach(el => el.inert = false);
    menu.style.pointerEvents = 'none';
    await menu.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished;
    menu.remove();
  };

  if (saved) go('continue').querySelector('small').textContent = `Level ${level}, ${coins} coins`;
  else go('continue').hidden = true;
  go('continue').onclick = close;

  let armed = false;
  go('new').onclick = () => {
    if (!saved) return close();
    if (!armed) {
      armed = true;
      go('new').textContent = 'Yes, start over';
      note.textContent = lastSoul() ? 'This is your last soul. Every save slot will be erased.'
        : started ? 'Your level resets and leaving this match costs 1 soul. Press again to confirm.'
        : 'Your level resets. Coins, cards and Crosses stay. Press again to confirm.';
      return;
    }
    leave(keep());
  };

  go('settings').onclick = () => {
    const gear = document.querySelector('#gear, #settings, #cog') ||
      document.querySelector('body > button.orb:not(#mute, #disk, #fs)');
    if (!gear) { note.textContent = 'Settings could not be opened from here.'; return; }
    gear.click();
  };
  go('achievements').querySelector('small').textContent = `${check().size} of ${LIST.length} unlocked`;
  go('achievements').onclick = showTrophies;
  go('credits').onclick = () => credits.showModal();
  go(saved ? 'continue' : 'new').focus({ preventScroll: true });
})();
