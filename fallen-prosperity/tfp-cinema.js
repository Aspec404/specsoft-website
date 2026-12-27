// Cinematic layer: camera moves, weather, fever, sound. Watches the visual novel, edits none of it. Load after tfp-gallery.js
(() => {
  let cut = null, ac = null, rain = null, heart = 0, watcher = null;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quiet = () => typeof ost !== 'undefined' && ost.muted;

  function audio() {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    return ac;
  }
  // rain is filtered noise, so there is no file to download
  function setRain(volume) {
    if (!rain) {
      if (!volume) return;
      const a = audio(), buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = Object.assign(a.createBufferSource(), { buffer, loop: true });
      const low = Object.assign(a.createBiquadFilter(), { type: 'lowpass' });
      low.frequency.value = 1400;
      const gain = a.createGain();
      gain.gain.value = 0;
      src.connect(low).connect(gain).connect(a.destination);
      src.start();
      rain = { src, gain };
    }
    rain.gain.gain.setTargetAtTime(quiet() ? 0 : volume, ac.currentTime, .3);
  }
  function thump(freq, when = 0) {
    if (quiet()) return;
    const a = audio(), t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(.25, t);
    g.gain.exponentialRampToValueAtTime(.001, t + .22);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + .25);
  }
  function fever(on) {
    cut.classList.toggle('fever', on);
    clearInterval(heart); heart = 0;
    if (on) heart = setInterval(() => { thump(55); thump(48, .2); }, 1100);
  }

  // [from, to] for each scene: scale and sideways drift
  const SHOTS = { morning: [1.18, 1], street: [1.15, 1.15, -4, 4], office: [1, 1.03], meeting: [1, 1.05], rain: [1.2, 1.05],
    room: [1.05, 1.16], door: [1.05, 1.05], dark: [1.2, 1], knock: [1.1, 1.3], eyes: [1.35, 1] };
  function scene() {
    const name = cut.dataset.scene, [a, b, x = 0, y = 0] = SHOTS[name] || [1, 1.06];
    const bg = cut.querySelector('.vn-bg');
    bg.getAnimations().forEach(n => n.cancel());
    if (!still()) bg.animate([{ transform: `scale(${a}) translateX(${x}%)` }, { transform: `scale(${b}) translateX(${y}%)` }],
      { duration: name === 'knock' ? 900 : 14000, easing: 'ease-out', fill: 'forwards' });
    setRain(name === 'door' ? .1 : name === 'rain' ? .12 : name === 'room' || name === 'dark' && !cut.classList.contains('silent') ? .04 : 0);
    if (name === 'black') fever(false);
  }

  // moments keyed to how a line starts
  let last = '';
  function line() {
    const key = cut.querySelector('.vn-text').textContent.slice(0, 5);
    if (key.length < 5 || key === last) return;
    last = key;
    if (key === '6:00 ') [0, .25, .5].forEach(t => thump(880, t));
    if (key === 'By no' || key === 'Thirt') fever(true);
    if (key === '...un') fever(false);
    if (key === 'Somet') { cut.classList.add('silent'); setRain(0); } // the rain just stops
    if (key === 'KNOCK' || key.startsWith('BANG')) {
      thump(70);
      if (!still()) cut.querySelector('.hit').animate([{ opacity: .35 }, { opacity: 0 }], 260);
    }
  }

  function end() {
    watcher?.disconnect(); watcher = null;
    clearInterval(heart); heart = 0;
    rain?.src.stop(); rain = null;
    cut = null; last = '';
  }
  new MutationObserver(() => {
    const found = document.querySelector('#gal #cut.vn:not([data-real])');
    if (found === cut) return;
    end();
    if (!found) return;
    cut = found;
    cut.querySelector('.vn-bg').insertAdjacentHTML('afterend', '<div class="cine"><i class="sun"></i><i class="drops"></i><i class="hot"></i><i class="hit"></i></div>');
    watcher = new MutationObserver(list => {
      if (list.some(m => m.attributeName === 'data-scene')) scene();
      line();
    });
    watcher.observe(cut, { attributeFilter: ['data-scene'] });
    watcher.observe(cut.querySelector('.vn-text'), { childList: true });
    scene(); line();
  }).observe(document.getElementById('gal'), { childList: true, subtree: true });
  document.getElementById('gal').addEventListener('close', end);
  document.getElementById('mute').addEventListener('click', () => { if (cut) scene(); });
})();
