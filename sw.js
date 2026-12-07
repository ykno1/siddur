/* Siddur offline worker: keeps the app and the three siddur texts on the phone.
   Strategy: answer from the cache at once, refresh the cache from the network in the background,
   so an update is seen on the next opening. Bump VERSION on every release. */
const VERSION = 'siddur-202612080108';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'siddur-ash.json', 'siddur-sef.json', 'siddur-em.json'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('siddur-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !FONTS.test(req.url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const key = req.mode === 'navigate' ? './' : req;
    const hit = await cache.match(key, { ignoreSearch: same });
    const net = fetch(same ? new Request(req, { cache: 'no-cache' }) : req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || new Response('אין חיבור לאינטרנט, והקובץ עוד לא נשמר בטלפון.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
