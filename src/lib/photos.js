// Example photos of dishes. The ones packed with the app come first (photos.json says where each sits in the pack);
// any other is looked up on Wikimedia Commons and kept on the phone. Menu photos are kept here too.
import * as offline from './offline.js';
const CACHE = 'voluta-menus', urls = new Map(), API = 'https://commons.wikimedia.org/w/api.php?';
const at = k => './saved/' + encodeURIComponent(k);
const plain = h => new DOMParser().parseFromString(h || '', 'text/html').body.textContent.trim();
export async function keep(k, blob, about = {}) {
  await (await caches.open(CACHE)).put(at(k), new Response(blob, { headers: { 'Content-Type': blob.type, 'X-About': encodeURIComponent(JSON.stringify(about)) } }));
}
export async function saved(k) {
  if (urls.has(k)) return urls.get(k);
  const r = await (await caches.open(CACHE)).match(at(k)); if (!r) return null;
  const o = { ...JSON.parse(decodeURIComponent(r.headers.get('X-About') || '%7B%7D')), src: URL.createObjectURL(await r.blob()) }; urls.set(k, o); return o;
}
export async function drop(k) { await (await caches.open(CACHE)).delete(at(k)); const o = urls.get(k); if (o) { URL.revokeObjectURL(o.src); urls.delete(k); } }

let pack;
async function packed(name) {
  pack ||= fetch('photos.json').then(r => r.json()).catch(() => ({})); const p = (await pack)[name]; if (!p || !offline.has('photos')) return null;
  const k = 'pack:' + name; if (!urls.has(k)) urls.set(k, { by: p.by, lic: p.lic, page: p.page, src: URL.createObjectURL((await offline.blob('photos')).slice(p.at, p.at + p.size, 'image/jpeg')) });
  return urls.get(k);
}
const busy = new Map();
export function dish({ es, seek }) {
  const k = 'dish:' + es;
  if (!busy.has(k)) busy.set(k, (async () => await packed(es) || await saved(k) || (navigator.onLine ? await look(k, seek || es) : null))().finally(() => busy.delete(k)));
  return busy.get(k);
}
// Saves the rest one by one while the phone is online, so they show with no signal too. Stops at the first refusal and picks up next time.
let filling = false;
export async function fill(list) {
  if (filling || navigator.connection?.saveData || navigator.connection?.type === 'cellular') return; filling = true;
  const none = new Set(JSON.parse(localStorage.getItem('voluta-nophoto') || '[]')), have = new Set((await (await caches.open(CACHE)).keys()).map(r => decodeURIComponent(r.url.split('/saved/')[1])));
  try {
    for (const d of list) {
      if (have.has('dish:' + d.es) || none.has(d.es) || !navigator.onLine) continue;
      if (!await dish(d)) { none.add(d.es); localStorage.setItem('voluta-nophoto', JSON.stringify([...none])); }
      await new Promise(r => setTimeout(r, 700));
    }
  } catch (e) { console.warn('photos', e.message); }
  filling = false;
}
// Swaps a picture that shows the wrong thing for the next one found.
export async function other({ es, seek }) { const k = 'dish:' + es, old = await saved(k); return look(k, seek || es, (old?.n ?? -1) + 1); }
async function look(k, t, skip = 0) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 10, gsrsearch: `${t} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 500, iiextmetadatafilter: 'Artist|LicenseShortName' });
  const r = await fetch(API + q); if (!r.ok) throw new Error('HTTP ' + r.status);
  const all = ((await r.json()).query?.pages || []).sort((a, b) => a.index - b.index).map(x => x.imageinfo?.[0]).filter(x => x?.thumburl?.startsWith('https://upload.wikimedia.org/') && x.descriptionurl?.startsWith('https://commons.wikimedia.org/')), n = skip % (all.length || 1), p = all[n];
  if (!p) return null;
  const img = await fetch(p.thumburl); if (!img.ok) return null;
  await keep(k, await img.blob(), { by: plain(p.extmetadata?.Artist?.value).slice(0, 60), lic: plain(p.extmetadata?.LicenseShortName?.value), page: p.descriptionurl, n });
  urls.delete(k); return saved(k);
}
// Large enough to read small print.
export async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', .88));
}
