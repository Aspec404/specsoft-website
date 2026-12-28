// TEMPORARY: tap anything to see what it is. Remove from tfp-index.html afterwards.
(() => {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:6px;right:6px;top:6px;max-height:55vh;overflow:auto;z-index:2147483647;margin:0;padding:10px;background:#000e;color:#fff;border:2px solid #0f0;font:12px monospace;white-space:pre-wrap;text-align:left';
  box.textContent = 'FINDER: go to the hall first, then tap this green box to start.';
  let on = false;
  const art = (el, p) => {
    const s = getComputedStyle(el, p);
    if (p && s.content === 'none') return '';
    return [s.backgroundImage, s.borderImageSource, p ? s.content : ''].filter(v => v && v !== 'none' && v !== '""').join(' ').slice(0, 160);
  };
  const describe = el => {
    let t = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].map(c => '.' + c).join('');
    if (el.src) t += ' src=' + el.src.split('/').pop();
    for (const p of [null, '::before', '::after']) { const a = art(el, p); if (a) t += '\n   ' + (p || 'art') + ': ' + a; }
    if (!el.children.length && el.textContent.trim()) t += '\n   text: ' + el.textContent.trim().slice(0, 30);
    return t;
  };
  const stop = e => {
    if (!on && !box.contains(e.target)) return;
    if (box.contains(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== 'click') return;
    const hits = [...document.body.querySelectorAll('*')].filter(el => {
      if (el === box || el.tagName === 'SCRIPT') return false;
      const r = el.getBoundingClientRect();
      return r.width && r.width < 200 && r.height < 200 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && getComputedStyle(el).visibility !== 'hidden';
    });
    box.textContent = hits.length ? hits.map(describe).join('\n\n') : 'Nothing small found here. Tap right on the arrow.';
  };
  ['pointerdown', 'pointerup', 'click'].forEach(t => addEventListener(t, stop, true));
  box.onclick = () => { if (on) { box.remove(); on = false; return; } on = true; box.textContent = 'ON: now tap the arrow. Tap this box again to close it.'; };
  document.body.append(box);
})();
