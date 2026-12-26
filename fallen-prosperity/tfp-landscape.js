// Forces landscape on phones and tablets. Load last.
(() => {
  const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
  const page = document.documentElement;

  const box = document.createElement('dialog');
  box.id = 'rotate';
  box.innerHTML = '<p>Set your phone in landscape mode to play for a better experience or else we will not begin</p>';
  document.body.append(box);

  const sync = () => {
    if (portrait.matches) { if (!box.open) box.showModal(); }
    else if (box.open) box.close();
  };
  box.addEventListener('cancel', e => e.preventDefault());
  box.addEventListener('close', sync);
  portrait.addEventListener('change', sync);
  // if the game opens another popup while upright, put this screen back on top
  new MutationObserver(list => {
    if (portrait.matches && list.some(m => m.target !== box && m.target.tagName === 'DIALOG' && m.target.open)) {
      box.close(); box.showModal();
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

  // browsers only allow full screen + rotation lock from a tap
  const lock = async () => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    try {
      const enter = page.requestFullscreen || page.webkitRequestFullscreen;
      if (enter && !document.fullscreenElement && !document.webkitFullscreenElement) await enter.call(page);
      await screen.orientation?.lock?.('landscape');
    } catch (err) { console.log('Landscape lock not available:', err.message); }
  };
  addEventListener('click', lock, { capture: true, once: true });
  box.addEventListener('click', lock);

  sync();
})();
