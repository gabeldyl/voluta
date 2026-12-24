// Keeps the app itself available offline. Big voice files are handled in lib/offline.js.
const VERSION = '__VERSION__', FILES = __FILES__, SHELL = 'voluta-app-' + VERSION, BIG = 'voluta-big';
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
