// Dosyalardan biri değişince numarayı artır, yoksa telefon eski sürümü açar.
const SURUM = 'sifrelerim-4';
const DOSYALAR = ['./', 'index.html', 'stil.css', 'uygulama.js', 'kasa.js', 'manifest.webmanifest', 'ikon-180.png', 'ikon-512.png'];

self.addEventListener('install', (olay) => {
  olay.waitUntil(caches.open(SURUM)
    .then((onbellek) => onbellek.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(caches.keys()
    .then((adlar) => Promise.all(adlar.filter((a) => a.startsWith('sifrelerim-') && a !== SURUM).map((a) => caches.delete(a))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (olay) => {
  if (olay.request.method !== 'GET' || !olay.request.url.startsWith(self.registration.scope)) return;
  olay.respondWith(caches.match(olay.request, { ignoreSearch: true }).then((cevap) => cevap ?? fetch(olay.request)));
});
