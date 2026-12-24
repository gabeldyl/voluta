// Saves the whole app on the phone: the service worker keeps the app files, this keeps the big voice files.
const CACHE = 'voluta-big';
export const state = { done: false, got: 0, total: 0, error: '' };
const subs = [], upd = []; let files = null, reg = null, running = false; const have = new Set();
export const onchange = f => subs.push(f), onupdate = f => upd.push(f);
export const has = k => have.has(k);
const tell = () => subs.forEach(f => f());

export async function start() {
  if (running) return; running = true; state.error = ''; tell();
  try {
    if ('serviceWorker' in navigator && !reg) {
      reg = await navigator.serviceWorker.register('sw.js', { type: 'classic', updateViaCache: 'none' });
      const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) upd.forEach(f => f()); });
      if (reg.waiting && navigator.serviceWorker.controller) upd.forEach(f => f());
      watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
      document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); });
    }
    files = files || await (await fetch('files.json')).json();
    const c = await caches.open(CACHE); const names = new Set(Object.values(files).map(f => f.url));
    const cached = new Set((await c.keys()).map(r => new URL(r.url).pathname.split('/').pop()));
    state.total = Object.values(files).reduce((s, f) => s + f.size, 0); state.got = 0;
    for (const [k, f] of Object.entries(files)) if (cached.has(f.url)) { have.add(k); state.got += f.size; }
    tell();
    for (const [k, f] of Object.entries(files)) {
      if (have.has(k)) continue;
      const base = state.got, res = await fetch(f.url, { cache: 'no-store' }); if (!res.ok) throw new Error('HTTP ' + res.status);
      const rd = res.body.getReader(), parts = []; let n = 0, last = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; state.got = base + n; if (Date.now() - last > 200) { last = Date.now(); tell(); } }
      if (n !== f.size) throw new Error('short');
      await c.put(f.url, new Response(new Blob(parts, { type: f.type }), { headers: { 'Content-Type': f.type, 'Content-Length': String(n) } }));
      have.add(k); state.got = base + f.size; tell();
    }
    for (const r of await c.keys()) if (!names.has(new URL(r.url).pathname.split('/').pop())) await c.delete(r);
    if (reg) await navigator.serviceWorker.ready;
    navigator.storage?.persist?.();
    state.done = true;
  } catch (e) { console.warn(e); state.error = e.name === 'QuotaExceededError' ? 'This phone needs about 150 MB of free space.' : 'The download stopped. Check your wifi, then try again.'; }
  running = false; tell();
}
export async function blob(k) {
  files = files || await (await fetch('files.json')).json();
  const r = await (await caches.open(CACHE)).match(files[k].url); if (!r) throw new Error('missing');
  return r.blob();
}
export const url = k => files[k].url;
export function applyUpdate() { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg?.waiting?.postMessage('go'); }
addEventListener('online', () => { if (!state.done) start(); });
