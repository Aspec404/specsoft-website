// Your gloved hands hold the fan. Palms sit behind the cards, thumbs in front. Load after tfp-fan.js.
(() => {
  const box = $('hand'), section = box.parentElement;
  // tx, ty: where the thumb is inside each picture. clip: the thumb's outline, redrawn on top of the cards
  const SIDES = {
    left: { tx: .09, ty: .3, clip: 'polygon(0 10%,15% 10%,19% 44%,24% 60%,9% 67%,0 46%)' },
    right: { tx: .85, ty: .25, clip: 'polygon(78% 7%,93% 7%,96% 40%,88% 58%,73% 56%,81% 36%)' }
  };
  for (const [name, side] of Object.entries(SIDES)) {
    side.imgs = ['palm', 'thumb'].map(layer => {
      const img = Object.assign(document.createElement('img'), { className: 'hold ' + layer, src: `tfp-hand-${name}.webp`, alt: '' });
      if (layer === 'thumb') img.style.clipPath = side.clip;
      img.onload = () => place();
      section.append(img);
      return img;
    });
  }
  function place() {
    const first = box.firstElementChild, last = box.lastElementChild;
    const w = Math.min(180, innerWidth * .4), middle = box.offsetLeft + box.clientWidth / 2;
    for (const [name, side] of Object.entries(SIDES)) {
      const card = name === 'left' ? first : last;
      side.imgs.forEach(img => {
        img.hidden = !card || !img.naturalWidth;
        if (img.hidden) return;
        const x = name === 'left'
          ? Math.min(card.offsetLeft + 10, middle - 45)
          : Math.max(card.offsetLeft + card.offsetWidth - 10, middle + 45);
        const y = card.offsetTop + card.offsetHeight * .68;
        img.style.width = w + 'px';
        img.style.left = x - w * side.tx + 'px';
        img.style.top = y - w * img.naturalHeight / img.naturalWidth * side.ty + 'px';
      });
    }
  }
  // place now, then again once the cards have finished sliding
  let timer;
  const follow = () => { place(); clearTimeout(timer); timer = setTimeout(place, 320); };
  const renderBefore = render;
  render = () => { renderBefore(); follow(); };
  new ResizeObserver(follow).observe(box);
  follow();
})();
