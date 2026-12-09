// Service worker: permite reabrir a app sem rede (os dados vêm sempre da nuvem quando há ligação).
// Estratégia "rede primeiro": as atualizações publicadas aparecem logo; sem rede usa a cópia guardada.
const CACHE = 'rk-v3';
const BASE = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css', './css/ecra.css', './css/treinador.css',
  './js/main.js', './js/config.js', './js/util.js', './js/cores.js', './js/ranking.js', './js/som.js', './js/foto.js',
  './js/ecra.js', './js/treinador.js', './js/backend/index.js', './js/backend/local.js', './js/backend/supabase.js',
  './vendor/supabase.js', './icons/icon.svg', './icons/icon-192.png',
  './fonts/inter.woff2', './fonts/inter-tight.woff2', './fonts/jetbrains-mono.woff2',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase passa direto
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
