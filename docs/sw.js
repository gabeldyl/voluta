// Keeps the app itself available offline. Big voice files are handled in lib/offline.js.
const VERSION = '3ed0c687a1', FILES = ["./","app.css","app.js","art/airport.svg","art/beach.svg","art/directions.svg","art/drinks.svg","art/emergency.svg","art/essentials.svg","art/health.svg","art/hotel.svg","art/menu.svg","art/money.svg","art/museum.svg","art/restaurant.svg","art/shopping.svg","art/smalltalk.svg","art/street.svg","art/surf.svg","art/taxi.svg","art/voluta.svg","card-art.json","data.json","extra-a.json","extra-b.json","figtree.woff2","files.json","gabarito.woff2","icon-192.png","icon-512.png","icon-mask.png","icons.js","index.html","lib/cards.js","lib/menu.js","lib/ocr.js","lib/ocr.worker.js","lib/offline.js","lib/phonetics.js","lib/photos.js","lib/prices.js","lib/print.js","lib/score.js","lib/speech.js","lib/swap.js","manifest.webmanifest","mic-worklet.js","ocr-chars.json","ort.js","photos.json","voice-a.json","voice-b.json","vosk.js","vosk.wasm","vosk.worker.js"], SHELL = 'voluta-app-' + VERSION, BIG = 'voluta-big';
addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('voluta-app-') && n !== SHELL).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const shell = await caches.open(SHELL);
    const hit = e.request.mode === 'navigate' ? await shell.match('./') : await shell.match(u.pathname) || await (await caches.open(BIG)).match(u.pathname);
    return hit || fetch(e.request);
  })());
});
