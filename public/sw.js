// Tábula instalado como app: o service worker só serve a página "sem conexão" quando a mesa está fora do ar.
// Nada mais fica guardado no aparelho, para o app sempre abrir a versão atual do servidor.
const OFFLINE = '/offline.html';
const CACHE = 'tabula-offline-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;          // só a abertura da página; o resto vai direto à rede
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});
