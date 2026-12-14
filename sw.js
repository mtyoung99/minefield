// Offline support. Pages load fresh from the network when online (so updates show
// on the first open; the time stamp skips GitHub's 10-minute server copy) and fall back to the saved copy offline.
// Other files are served from the saved copy and refreshed in the background.
// Bump CACHE with every update.
const CACHE = 'minefield-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icons/daily.png', 'icons/classic.png', 'icons/hex.png', 'icons/wrap.png', 'icons/knight.png',
  'js/backdrop.js', 'js/board.js', 'js/settings.js', 'js/sound.js', 'js/draw.js', 'js/coach.js', 'js/app.js',
  'fonts/outfit-400.woff2', 'fonts/outfit-500.woff2', 'fonts/outfit-600.woff2', 'fonts/outfit-700.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(c =>
      fetch(req.url.split('#')[0].split('?')[0] + '?fresh=' + Date.now(), {cache: 'no-store'}).then(r => { if (r.ok) { c.put('./', r.clone()); } return r; })
        .catch(() => c.match('./').then(h => h || c.match('index.html')))));
    return;
  }
  // scripts: network first (so a new version's scripts arrive with its page), saved copy offline
  if (url.pathname.endsWith('.js')) {
    e.respondWith(caches.open(CACHE).then(c => fetch(req.url.split('?')[0] + '?fresh=' + Date.now(), {cache: 'no-store'})
      .then(r => { if (r.ok) c.put(req, r.clone()); return r; })
      .catch(() => c.match(req, {ignoreSearch: true}))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, {ignoreSearch: true});
    const net = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
