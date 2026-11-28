/* DocStock offline support: app files are network-first (so updates arrive), engines and fonts are cache-first. */
const VERSION = 'docstock-v3';
const CDN_CACHE = 'docstock-cdn';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'js/core.js', 'js/pdf-crypto.js', 'js/tools-pdf.js', 'js/tools-image.js', 'js/tools-media.js', 'js/tools-convert.js', 'js/tools-text.js', 'js/tools-calc.js', 'js/tools-hindi.js', 'js/app.js', 'icons/icon-192.png', 'icons/icon-512.png'];
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('docstock-') && k !== VERSION && k !== CDN_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (CDN.test(req.url)) {
    e.respondWith(caches.open(CDN_CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
