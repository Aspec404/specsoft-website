// Squishy bunny plush on Mimi's counter. Hold and drag; let go to wobble.
(() => {
  const stage = document.querySelector('#kbar .stage');
  if (!stage) return;
  const bun = document.createElement('img');
  bun.src = 'tfp-plush.webp'; bun.alt = 'Bunny plush'; bun.draggable = false;
  bun.style.cssText = 'position:absolute;left:5.75%;top:44.51%;width:10.87%;height:34.71%;transform-origin:50% 100%;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer;z-index:1';
  stage.querySelectorAll('.way').forEach(a => a.style.zIndex = 2); // arrow stays on top
  stage.append(bun);

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = v => Math.max(-1, Math.min(1, v));
  let from = null, wobble = null;

  // dx, dy: how far the pointer moved, as a share of the bunny's size
  const pose = (dx, dy, press) => {
    const sy = 1 - dy * .16 - press;
    const sx = 1 / Math.sqrt(sy) + Math.abs(dx) * .03;
    return `skewX(${-dx * 10}deg) scale(${sx}, ${sy})`;
  };

  bun.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    wobble?.cancel();
    bun.setPointerCapture(e.pointerId);
    from = { x: e.clientX, y: e.clientY };
    bun.style.transition = 'transform .12s ease-out';
    bun.style.transform = pose(0, 0, .09); // squish
  });
  bun.addEventListener('pointermove', e => {
    if (!from) return;
    bun.style.transition = 'transform .06s linear';
    bun.style.transform = pose(clamp((e.clientX - from.x) / bun.offsetWidth),
      clamp((e.clientY - from.y) / bun.offsetHeight), .05);
  });
  const release = () => {
    if (!from) return;
    from = null;
    const held = getComputedStyle(bun).transform;
    bun.style.transition = ''; bun.style.transform = '';
    if (calm()) return;
    wobble = bun.animate([held, 'scale(.95,1.07)', 'scale(1.05,.95)', 'scale(.98,1.02)', 'none']
      .map(transform => ({ transform })), { duration: 800, easing: 'ease-out' });
  };
  bun.addEventListener('pointerup', release);
  bun.addEventListener('pointercancel', release);
  bun.addEventListener('lostpointercapture', release);
})();
