// Tap effects for the Establishment. Load this AFTER the other TFP scripts.
(() => {
  const toast = text => {
    document.querySelector('.tap-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'tap-toast'; t.setAttribute('role', 'status'); t.textContent = text;
    document.body.append(t);
    setTimeout(() => t.remove(), 1800);
  };
  const burst = (btn, bits) => {
    navigator.vibrate?.(25);
    const add = (cls, text = '') => {
      const e = document.createElement('span');
      e.className = cls; e.textContent = text;
      e.style.left = btn.offsetLeft + 'px'; e.style.top = btn.offsetTop + 'px';
      btn.parentElement.append(e);
      setTimeout(() => e.remove(), 750);
      return e;
    };
    add('tap-ring');
    for (let i = 0; i < 12; i++) {
      const p = add('tap-fx', bits[i % bits.length]), a = i / 12 * Math.PI * 2;
      p.style.setProperty('--x', Math.cos(a) * 80 + 'px');
      p.style.setProperty('--y', Math.sin(a) * 80 + 'px');
      p.style.setProperty('--r', (i % 2 ? 90 : -90) + 'deg');
    }
  };

  // counter and card shop: play the effect, then do what they already did
  let busy = false;
  for (const [id, bits] of [['enter', ['✦', '✧', '🐇']], ['shop', ['♠', '♦', '♣', '♥']]]) {
    const btn = document.getElementById(id), run = btn.onclick;
    btn.onclick = e => {
      if (busy) return;
      busy = true;
      burst(btn, bits);
      setTimeout(() => { busy = false; run?.call(btn, e); }, 400);
    };
  }

  window.tfpTapFx = { burst, toast };

  for (const [id, bits, message] of [
    ['mail', ['✉', '✉', '✦'], '📬 No mail yet'],
    ['gallery', ['♥', '❀', '✦'], '🖼️ Chapter stories coming soon']
  ]) {
    const btn = document.getElementById(id);
    btn.onclick = () => { burst(btn, bits); toast(message); };
  }
})();
