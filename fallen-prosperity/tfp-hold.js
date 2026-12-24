// Your gloved hands hold the fan. Palms sit behind the cards, thumbs in front. Load after tfp-fan.js.
(() => {
  const box = $('hand'), section = box.parentElement;
  // tx, ty: the spot in each picture that is pinned to the outer bottom corner of the fan
  const SIDES = { left: { tx: .5, ty: .52 }, right: { tx: .5, ty: .52 } };
  for (const [name, side] of Object.entries(SIDES)) {
    side.imgs = ['palm'].map(layer => {
      const img = Object.assign(document.createElement('img'), { className: `hold ${layer} ${name}`, src: `tfp-hand-${name}.webp`, alt: '' });
      img.onload = () => place();
      section.append(img);
      return img;
    });
  }
  function place() {
    const first = box.firstElementChild, last = box.lastElementChild;
    const w = Math.min(160, innerWidth * .36), middle = box.offsetLeft + box.clientWidth / 2;
    for (const [name, side] of Object.entries(SIDES)) {
      const card = name === 'left' ? first : last;
      side.imgs.forEach(img => {
        img.hidden = !card || !img.naturalWidth;
        if (img.hidden) return;
        const x = name === 'left'
          ? Math.min(card.offsetLeft + 14, box.children.length === 1 ? Infinity : middle - 45)
          : Math.max(card.offsetLeft + card.offsetWidth - 14, middle + 45);
        const y = card.offsetTop + card.offsetHeight - 8;
        // the fan gathers toward the left thumb, so that grip never slips
        if (name === 'left') box.style.transformOrigin = `${x - box.offsetLeft}px ${y - box.offsetTop}px`;
        img.style.width = w + 'px';
        img.style.left = x - w * side.tx + 'px';
        img.style.top = y - w * img.naturalHeight / img.naturalWidth * side.ty + 'px';
      });
    }
  }
  // a glove that is busy elsewhere is not also holding cards: two hands, never three
  const gone = { left: 0, right: 0 };
  const mark = () => { for (const n in gone) section.classList.toggle('away-' + n, gone[n] > 0); window.refan?.(); };
  window.handsAway = names => {
    names.forEach(n => gone[n]++);
    mark();
    return () => { names.forEach(n => gone[n]--); mark(); };
  };
  // place now, then again once the cards have finished sliding
  let timer;
  const follow = () => { place(); clearTimeout(timer); timer = setTimeout(place, 320); };
  const renderBefore = render;
  render = () => { renderBefore(); follow(); };
  new ResizeObserver(follow).observe(box);
  follow();
})();
