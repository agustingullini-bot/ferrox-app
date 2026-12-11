// Ferrox Hornero — service worker: deja la app abrible sin señal (los datos los cachea Firestore).
const CACHE = 'hornero-v9';
const SHELL = ['./', './index.html', './config.js', './assets.js', './logic.js', './store.js', './pdf.js', './taller.js', './agenda.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Firebase/Google APIs: nunca cachear acá
  if (/googleapis\.com|firebaseio|identitytoolkit|securetoken/.test(u.hostname)) return;
  // Network first (siempre la última versión), cache si no hay señal
  e.respondWith(fetch(e.request, u.origin === location.origin ? { cache: 'no-cache' } : {}).then(r => {
    if (r.ok && (u.origin === location.origin || /cdnjs|jsdelivr|fonts\.g/.test(u.hostname))) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
