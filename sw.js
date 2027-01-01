/* Menyimpan berkas aplikasi supaya tetap terbuka tanpa internet.
   Data usaha tidak disimpan di sini, dan permintaan ke Google tidak disentuh. */
var NAMA = 'umkm-v14';
var BERKAS = ['./', 'index.html', 'manifest.webmanifest', 'assets/gaya.css',
  'assets/fonts/bricolage.woff2', 'assets/fonts/figtree.woff2', 'assets/ikon-192.png',
  'js/setelan.js', 'js/qr.js', 'js/hitung.js', 'js/data.js', 'js/alat.js', 'js/layar.js', 'js/formulir.js', 'js/aplikasi.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NAMA).then(function (c) { return c.addAll(BERKAS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n.indexOf('umkm-') === 0 && n !== NAMA; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
// Ambil versi terbaru dulu; kalau internet lambat atau mati, pakai yang tersimpan.
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAMA).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (ada) {
      var jaring = fetch(e.request, { cache: 'no-cache' }).then(function (r) {
        if (r.ok) c.put(e.request, r.clone());
        return r;
      });
      if (!ada) return jaring;
      jaring.catch(function () {});
      return Promise.race([jaring.catch(function () { return ada; }), new Promise(function (ok) { setTimeout(ok, 2500, ada); })]);
    });
  }));
});
