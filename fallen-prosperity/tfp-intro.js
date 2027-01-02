/* The Fallen Prosperity: loading screen. Same file name, drop-in. */
(() => {
  const SEEN = 'tfp-intro-seen';
  try { if (sessionStorage.getItem(SEEN) && !new URLSearchParams(location.search).has('intro')) return; } catch {}

  // Add more files here to preload them
  const ASSETS = [...['bg', 'logo'].map(n => `tfp-intro-${n}.webp`), 'tfp-hall.webp', 'tfp-akira-smirk.webp?v=2', 'tfp-ui-plate2.png', 'tfp-hand-reach.webp',
    ...['star', 'flower', 'moon', 'crown', 'dice', 'heart', 'skull', 'butterfly'].map(n => `tfp-ach-${n}.png`)];
  const TIPS = [
    'A third Ice Pick will kill you. Akira will not talk you out of it.',
    'Leaving a match for a new life costs 1 soul.',
    'Lose your last soul and every save slot is erased.',
    'A Revival Cross shatters to save your round.',
    'Kitty loves boba, and loves fish even more.',
    'Sit on the Spirit Couch to unlock Cozy spirit.',
    'Coins, cards and Crosses stay with you in a new life.'
  ];

  // status lines, shown in order as the bar fills
  const STATUS = ['Loading the loading screen...', 'Waking up Akira...', 'Asking Akira to stop staring...',
    'Shuffling the deck (no peeking)...', 'Bribing Kitty with fish...', 'Hiding the Ice Pick. Badly...',
    'Counting your Soul Coins. Twice...', 'Pretending this bar is very hard work...'];

  const css = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&display=swap');
  #tfp-intro{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;justify-content:flex-end;
    padding:32px clamp(22px,7vw,112px) max(32px,env(safe-area-inset-bottom));box-sizing:border-box;outline:0;
    background:linear-gradient(0deg,#000 6%,#000a 30%,#0000 55%),url(tfp-intro-bg.webp) center/cover,#000;
    color:#d8d2e6;font-family:'Chakra Petch',sans-serif;text-align:left;transition:opacity .6s}
  #tfp-intro.ti-out{opacity:0;pointer-events:none}
  #tfp-intro h2{margin:0 0 auto;font:700 clamp(1.8rem,6vw,3.4rem)/1.1 Cinzel,serif;color:#f3eefc;text-shadow:0 0 34px #a855f7aa}
  #tfp-intro .ti-row{display:flex;justify-content:space-between;gap:12px;margin-bottom:10px;font:500 1rem Cinzel,serif}
  #tfp-intro .ti-pct{font-variant-numeric:tabular-nums;color:#fff}
  #tfp-intro .ti-bar{height:10px;border:1px solid #c8a8ff;padding:2px}
  #tfp-intro .ti-fill{height:100%;width:0;background:linear-gradient(90deg,#6b21a8,#c084fc);box-shadow:0 0 14px #a855f7}
  #tfp-intro .ti-tip{margin:22px 0 0;min-height:3em;line-height:1.5;font-size:.95rem}
  #tfp-intro .ti-tip b{color:#c8a8ff}
  #tfp-intro .deck{align-self:center;position:relative;width:70px;height:100px;margin-bottom:40px}
  #tfp-intro .deck i{position:absolute;inset:0;border:2px solid #c8a8ff;border-radius:8px;box-shadow:0 0 18px #a855f788;
    background:repeating-linear-gradient(45deg,#3b1464 0 7px,#1a0f2b 7px 14px);transform-origin:50% 120%;
    animation:tfp-fan 1.8s ease-in-out infinite alternate}
  #tfp-intro .deck i:first-child{--r:-28deg}#tfp-intro .deck i:last-child{--r:28deg}
  @keyframes tfp-fan{to{transform:rotate(var(--r,0deg))}}
  #tfp-intro.ti-slow .ti-label{color:#ff8fbd}
  #tfp-intro .ti-bar{height:18px}
  #tfp-intro .ti-pct{font-size:1.5rem}
  #tfp-intro .ti-embers i{position:absolute;bottom:-10px;width:5px;height:5px;border-radius:50%;background:#e9dcff;box-shadow:0 0 12px 3px #a855f7;animation:tfp-rise linear infinite;pointer-events:none}
  @keyframes tfp-rise{to{transform:translate(40px,-105vh);opacity:0}}
  #tfp-intro .deck i::after{content:'\\2666';position:absolute;inset:0;display:grid;place-items:center;font-size:30px;color:#f0c674}
  #tfp-intro .deck{filter:drop-shadow(0 12px 22px #000)}
  #tfp-intro h2{animation:tfp-glow 2.4s ease-in-out infinite alternate}
  @keyframes tfp-glow{to{text-shadow:0 0 18px #f0c674,0 0 60px #a855f7}}
  #tfp-intro .ti-bar{border-color:#f0c674;border-radius:20px;box-shadow:0 0 22px #a855f766}
  #tfp-intro .ti-fill{border-radius:20px;background:linear-gradient(100deg,#6b21a8 30%,#f3e8ff 50%,#a855f7 70%) 0 0/200px 100%;animation:tfp-shine 1.1s linear infinite}
  @keyframes tfp-shine{to{background-position:200px 0}}
  #tfp-intro.ti-done .ti-label{color:#f0c674;animation:tfp-pulse 1s ease-in-out infinite alternate}
  @keyframes tfp-pulse{from{text-shadow:0 0 12px #f0c674}to{opacity:.75}}
  #tfp-intro.ti-out{transform:scale(1.08);transition:opacity .6s,transform .6s}
  @media (prefers-reduced-motion:reduce){#tfp-intro *{animation:none!important}#tfp-intro .ti-embers{display:none}}
  #tfp-intro h2 span{display:inline-block;animation:tfp-drop .7s cubic-bezier(.2,1.6,.4,1) backwards}
  @keyframes tfp-drop{from{opacity:0;transform:translateY(-60px) rotate(-25deg) scale(2)}}
  #tfp-intro .deck::before,#tfp-intro .deck::after{content:'';position:absolute;left:50%;top:50%;width:180px;height:180px;margin:-90px;border-radius:50%;border:2px dashed #a855f7aa;animation:tfp-spin 14s linear infinite}
  #tfp-intro .deck::after{width:230px;height:230px;margin:-115px;border:1px solid transparent;border-top-color:#f0c674;border-bottom-color:#f0c674;animation:tfp-spin 4s linear infinite reverse}
  #tfp-intro .deck i{z-index:1}
  @keyframes tfp-spin{to{transform:rotate(360deg)}}
  #tfp-intro .deck{animation:tfp-float 3.2s ease-in-out infinite alternate}
  @keyframes tfp-float{from{translate:0 8px;rotate:-5deg}to{translate:0 -14px;rotate:5deg}}
  #tfp-intro .deck i{animation-timing-function:cubic-bezier(.5,-.6,.3,1.6)}
  #tfp-intro .ti-row,#tfp-intro .ti-bar,#tfp-intro .ti-tip{transform:translate(var(--mx,0),var(--my,0));transition:transform .5s cubic-bezier(.2,1.6,.4,1)}
  #tfp-intro h2{transform:translate(calc(var(--mx,0px) * -2),calc(var(--my,0px) * -2));transition:transform .7s cubic-bezier(.2,1.6,.4,1)}
  #tfp-intro .ti-logo{align-self:flex-start;width:min(440px,78vw);max-height:36vh;object-fit:contain;margin:0 auto auto 0;filter:drop-shadow(0 0 18px #a855f7);animation:tfp-slam .9s cubic-bezier(.2,1.5,.4,1) backwards,tfp-bob 3s .9s ease-in-out infinite alternate}
  @keyframes tfp-slam{from{opacity:0;scale:2.2;filter:blur(14px)}}
  @keyframes tfp-bob{to{translate:0 -10px}}
  #tfp-intro .ti-bar{position:relative;height:14px;padding:0;margin:0 12px;border:0;border-radius:0;transform:skewX(-24deg);background:#0a0414cc;box-shadow:0 0 0 1px #c8a8ff88,0 0 0 5px #0006,0 0 0 6px #c8a8ff33}
  #tfp-intro .ti-fill{position:relative;border-radius:0;background:linear-gradient(90deg,#3b0a75,#a855f7,#f3e8ff,#a855f7,#3b0a75) 0 0/260px 100%;animation:tfp-flow 1.4s linear infinite;box-shadow:0 0 18px #a855f7,0 0 40px #a855f799}
  @keyframes tfp-flow{to{background-position:260px 0}}
  #tfp-intro .ti-fill::after{content:'';position:absolute;right:-5px;top:-9px;width:10px;height:32px;background:radial-gradient(closest-side,#fff,#e9d5ff 35%,#a855f700);filter:drop-shadow(0 0 10px #fff)}
  #tfp-intro .ti-gem{position:absolute;top:50%;width:14px;height:14px;margin:-7px;transform:skewX(24deg) rotate(45deg);background:#140822;border:1px solid #c8a8ff;transition:.4s}
  #tfp-intro .ti-gem.ti-lit{background:#fff;box-shadow:0 0 8px #fff,0 0 22px #a855f7;scale:1.35}
  @media (max-height:500px){#tfp-intro .deck{display:none}}
  @media (prefers-reduced-motion:reduce){#tfp-intro .deck i{animation:none}}`;

  // paint a copy of the loading screen, crack it, then let the pieces fall onto the menu
  function shatter(el, px, py) {
    const W = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 2);
    const make = () => {
      const c = document.createElement('canvas');
      c.width = W * D; c.height = H * D;
      const g = c.getContext('2d');
      g.scale(D, D);
      return [c, g];
    };
    const [snap, s] = make(), [view, g] = make();

    s.fillStyle = '#000'; s.fillRect(0, 0, W, H);
    const paint = (src, x, y, w, h, fit) => {
      const img = new Image(); img.src = src;
      if (!img.complete || !img.naturalWidth) return;
      if (fit) {
        const k = Math[fit](w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k;
        s.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } else s.drawImage(img, x, y, w, h);
    };
    paint('tfp-intro-bg.webp', 0, 0, W, H, 'max');
    const shade = s.createLinearGradient(0, H, 0, 0);
    shade.addColorStop(.06, '#000'); shade.addColorStop(.3, '#000a'); shade.addColorStop(.55, '#0000');
    s.fillStyle = shade; s.fillRect(0, 0, W, H);
    el.querySelectorAll('img').forEach(n => {
      const r = n.getBoundingClientRect();
      paint(n.src, r.left, r.top, r.width, r.height, n.classList.contains('ti-logo') ? 'min' : '');
    });
    // copy the words and the bar from where they are on screen
    el.querySelectorAll('.ti-label, .ti-pct, .ti-tip span').forEach(n => {
      const r = n.getBoundingClientRect(), c = getComputedStyle(n);
      s.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
      s.fillStyle = c.color; s.textBaseline = 'middle';
      s.fillText(n.textContent, r.left, r.top + r.height / 2, Math.max(1, W - r.left - 12));
    });
    const bar = el.querySelector('.ti-bar').getBoundingClientRect();
    s.fillStyle = '#a855f7'; s.shadowColor = '#a855f7'; s.shadowBlur = 20;
    s.fillRect(bar.left, bar.top, bar.width, bar.height);
    s.fillStyle = '#fff';
    for (let n = 1; n <= 4; n++) {
      const x = bar.left + bar.width * n / 4, y = bar.top + bar.height / 2;
      s.beginPath(); s.moveTo(x, y - 12); s.lineTo(x + 12, y); s.lineTo(x, y + 12); s.lineTo(x - 12, y); s.fill();
    }

    // crack web: spokes and rings around the tap, with shared corners so pieces fit
    const N = 18, far = Math.hypot(W, H) * 1.1;
    const angles = Array.from({ length: N }, (_, i) => (i + Math.random() * .7) / N * Math.PI * 2);
    const rings = [0, 45, 110, 210, 360, 600, far].filter(r => r <= far);
    const pts = rings.map((r, j) => angles.map(a => {
      const d = j === rings.length - 1 ? r : r * (.8 + Math.random() * .4);
      return [px + Math.cos(a) * d, py + Math.sin(a) * d];
    }));
    const shards = [];
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
      const n = (i + 1) % N;
      const poly = j === 1 ? [pts[0][i], pts[1][i], pts[1][n]] : [pts[j - 1][i], pts[j][i], pts[j][n], pts[j - 1][n]];
      const x = poly.reduce((t, p) => t + p[0], 0) / poly.length;
      const y = poly.reduce((t, p) => t + p[1], 0) / poly.length;
      const dist = Math.hypot(x - px, y - py) || 1, push = 60 + Math.random() * 200;
      shards.push({ poly, x, y, wait: .15 + dist / far * .2,
        vx: (x - px) / dist * push, vy: (y - py) / dist * push - Math.random() * 220,
        spin: (Math.random() - .5) * 5, flip: 2 + Math.random() * 5 });
    }

    view.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:100000';
    document.body.appendChild(view);
    el.remove();
    smashSound();

    const began = performance.now();
    document.getElementById('menu')?.animate([{ transform: 'scale(1.18)', filter: 'blur(8px) brightness(.4)' }, { transform: 'scale(1)', filter: 'none' }],
      { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' });
    let t = 0, last = began;
    (function draw(now) {
      const real = Math.max(0, (now - began) / 1000);
      t += Math.min(.05, Math.max(0, now - last) / 1000) * (real < .3 ? 1 : real < 1.6 ? .22 : 1.5);
      last = now;
      g.clearRect(0, 0, W, H);
      g.save(); // camera shake and zoom punch
      const shake = 22 * Math.exp(-real * 4), zoom = 1 + .08 * Math.exp(-real * 2);
      g.translate(W / 2 + Math.sin(real * 71) * shake, H / 2 + Math.cos(real * 93) * shake);
      g.scale(zoom, zoom);
      g.translate(-W / 2, -H / 2);
      for (const q of shards) {
        const f = Math.max(0, t - q.wait);
        const alpha = Math.max(0, 1 - Math.max(0, f - .6) / .8);
        if (!alpha) continue;
        const tilt = Math.cos(f * q.flip);
        g.save();
        g.globalAlpha = alpha;
        g.translate(q.x + q.vx * f, q.y + q.vy * f + 900 * f * f);
        g.rotate(q.spin * f);
        g.scale(1, tilt);
        g.translate(-q.x, -q.y);
        g.beginPath();
        q.poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
        g.closePath();
        g.save(); g.clip();
        g.drawImage(snap, 0, 0, W, H);
        if (f) { g.fillStyle = `rgba(220,200,255,${Math.abs(1 - tilt) * .22})`; g.fill(); } // glint
        g.restore();
        // cracks spread outward from the tap before anything falls
        if (f || Math.hypot(q.x - px, q.y - py) < t * far * 3) {
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.stroke();
        }
        g.restore();
      }
      g.restore();
      if (t < .18) { g.fillStyle = `rgba(255,255,255,${.5 * (1 - t / .18)})`; g.fillRect(0, 0, W, H); }
      const bars = H * .09 * Math.max(0, Math.min(1, real * 5, (2.2 - t) * 2));
      g.fillStyle = '#000'; g.fillRect(0, 0, W, bars); g.fillRect(0, H - bars, W, bars);
      if (t < 2.2) return requestAnimationFrame(draw);
      view.remove();
      document.querySelector('#menu button:not([hidden])')?.focus({ preventScroll: true });
    })(began);
  }

  // made in code, so there is no audio file to load
  function smashSound() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || document.getElementById('mute')?.getAttribute('aria-label') === 'Unmute music') return;
    const a = new Ctx(), noise = a.createBuffer(1, a.sampleRate * .6, a.sampleRate);
    noise.getChannelData(0).forEach((_, i, d) => d[i] = (Math.random() * 2 - 1) * Math.exp(-i / a.sampleRate * 9));
    const src = a.createBufferSource(), high = a.createBiquadFilter(), vol = a.createGain();
    src.buffer = noise; high.type = 'highpass'; high.frequency.value = 1800; vol.gain.value = .45;
    src.connect(high).connect(vol).connect(a.destination); src.start();
    for (let n = 0; n < 22; n++) { // little falling tinkles
      const o = a.createOscillator(), v = a.createGain(), at = a.currentTime + .05 + Math.random() * .9;
      o.frequency.value = 2500 + Math.random() * 5000;
      v.gain.setValueAtTime(.05, at); v.gain.exponentialRampToValueAtTime(.001, at + .15);
      o.connect(v).connect(a.destination); o.start(at); o.stop(at + .16);
    }
    const boom = a.createOscillator(), bv = a.createGain();
    boom.frequency.setValueAtTime(120, a.currentTime);
    boom.frequency.exponentialRampToValueAtTime(30, a.currentTime + 1.4);
    bv.gain.setValueAtTime(.6, a.currentTime); bv.gain.exponentialRampToValueAtTime(.001, a.currentTime + 1.5);
    boom.connect(bv).connect(a.destination); boom.start(); boom.stop(a.currentTime + 1.5);
    setTimeout(() => a.close(), 1800);
  }

  // hides the mouse, including a game-drawn cursor, while the intro is up
  const hideCursor = on => document.documentElement.classList.toggle('ti-nocursor', on);
  function cursorRule() {
    const st = document.createElement('style');
    st.textContent = `html.ti-nocursor,html.ti-nocursor *{cursor:none!important}
      html.ti-nocursor body>:not(#tfp-intro):not(#ti-cover),html.ti-nocursor>:not(head):not(body){visibility:hidden!important}`;
    document.head.appendChild(st);
  }

  // SPECSOFT video first, then 3s of black, then the loading screen fades in
  function video() {
    cursorRule();
    const cover = document.createElement('div');
    cover.id = 'ti-cover';
    cover.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#000;display:grid;place-items:center';
    cover.innerHTML = `<video playsinline preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1s"></video>`;
    document.body.appendChild(cover);
    const clip = cover.querySelector('video');
    let done = false, guard;

    const finish = skipped => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      hideCursor(true);
      clip.style.opacity = 0; // fade to black
      if (skipped === true) clip.pause();
      setTimeout(() => {
        clip.remove();
        start(); // builds the loading screen underneath the black
        cover.style.transition = 'opacity 1.2s';
        cover.style.opacity = 0;
        cover.style.pointerEvents = 'none';
        setTimeout(() => cover.remove(), 1200);
      }, skipped === true ? 1200 : 4000); // normally 1s fade + 3s black
    };
    const watch = ms => { clearTimeout(guard); guard = setTimeout(finish, ms); };
    // plays by itself: with sound if the browser allows it, silently if not
    let started = false;
    const play = () => {
      if (started || done) return;
      started = true;
      clip.style.opacity = 1;
      watch(8000);
      clip.play().catch(() => { clip.muted = true; clip.play().catch(finish); });
    };
    // any tap or key turns the sound on and goes fullscreen, no button needed
    const unmute = () => {
      if (done) return;
      clip.muted = false;
      if (clip.paused && started) clip.play().catch(() => {});
      document.documentElement.requestFullscreen?.().catch(() => {});
    };
    // click skips; if the browser forced silence, the first click turns sound on instead
    cover.addEventListener('click', () => {
      if (clip.muted) unmute();
      else finish(true);
    });
    addEventListener('keydown', unmute, { once: true });
    hideCursor(true);
    watch(20000); // covers a very slow download
    clip.oncanplaythrough = play;
    clip.ontimeupdate = () => { if (done) return; watch(8000); if (clip.currentTime >= 10) finish(); };
    clip.onended = finish;
    clip.onerror = () => { console.warn('TFP intro video failed to load', clip.error); finish(); };

    // download the whole video before offering to play it, so it can't stall halfway
    const FILE = 'specsoft-intro-hd.mp4';
    fetch(FILE).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(blob => { clip.src = URL.createObjectURL(new Blob([blob], { type: 'video/mp4' })); })
      .catch(() => { clip.src = FILE; })
      .finally(() => setTimeout(play, 5000));
  }

  function start() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    const el = document.createElement('div');
    el.id = 'tfp-intro';
    el.tabIndex = -1;
    el.innerHTML = `<div class="ti-embers" aria-hidden="true"></div><img class="ti-logo" src="tfp-intro-logo.webp" alt="The Fallen Prosperity">
      <div class="ti-row"><span class="ti-label">Waking up Akira...</span><span class="ti-pct">0.00%</span></div>
      <div class="ti-bar" role="progressbar" aria-label="Loading assets"><div class="ti-fill"></div><b class="ti-gem" style="left:25%"></b><b class="ti-gem" style="left:50%"></b><b class="ti-gem" style="left:75%"></b><b class="ti-gem" style="left:100%"></b></div>
      <p class="ti-tip"><b>Tip:</b> <span></span></p>`;
    document.body.appendChild(el);
    el.focus();
    el.addEventListener('pointermove', e => {
      el.style.setProperty('--mx', (e.clientX / innerWidth - .5) * 18 + 'px');
      el.style.setProperty('--my', (e.clientY / innerHeight - .5) * 12 + 'px');
    });
    for (let n = 0; n < 24; n++) {
      const dot = document.createElement('i');
      dot.style.cssText = `left:${Math.random() * 100}%;animation-duration:${4 + Math.random() * 6}s;animation-delay:${-Math.random() * 10}s`;
      el.querySelector('.ti-embers').append(dot);
    }

    const find = s => el.querySelector(s);
    let tip = Math.floor(Math.random() * TIPS.length);
    const nextTip = () => { find('.ti-tip span').textContent = TIPS[tip++ % TIPS.length]; };
    nextTip();
    const tipTimer = setInterval(nextTip, 3500);

    let loaded = 0, shown = 0, ready = false, last = performance.now(), failed = false, seen = 0, moved = performance.now();
    const began = last;
    // also pick up every image and CSS background already on the page
    const urls = new Set(ASSETS.map(src => new URL(src, document.baseURI).href));
    document.querySelectorAll('img[src]').forEach(i => urls.add(i.src));
    document.querySelectorAll('*').forEach(node => {
      for (const m of getComputedStyle(node).backgroundImage.matchAll(/url\("(?!data:)(.*?)"\)/g)) urls.add(m[1]);
    });
    const total = urls.size + 1; // +1 for fonts
    // decode() waits until the picture is actually ready to draw
    urls.forEach(url => {
      const img = new Image();
      img.src = url;
      img.decode().then(() => loaded++, () => { loaded++; if (!img.naturalWidth) { failed = true; console.warn('TFP loader could not load', url); } });
    });
    document.fonts.ready.then(() => loaded++);

    function frame(now) {
      // give up waiting after 15s so nobody gets stuck
      const target = now - began > 15000 ? 100 : loaded / total * 100;
      shown = Math.min(target, shown + (now - last) * (failed ? .008 : .017)); // at least ~6s
      if (loaded > seen) { seen = loaded; moved = now; }
      // trouble: a file failed, or nothing new has arrived for 4s
      const slow = failed || (loaded < total && now - moved > 4000);
      el.classList.toggle('ti-slow', slow);
      const status = slow ? 'This might take a while...' : STATUS[Math.min(STATUS.length - 1, Math.floor(shown / 100 * STATUS.length))];
      if (find('.ti-label').textContent !== status) find('.ti-label').textContent = status;
      last = now;
      find('.ti-pct').textContent = shown.toFixed(2) + '%';
      find('.ti-fill').style.width = shown + '%';
      el.querySelectorAll('.ti-gem').forEach((gem, i) => gem.classList.toggle('ti-lit', shown >= (i + 1) * 25));
      if (shown < 100) return requestAnimationFrame(frame);
      ready = true;
      el.classList.add('ti-done');
      el.classList.remove('slow');
      find('.ti-label').textContent = 'Click the screen to finish';
    }
    requestAnimationFrame(frame);

    const leave = e => {
      if (!ready) return;
      ready = false;
      try { sessionStorage.setItem(SEEN, '1'); } catch {}
      clearInterval(tipTimer);
      hideCursor(false);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.classList.add('ti-out');
        return setTimeout(() => el.remove(), 600);
      }
      shatter(el, e?.clientX ?? innerWidth / 2, e?.clientY ?? innerHeight / 2);
    };
    el.addEventListener('click', leave);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); leave(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', video);
  else video();
})();
