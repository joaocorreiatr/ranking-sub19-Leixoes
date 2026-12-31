// Caderneta: rede primeiro (vê sempre a versão publicada); sem rede, usa a última cópia.
const CACHE = 'caderneta-v3';
const BASE = ['./', './index.html', './app.js', './dados.js', './cortar.js', './recuperar.js', '../js/foto.js', './caderneta.css', './manifest.webmanifest',
  '../js/backend/index.js', '../js/backend/local.js', '../js/backend/dados-iniciais.js', '../js/backend/supabase.js', '../js/config.js', '../js/util.js', '../js/ranking.js',
  '../vendor/supabase.js', '../fonts/propostas/big-shoulders.woff2', '../fonts/propostas/atkinson-400.woff2', '../fonts/propostas/atkinson-700.woff2',
  '../icons/icon.svg', '../icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('caderneta-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});
