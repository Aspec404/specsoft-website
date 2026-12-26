// Offline play: newest files when online, saved copies when not.
const CACHE = 'tfp-v1';
const CORE = ['tfp-index.html', 'tfp.webmanifest', 'tfp-icon-192.png', 'tfp-icon-512.png', 'tfp-ost.mp3?v=10',
  'tfp-akira-smirk.webp', 'tfp-hall.webp', 'tfp-card-pick.webp', 'tfp-card-eye.webp', 'tfp-card-mind.webp',
  'tfp-glove-left.webp', 'tfp-glove-pick.webp'];
const CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

// one missing file must not stop the whole install
const save = (c, list) => Promise.allSettled(list.map(u => c.add(u)));
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await save(c, CORE);
  const page = await c.match('tfp-index.html');
  if (page) await save(c, [...(await page.text()).matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]));
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  const ours = url.origin === location.origin && url.pathname.split('/').pop().startsWith('tfp');
  if (req.method !== 'GET' || !(ours || CDN.includes(url.hostname))) return; // cloud and AI calls go straight out
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const range = req.headers.get('range');
    try {
      const res = await fetch(req);
      if (res.status === 200 || res.type === 'opaque') c.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(req.url) || await c.match(req.url, { ignoreSearch: true });
      if (!hit) throw err;
      if (!range) return hit;
      // music players ask for slices of the file
      const data = await hit.arrayBuffer(), [, a, b] = /bytes=(\d+)-(\d*)/.exec(range) || [0, 0, ''];
      const end = b ? +b : data.byteLength - 1;
      return new Response(data.slice(+a, end + 1), { status: 206, headers: {
        'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Range': `bytes ${a}-${end}/${data.byteLength}` } });
    }
  })());
});
