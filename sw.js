// Ferrox Hornero — service worker.
// Abre al instante: la app sale de la copia guardada en el celular y las novedades se bajan en segundo plano.
// Cada versión nueva cambia CACHE: el celular la descarga entera y la usa al volver a abrir.
const CACHE = 'hornero-v17';
const SHELL = ['./', './index.html', './config.js', './assets.js', './logic.js', './store.js', './pdf.js', './taller.js', './agenda.js', './extras.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const FB = 'https://cdn.jsdelivr.net/npm/firebase@10.14.1/';
const LIBS = ['app', 'auth', 'firestore', 'storage'].map(m => `${FB}firebase-${m}-compat.js`);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Firebase/Google APIs (datos, login): nunca cachear acá
  if (/googleapis\.com$|firebaseio|identitytoolkit|securetoken|firebasestorage/.test(u.hostname) && !/^fonts\./.test(u.hostname)) return;
  const own = u.origin === location.origin;
  const lib = /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(u.hostname);
  if (own && e.request.mode === 'navigate' && !/\/(index\.html)?$/.test(u.pathname)) return; // otras páginas (desktop.html): normal
  if (!own && !lib) return;
  // Primero lo guardado (rápido); si no está, red y se guarda
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: own }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
    return r;
  }).catch(() => own ? c.match('./index.html') : Response.error()))));
});
