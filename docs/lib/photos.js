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

// Before version 3, pictures on Wikimedia's newer address were skipped, so what was found then is often wrong or missing: start over once.
const fresh = (async () => {
  if (localStorage.getItem('voluta-photos') === '3') return; const c = await caches.open(CACHE);
  for (const r of await c.keys()) if (decodeURIComponent(r.url.split('/saved/')[1] || '').startsWith('dish:')) await c.delete(r);
  localStorage.removeItem('voluta-nophoto'); localStorage.setItem('voluta-photos', '3');
})().catch(e => console.warn('photos', e.message));
let pack;
async function packed(name) {
  pack ||= fetch('photos.json').then(r => r.json()).catch(() => ({})); const p = (await pack)[name]; if (!p || !offline.has('photos')) return null;
  const k = 'pack:' + name; if (!urls.has(k)) urls.set(k, { by: p.by, lic: p.lic, page: p.page, src: URL.createObjectURL((await offline.blob('photos')).slice(p.at, p.at + p.size, 'image/jpeg')) });
  return urls.get(k);
}
const busy = new Map();
// A picture the person swapped in wins, then the checked one from the pack, then whatever this phone found.
export function dish({ es, seek, pic }) {
  const k = 'dish:' + es;
  if (!busy.has(k)) busy.set(k, (async () => { await fresh; const own = await saved(k); return own?.mine ? own : await packed(es) || own || (navigator.onLine ? await chosen(k, pic) || await look(k, seek || es) : null); })().finally(() => busy.delete(k)));
  return busy.get(k);
}
// Saves the rest one by one while the phone is online, so they show with no signal too. When the site refuses, it waits a minute; after five refusals it stops until next time.
let filling = false;
export async function fill(list) {
  if (filling || navigator.connection?.saveData || navigator.connection?.type === 'cellular') return; filling = true; await fresh;
  const none = new Set(JSON.parse(localStorage.getItem('voluta-nophoto') || '[]')), have = new Set((await (await caches.open(CACHE)).keys()).map(r => decodeURIComponent(r.url.split('/saved/')[1])));
  try {
    pack ||= fetch('photos.json').then(r => r.json()).catch(() => ({}));
    let no = 0;
    for (const d of list) {
      if (have.has('dish:' + d.es) || (await pack)?.[d.es] || none.has(d.es) || !navigator.onLine) continue;
      let f; for (;;) try { f = await dish(d); break; } catch (e) { if (++no > 5) throw e; await new Promise(r => setTimeout(r, 60000)); }
      if (!f) { none.add(d.es); localStorage.setItem('voluta-nophoto', JSON.stringify([...none])); }
      await new Promise(r => setTimeout(r, 700));
    }
  } catch (e) { console.warn('photos', e.message); }
  filling = false;
}
// Swaps a picture that shows the wrong thing for the next one found.
export async function other({ es, seek }) { const k = 'dish:' + es, old = await saved(k); return look(k, seek || es, (old?.n ?? -1) + 1, true); }
// The picture picked for this dish (src/photo-picks.json): [file, author, licence, page]. Fetched straight from its address, no search.
async function chosen(k, pic) {
  if (!pic) return null;
  const img = await fetch('https://upload.wikimedia.org/wikipedia/commons/' + pic[0]); if (img.status === 404) return null; if (!img.ok) throw new Error('HTTP ' + img.status);
  await keep(k, await img.blob(), { by: pic[1], lic: pic[2], page: 'https://commons.wikimedia.org/wiki/' + pic[3], n: -1 }); urls.delete(k); return saved(k);
}
async function look(k, t, skip = 0, mine = false) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 10, gsrsearch: `${t} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 500, iiextmetadatafilter: 'Artist|LicenseShortName' });
  const r = await fetch(API + q); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (j.error) throw new Error(j.error.code); // "search is too busy" comes with a 200: not the same as no photo
  const all = (j.query?.pages || []).sort((a, b) => a.index - b.index).map(x => x.imageinfo?.[0]).filter(x => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(x?.thumburl) && x.descriptionurl?.startsWith('https://commons.wikimedia.org/')), n = skip % (all.length || 1), p = all[n];
  if (!p) return null;
  const img = await fetch(p.thumburl); if (!img.ok) throw new Error('HTTP ' + img.status); // refused for now, so try again another time
  await keep(k, await img.blob(), { by: plain(p.extmetadata?.Artist?.value).slice(0, 60), lic: plain(p.extmetadata?.LicenseShortName?.value), page: p.descriptionurl, n, mine });
  urls.delete(k); return saved(k);
}
// Large enough to read small print.
export async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', .88));
}
