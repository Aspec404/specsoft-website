// Purple corridor between the cafe and the spirit room. Load right after tfp-spirit.js
(() => {
  const door = document.getElementById('door');
  const spirit = document.getElementById('spirit');
  const walkToSpirit = door.onclick;

  const way = document.createElement('div');
  way.id = 'corridor'; way.hidden = true;
  way.innerHTML = '<button id="corridor-back">← Back to the bar</button><div class="corridor-stage"></div>';
  document.body.append(way);
  const floor = way.querySelector('.corridor-stage');

  const spot = (name, x, y, go) => {
    const b = document.createElement('button');
    b.className = 'spot';
    b.setAttribute('aria-label', name);
    b.dataset.name = name;
    b.style.left = x + '%'; b.style.top = y + '%';
    b.onclick = go;
    floor.append(b);
  };
  spot('Spirit Room', 52.3, 55, () => walkToSpirit());
  spot("Kitty's Store", 84, 58, () => { way.hidden = true; document.getElementById('shop').click(); });
  spot("Mimi's Lounge", 17, 53, () => tfpTapFx.toast("Mimi's Lounge: coming soon"));

  // leave the corridor once the spirit room is on screen
  new MutationObserver(() => { if (!spirit.hidden) way.hidden = true; })
    .observe(spirit, { attributes: true, attributeFilter: ['hidden'] });

  door.onclick = () => {
    way.hidden = false;
    way.scrollTo((floor.offsetWidth - innerWidth) / 2, (floor.offsetHeight - innerHeight) / 2);
  };
  document.getElementById('corridor-back').onclick = () => { way.hidden = true; };
})();
