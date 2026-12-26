// Sitting on the Spirit Couch (first-person view inside the spirit room)
(() => {
  const couch = document.createElement('div');
  couch.id = 'couch'; couch.hidden = true;
  couch.innerHTML = '<div class="couch-scroll"><div class="couch-stage">' +
    '<button type="button" id="journal" class="spot" aria-label="Akira\'s Journal"></button></div></div>' +
    '<button type="button" id="stand">Stand up</button>';
  document.getElementById('spirit').append(couch);
  const scroll = couch.querySelector('.couch-scroll');
  const journal = couch.querySelector('#journal');
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let moving = false;

  journal.onclick = () => {
    tfpTapFx.burst(journal, ['♥', '✧', '❀']);
    tfpTapFx.toast("Akira's Journal: coming soon");
  };

  async function sit() {
    if (moving || !couch.hidden) return;
    moving = true;
    couch.style.opacity = 0;
    couch.hidden = false;
    // start centred on the journal (matters on tall phone screens)
    scroll.scrollLeft = journal.offsetLeft + journal.offsetWidth / 2 - scroll.clientWidth / 2;
    // a little downward settle, like dropping onto the cushions
    if (!calm()) scroll.animate([{ translate: '0 -28px', scale: 1.08 }, { translate: '0 0', scale: 1 }],
      { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' });
    await couch.animate([{ opacity: 0 }, { opacity: 1 }], 500).finished;
    couch.style.opacity = '';
    moving = false;
    document.getElementById('stand').focus({ preventScroll: true });
  }

  async function stand() {
    if (moving || couch.hidden) return;
    moving = true;
    if (calm()) await couch.animate([{ opacity: 1 }, { opacity: 0 }], 350).finished;
    else {
      // camera gets up: lean forward, then rise (the room slides down past you) and fade into the hall
      const rise = scroll.animate([
        { translate: '0 0', scale: 1 },
        { translate: '0 -3%', scale: 1.06, offset: .2 },
        { translate: '0 24%', scale: 1.14 }
      ], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
      const out = couch.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }],
        { duration: 900, fill: 'forwards' });
      await out.finished;
      couch.hidden = true;
      rise.cancel(); out.cancel();
    }
    moving = false;
  }

  document.getElementById('stand').onclick = stand;
  addEventListener('keydown', e => { if (e.key === 'Escape') stand(); });
  window.tfpCouch = { sit, stand };
})();
