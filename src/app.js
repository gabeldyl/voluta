import { phoneticWord, phonetic, STYLES } from './lib/phonetics.js';
import { score } from './lib/score.js';
import { variants, slots, pick } from './lib/swap.js';
import { LEVELS, choices } from './lib/prices.js';
import * as offline from './lib/offline.js';
import * as speech from './lib/speech.js';
import * as ocr from './lib/ocr.js';
import { maker } from './lib/menu.js';
import { round, grade, quick, pile } from './lib/cards.js';
import { print, ground } from './lib/print.js';
import * as photos from './lib/photos.js';
import { ICONS } from './icons.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = n => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true">${ICONS[n]}</svg>`;
const view = $('#view'), detail = $('#detail'), dialog = $('#dialog');

// ---------- data and saved state (stays on this phone) ----------
const data = await (await fetch('data.json')).json();
const entries = new Map();
const addEntry = (i, from) => {
  for (const v of variants(i)) { const old = entries.get(v.es); if (!old) entries.set(v.es, { ...i, ...v, from, base: i.es }); else if (i.swap && !old.swap) Object.assign(old, { swap: i.swap, picks: v.picks }); }
  (i.replies || []).forEach(r => addEntry(r, from));
};
for (const c of data.cats) { c.sections.forEach(s => s.items.forEach(i => addEntry(i, c.id))); c.words.forEach(i => addEntry(i, c.id)); c.hear.forEach(i => addEntry(i, c.id)); }
data.words.forEach(g => g.items.forEach(i => addEntry(i, null)));
data.talks.forEach(t => t.turns.forEach(u => [u.hear, ...u.say].forEach(i => addEntry(i, t.art))));
const dishes = new Map(data.dishes.map(d => [d.es, d]));
const known = data.dishes.filter(d => !d.gen);
data.dishes.forEach(d => addEntry({ es: d.order, en: d.order[0] === '¿' ? `Do you have ${d.es}?` : `I'll have the ${d.es}, please` }, 'restaurant'));

const KEY = 'voluta';
const S = Object.assign({ lists: [{ id: 'l1', name: 'Favorites', items: [] }], done: {}, cards: {}, talks: {}, price: {}, menus: [], set: {} }, read());
S.set = Object.assign({ voice: 'b', style: 'caps', level: 'forgiving', help: true }, S.set);
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('This phone is out of space, so that was not saved.'); } }

// ---------- small helpers ----------
const ph = t => esc(phonetic(t, S.set.style)).replace(/[A-Z]{1,}(?:[A-Z']*)/g, m => `<b>${m}</b>`);
const lite = c => ['#2a4bd7', '#e2371f', '#0aa57c', '#ea1a82'].includes(c);
let toastT; function toast(html, ms = 2600) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); if (ms) toastT = setTimeout(() => t.classList.remove('on'), ms); }
const passed = es => S.done[es]?.p > 0;
const spanish = i => i.swap && i.picks !== undefined || i.swap ? i.swap.es.map((p, k) => k % 2 ? `<mark>${esc(p[(i.picks || [])[(k - 1) / 2] || 0])}</mark>` : esc(p)).join('') : esc(i.es);
const row = i => `<div class="row" data-es="${esc(i.es)}"><button class="t" data-open="${esc(i.es)}"><span class="es" lang="es-MX">${spanish(i)}${passed(i.es) ? `<svg class="ok" viewBox="0 0 256 256" fill="currentColor" role="img" aria-label="Passed">${ICONS['check-circle']}</svg>` : ''}</span><span class="ph">${ph(i.es)}</span><span class="en">${esc(i.en)}</span></button><button class="round" data-play="${esc(i.es)}" aria-label="Listen to ${esc(i.es)}">${icon('speaker-high')}</button></div>`;

async function play(es, slow, btn, voice = S.set.voice, quiet) {
  btn?.classList.add('playing');
  try { await speech.play(es, { voice, slow }); }
  catch (e) { if (!quiet) toast(e.message === 'novoice' ? 'This phone has no Spanish voice for words you added. The phonetics still work.' : 'The voices are still downloading. Try again in a moment.'); }
  btn?.classList.remove('playing');
}

// ---------- routes ----------
const TABS = [['', 'house-simple', 'Situations'], ['lists', 'bookmark-simple', 'My lists'], ['find', 'magnifying-glass', 'Look up'], ['practice', 'microphone', 'Practice'], ['cards', 'cards', 'Flashcards']];
let route = [], scroll = {};
const go = h => { location.hash = '#/' + h; };
function render(keep) {
  const path = location.hash.replace(/^#\/?/, ''); const y = scrollY;
  route = path.split('/').map(decodeURIComponent);
  closeDetail(true); speech.cancel();
  const [a, b] = route;
  $('#tabs').innerHTML = TABS.map(([id, ic, t]) => `<button data-go="${id}" ${(id || 's') === (a || 's') || (id === '' && a === 's') || (id === 'practice' && ['talks', 'price'].includes(a)) || (id === 'find' && a === 'menu') ? 'aria-current="page"' : ''}>${icon(ic)}${t}</button>`).join('');
  const f = { s: situation, lists: b ? oneList : lists, find, practice: b ? practice : decks, talks: b ? talk : talks, price, cards: b === 'pile' ? cardPile : b ? cardRound : cardHome, menu: b === 'guide' ? guide : b ? oneMenu : menu }[a] || home;
  f(b, route[2]);
  scrollTo(0, keep ? y : scroll[path] || 0); shown = path;
}
let shown = '';
addEventListener('scroll', () => { scroll[shown] = scrollY; }, { passive: true });
addEventListener('hashchange', () => render());
addEventListener('popstate', () => { if (!history.state?.detail) closeDetail(true); if (!dialog.hidden && !history.state?.detail) closeDialog(); });

function home() {
  const hero = data.cats[0];
  view.innerHTML = `<div class="top"><h1>Where are you?</h1><button class="round f" data-act="settings" aria-label="Settings">${icon('gear-six')}</button></div><div id="off"></div>
  <div class="prints"><button class="print wide" data-go="s/${hero.id}" style="background:${hero.color}"><span><b>${esc(hero.name)}</b>${esc(hero.hint)}</span><img src="art/${hero.id}.svg" alt=""></button>
  ${data.cats.slice(1).map(c => `<button class="print" data-go="s/${c.id}"><img src="art/${c.id}.svg" alt="" loading="lazy"><b>${esc(c.name)}</b></button>`).join('')}</div>`;
  drawOffline();
}

function drawOffline() {
  const el = $('#off'); if (!el) return; const o = offline.state;
  if (o.done) el.innerHTML = `<p class="ready">${icon('check-circle')} Saved on this phone. Works with no signal.</p>`;
  else if (o.error) el.innerHTML = `<div class="load"><b>Not fully saved yet</b>${esc(o.error)}<div class="two"><button class="btn dark" data-act="retry" style="margin-top:10px">${icon('arrow-clockwise')}Try again</button></div></div>`;
  else el.innerHTML = `<div class="load"><b>Saving everything for offline</b>${o.total ? `${Math.round(o.got / 1e6)} of ${Math.round(o.total / 1e6)} MB. Stay on wifi and keep this open.` : 'Starting…'}<div class="bar"><i style="width:${o.total ? o.got / o.total * 100 : 0}%"></i></div></div>`;
}
offline.onchange(drawOffline);

let part = {};
function situation(id) {
  const c = data.cats.find(x => x.id === id); if (!c) return go('');
  const p = part[id] || 'say';
  view.innerHTML = `<header class="head ${lite(c.color) ? 'lite' : ''}" style="background:${c.color}"><button class="round" data-go="" aria-label="Back to situations">${icon('caret-left')}</button><div><h1>${esc(c.name)}</h1><p>${esc(c.hint)}</p></div><img src="art/${c.id}.svg" alt=""></header>
  <div class="seg" role="group" aria-label="Show">${[['say', 'To say'], ['words', 'Words'], ['hear', "You'll hear"]].filter(([k]) => k === 'say' || c[k].length).map(([k, t]) => `<button data-part="${k}" aria-pressed="${k === p}">${t}</button>`).join('')}</div>
  ${p === 'say' ? extras(c) : ''}${p === 'say' ? c.sections.map(s => `<h2 class="sec">${esc(s.name)}</h2>${s.items.map(row).join('')}`).join('') + `<div class="stack"><button class="btn dark" data-go="practice/s-${c.id}">${icon('microphone')}Practice these</button></div>`
    : p === 'words' ? c.words.map(row).join('') : `<p class="note">What people may say to you. Tap one to hear it.</p>` + c.hear.map(row).join('')}`;
}

function extras(c) {
  const t = data.talks.filter(x => x.art === c.id), menu = ['restaurant', 'street'].includes(c.id);
  if (!t.length && !menu) return '';
  return `<div class="extras">${t.map(x => `<button data-go="talks/${x.id}">${icon('chats-circle')}<span><b>Rehearse it</b>${esc(x.name)}</span></button>`).join('')}${menu ? `<button data-go="menu">${icon('pepper')}<span><b>Read a menu</b>Photograph it and see every dish explained</span></button>` : ''}</div>`;
}

// ---------- lists ----------
const cover = l => { const f = l.items.map(i => entries.get(i.es)?.from).find(Boolean); return `art/${f || 'voluta'}.svg`; };
function lists() {
  view.innerHTML = `<div class="top"><h1>My lists</h1></div>${S.lists.map(l => `<button class="list" data-go="lists/${l.id}"><img src="${cover(l)}" alt=""><span><b>${esc(l.name)}</b>${l.items.length} ${l.items.length === 1 ? 'phrase' : 'phrases'}</span>${icon('caret-right')}</button>`).join('')}
  <div class="stack"><button class="btn dark" data-act="newlist">${icon('plus')}New list</button></div>`;
}
const listById = id => S.lists.find(l => l.id === id);
function oneList(id) {
  const l = listById(id); if (!l) return go('lists');
  view.innerHTML = `<div class="top"><button class="round f" data-go="lists" aria-label="Back to my lists">${icon('caret-left')}</button><h1>${esc(l.name)}</h1><button class="round" data-act="editlist" aria-label="Rename or delete list">${icon('pencil-simple')}</button></div>
  ${l.items.length ? l.items.map(row).join('') + `<div class="stack"><button class="btn dark" data-go="practice/l-${l.id}">${icon('microphone')}Practice this list</button><button class="btn" data-act="addown">${icon('plus')}Add your own phrase</button></div>`
    : `<div class="empty"><img src="art/voluta.svg" alt=""><p>Nothing here yet. Open any phrase or word and tap the bookmark to put it in this list.</p></div><div class="stack"><button class="btn dark" data-go="">${icon('house-simple')}Browse situations</button><button class="btn" data-act="addown">${icon('plus')}Add your own phrase</button></div>`}`;
}

// ---------- look up ----------
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const index = [...entries.values()].map(e => ({ e, en: fold(e.en), es: fold(e.es) }));
const onePerPhrase = () => { const seen = new Set(); return x => { const k = x[1].base || x[1].es; return !seen.has(k) && seen.add(k); }; };
const bare = s => s.replace(/^(to|the|a|an|el|la|los|las|un|una) (?=.)/, '');
const root = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1') : w;
function search(q) {
  const f = bare(fold(q)); if (!f) return [];
  const r = root(f), out = [];
  for (const x of index) {
    let best = 0;
    for (const side of [x.en, x.es]) {
      const alts = side === x.en ? x.e.en.split(',').map(a => bare(fold(a.replace(/\(.*?\)/g, '')))) : [bare(side)];
      if (alts.some(a => a === f || root(a) === r)) best = Math.max(best, 100);
      else if (alts.some(a => a.startsWith(f))) best = Math.max(best, 70 - side.length / 10);
      else if ((' ' + side + ' ').includes(' ' + f + ' ')) best = Math.max(best, 55 - side.length / 10);
      else if ((' ' + side).includes(' ' + f)) best = Math.max(best, 40 - side.length / 10);
    }
    if (best) out.push([best, x.e]);
  }
  return out.sort((a, b) => b[0] - a[0]).filter(onePerPhrase()).slice(0, 40).map(x => x[1]);
}
const SKIP = new Set('i a an the to is are am be do does it of my me you we in on at for and please can have'.split(' '));
let q = '', group = null;
function find() {
  view.innerHTML = `<div class="top"><h1>Look up</h1></div><div class="find">${icon('magnifying-glass')}<input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="English or Spanish" aria-label="English or Spanish word" value="${esc(q)}"><button class="round" data-act="clear" aria-label="Clear">${icon('x')}</button></div><div id="hits"></div>`;
  $('#q').addEventListener('input', e => { q = e.target.value; hits(); });
  hits();
}
function hits() {
  const el = $('#hits'), h = search(q);
  if (!q.trim()) {
    const g = data.words.find(x => x.name === group);
    el.innerHTML = g ? `<div class="top" style="margin:18px 0 4px"><button class="round f" data-group="" aria-label="Back to topics">${icon('caret-left')}</button><h2 style="font-size:24px">${esc(g.name)}</h2></div>${g.items.map(row).join('')}`
      : `<p class="note">${entries.size.toLocaleString('en-US')} words and phrases, all offline.</p><button class="feature" data-go="menu" style="background:#2a4bd7;color:#fff"><span><b>Read a menu</b>Photograph it and see every dish explained</span><img src="art/menu.svg" alt=""></button><p class="note">Or browse words by topic:</p><div class="chips">${data.words.map(x => `<button data-group="${esc(x.name)}">${esc(x.name)}</button>`).join('')}</div>`;
    return;
  }
  const ds = findDishes(q).slice(0, 3), dish = ds.length ? `<h2 class="sec">On the menu</h2>${ds.map(dishRow).join('')}` : '';
  if (h.length || dish) { el.innerHTML = `${dish}${h.length ? `${dish ? '<h2 class="sec">Words and phrases</h2>' : '<div style="height:10px"></div>'}${h.map(row).join('')}` : ''}`; return; }
  const parts = fold(q).split(' ').filter(w => !SKIP.has(w)).map(w => search(w)[0]).filter(Boolean);
  el.innerHTML = (parts.length ? `<p class="note">No exact match, but these words are in it:</p>${[...new Set(parts)].map(row).join('')}` : `<div class="empty"><img src="art/voluta.svg" alt=""><p>“${esc(q)}” isn't in the offline library. Try a simpler word.</p></div>`)
    + `<p class="note">With signal, you can <a href="https://translate.google.com/?sl=auto&tl=es&op=translate&text=${encodeURIComponent(q)}" target="_blank" rel="noopener" style="color:var(--say)">check Google Translate</a>, then save the answer to one of your lists.</p>`;
}

// ---------- dish guide (offline) ----------
let mq = '', mg = '', mf = new Set();
const NEAR = (a, b) => { const g = x => { const o = []; for (let i = 0; i < x.length - 1; i++) o.push(x.slice(i, i + 2)); return o; }, A = g(a), B = g(b); let n = 0; const p = [...B]; A.forEach(x => { const i = p.indexOf(x); if (i >= 0) { p.splice(i, 1); n++; } }); return 2 * n / (A.length + B.length || 1); };
function findDishes(q) {
  const f = fold(q); if (f.length < 3) return [];
  return known.map(d => { const n = fold(d.es); return [n === f ? 3 : (' ' + n).includes(' ' + f) ? 2 : f.length > 4 ? Math.max(NEAR(n, f), ...n.split(' ').map(w => w.length > 4 ? NEAR(w, f) : 0)) : 0, d]; }).filter((x, _, all) => x[0] > .62 && (x[0] >= 2 || !all.some(y => y[0] >= 2))).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
const HEAT = ['Not spicy', 'A little heat', 'Spicy', 'Very spicy'];
const heat = d => `<span class="heat" role="img" aria-label="${HEAT[d.heat]}">${d.heat ? icon('pepper').repeat(d.heat) : ''}</span>`;
const dishRow = d => `<div class="row" data-es="${esc(d.es)}"><button class="t" data-dish="${esc(d.es)}"><span class="es" lang="es-MX">${esc(d.es)} ${heat(d)}</span><span class="ph">${ph(d.es)}</span><span class="en">${esc(d.en)}</span></button><button class="round" data-play="${esc(d.es)}" aria-label="Listen to ${esc(d.es)}">${icon('speaker-high')}</button></div>`;
const FILTERS = [['mild', 'Not spicy', d => d.heat === 0], ['veg', 'Vegetarian', d => d.has.includes('vegetarian')], ['nopork', 'No pork', d => !d.has.some(x => ['pork', 'lard'].includes(x))], ['nosea', 'No seafood', d => !d.has.some(x => ['fish', 'shellfish'].includes(x))]];
function guide() {
  view.innerHTML = `<div class="top"><button class="round f" data-act="up" aria-label="Back">${icon('caret-left')}</button><h1>Dish guide</h1></div><div class="find">${icon('magnifying-glass')}<input id="mq" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type a dish" aria-label="Dish name" value="${esc(mq)}"><button class="round" data-act="mclear" aria-label="Clear">${icon('x')}</button></div><div id="dishes"></div>`;
  $('#mq').addEventListener('input', e => { mq = e.target.value; drawMenu(); }); drawMenu();
}
function drawMenu() {
  const groups = [...new Set(known.map(d => d.group))], ok = d => FILTERS.every(([k, , f]) => !mf.has(k) || f(d));
  const list = mq.trim().length > 2 ? findDishes(mq).filter(ok) : known.filter(d => ok(d) && (!mg || d.group === mg));
  $('#dishes').innerHTML = `<div class="chips">${FILTERS.map(([k, t]) => `<button data-filter="${k}" aria-pressed="${mf.has(k)}">${t}</button>`).join('')}</div>${mq.trim().length > 2 ? '' : `<div class="chips slide">${['', ...groups].map(g => `<button data-dgroup="${esc(g)}" aria-pressed="${mg === g}">${esc(g || 'All dishes')}</button>`).join('')}</div>`}
  ${list.length ? list.map(dishRow).join('') : `<div class="empty"><img src="art/menu.svg" alt=""><p>No match. Try fewer letters, or ask: <button data-open="¿Qué trae este platillo?" style="color:var(--say);font-weight:700;text-decoration:underline">¿Qué trae este platillo?</button></p></div>`}<p class="note">Usual ingredients. Recipes vary, so ask if something matters.</p>`;
}
function openDish(name) {
  const d = dishes.get(name), order = entries.get(d.order);
  showDetail(order, `${hero(d)}<p class="es" lang="es-MX">${esc(d.es)}</p><span class="ph">${ph(d.es)}</span><span class="en">${esc(d.en)}</span>
  ${google(d.es, d)}
  <div class="acts" data-say="${esc(d.es)}"><button class="btn" data-act="listen">${icon('speaker-high')}Listen</button><button class="btn" data-act="slow">${icon('speaker-low')}Slowly</button></div>
  <h2>Likely ingredients</h2><p class="facts">${d.made.map(x => `<span>${esc(caps(x))}</span>`).join('')}<span>${d.heat ? heat(d) : ''}${HEAT[d.heat]}</span></p>
  ${orderBox(order)}`, name, () => openDish(name)); fillHero();
}

// ---------- menus from a photo ----------
// S.menus: [{ id, at, pics, part, dishes: [{ es, price, section, dish, near, en, note, printed }] }] (see lib/menu.js). Photos live in lib/photos.js.
let job = null, understand = null;
const when = t => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const count = n => `${n} ${n === 1 ? 'dish' : 'dishes'}`;
const WHY = { nomodel: ['The menu reader is still downloading', 'It needs wifi once, then works offline. Your photo is kept.'], other: ['That photo could not be read', 'Try again, or take a new photo.'] };
function menu() {
  view.innerHTML = `<div class="top"><button class="round f" data-act="up" aria-label="Back">${icon('caret-left')}</button><h1>Read a menu</h1></div>
  <div class="snap"><img src="art/menu.svg" alt=""><div><p>Photograph the menu and see every dish on it: what it is, what's likely in it, and what it may look like.</p>
  <div class="stack"><label class="btn main">${icon('camera')}Take a photo<input type="file" accept="image/*" capture="environment" data-pics></label><label class="btn">${icon('images')}Choose photos<input type="file" accept="image/*" multiple data-pics></label></div><p class="note">Works offline. Hold the phone flat over the menu, fill the screen and avoid glare.</p></div></div>
  ${S.menus.length ? `<h2 class="sec">Your menus</h2>${S.menus.map(m => `<button class="list" data-go="menu/${m.id}"><img data-pic="menu:${m.id}:0" src="art/menu.svg" alt=""><span><b>${count(m.dishes.length)}</b>${when(m.at)}</span>${icon('caret-right')}</button>`).join('')}` : ''}
  <button class="list" data-go="menu/guide" style="margin-top:20px;border:0"><span><b>Dish guide</b>Look up ${known.length} dishes by name</span>${icon('caret-right')}</button>`;
  pics(view); ocr.warm().catch(() => {});
}
const pics = el => el.querySelectorAll('img[data-pic]').forEach(async i => { const p = await photos.saved(i.dataset.pic).catch(() => null); if (p) i.src = p.src; });
async function takePics(files) {
  files = files.slice(0, 6); if (!files.length) return;
  const m = { id: 'm' + Date.now().toString(36), at: Date.now(), pics: files.length, dishes: [] };
  toast('Opening the photo…', 0);
  try { for (const [i, f] of files.entries()) await photos.keep(`menu:${m.id}:${i}`, await photos.shrink(f)); }
  catch (e) { console.error(e); dropPics(m); return toast('That photo could not be opened. Choose a different one.', 4000); }
  $('#toast').classList.remove('on');
  S.menus.unshift(m); for (const old of S.menus.splice(20)) dropPics(old);
  save(); go('menu/' + m.id); readMenu(m);
}
const dropPics = m => { for (let i = 0; i < m.pics; i++) photos.drop(`menu:${m.id}:${i}`); };
const READER = 2; // raise it when reading improves: menus read before are read again when opened
async function readMenu(m) {
  if (job === m) return; job = m; const before = m.dishes; m.dishes = []; m.part = 'other'; drawFound(m);
  try {
    understand ||= maker(data);
    for (let i = 0; i < m.pics; i++) {
      const { src } = await photos.saved(`menu:${m.id}:${i}`), blob = await (await fetch(src)).blob();
      for (const d of understand(await ocr.lines(blob))) if (!m.dishes.some(x => x.es === d.es && x.price === d.price && x.section === d.section)) m.dishes.push(d);
      if (i < m.pics - 1) drawFound(m);
    }
    delete m.part; m.v = READER;
  } catch (e) { console.warn(e); m.part = WHY[e.message] ? e.message : 'other'; if (before.length) { m.dishes = before; delete m.part; } }
  if (job === m) job = null; save(); drawFound(m);
}
const menuById = id => S.menus.find(m => m.id === id);
function oneMenu(id) {
  const m = menuById(id); if (!m) return go('menu');
  view.innerHTML = `<div class="top"><button class="round f" data-act="menus" aria-label="Back to menus">${icon('caret-left')}</button><h1>The menu</h1><button class="round" data-act="dropmenu" aria-label="Delete this menu">${icon('trash')}</button></div>
  <div class="pages">${Array.from({ length: m.pics }, (_, i) => `<button data-page="menu:${m.id}:${i}" aria-label="See your photo${m.pics > 1 ? ' ' + (i + 1) : ''}"><img data-pic="menu:${m.id}:${i}" alt=""></button>`).join('')}<p id="count" role="status"></p></div><div id="found"></div>`;
  pics(view); drawFound(m); freshen();
}
// Reads a menu from an older version again, once the reader's files are known to be on the phone.
function freshen() { const m = route[0] === 'menu' && menuById(route[1]); if (m && m.v !== READER && !m.part && !job && ocr.ready()) readMenu(m); }
const caps = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const plate = k => k ? `<span class="plate" data-photo="${esc(k.es)}"><img src="art/menu.svg" alt=""></span>` : '';
// What to say about a line: the list's description, or a word-by-word reading when the dish isn't on the list.
function about(d) {
  const k = dishes.get(d.dish), n = dishes.get(d.near), printed = d.printed.filter(x => !k?.made.some(y => y.includes(x)));
  return { k, what: k ? k.en : n ? `Comes with ${n.es}: ${n.en[0].toLowerCase() + n.en.slice(1)}` : '', gloss: d.en ? caps(d.en) : k ? '' : 'A house name I don\'t know', has: [...printed, ...(k?.made || []).filter(x => !(d.printed.includes('vegetarian') && /meat|beef|pork|chicken|ham|chorizo|fish|shrimp/.test(x)))].filter(x => x !== 'vegetarian') };
}
// Google search for a dish. "Pastor" under a Tacos heading is searched as "tacos pastor"; a house name goes with what the menu prints under it.
function google(es, k, section, more = '') {
  const lead = k?.es.split(' ')[0], name = lead && !fold(es).includes(fold(lead).slice(0, 4)) ? `${lead} ${es}` : `${es} ${more}`.trim(), drink = (k ? k.group : section) === 'Drinks';
  return `<a class="google" href="https://www.google.com/search?q=${encodeURIComponent(`${name} ${drink ? 'Mexican drink' : 'Mexican dish'}`)}" target="_blank" rel="noopener" aria-label="Search Google for ${esc(es)}">${icon('magnifying-glass')}Search Google</a>`;
}
const scanRow = (d, i) => {
  const { k, what, gloss, has } = about(d);
  return `<div class="row dish" data-es="${esc(d.es)}"><button class="t" data-scan="${i}">${plate(k)}<span class="es" lang="es-MX">${esc(d.es)} ${k ? heat(k) : ''}</span><span class="ph">${ph(d.es)}</span>${d.price ? `<span class="cost">$${esc(d.price)}</span>` : ''}${gloss ? `<span class="what">${k ? '' : '<b>Word by word:</b> '}${esc(gloss)}</span>` : ''}${what ? `<span class="what">${esc(what)}</span>` : ''}${has.length ? `<span class="has"><b>${k ? 'Likely in it' : 'Named on the menu'}:</b> ${esc(has.join(', '))}</span>` : ''}</button>${google(d.es, k, d.section, k || d.en ? '' : d.note)}</div>`;
};
function drawFound(m) {
  if (route[0] !== 'menu' || route[1] !== m.id || !$('#found')) return;
  const live = job === m, n = m.dishes.length, e = WHY[m.part], box = (h, p, more = '') => `<div class="res none" style="margin-top:18px"><h3>${h}</h3><p>${p}</p><div class="two">${more}<button data-act="reread">Try again</button></div></div>`;
  $('#count').innerHTML = live ? '<b>Reading your menu…</b>This takes a few seconds.' : `<b>${count(n)}</b>${when(m.at)}`;
  $('#found').innerHTML = m.dishes.map((d, i) => (d.section && d.section !== m.dishes[i - 1]?.section ? `<h2 class="sec">${esc(d.section)}</h2>` : '') + scanRow(d, i)).join('')
    + (live ? '<div class="wait"><i></i><i></i></div>' : e ? box(...e) : n ? `<p class="note">Descriptions and ingredients are what's usual, and pictures show a typical version. Recipes vary, so ask if something matters.</p>` : box('No dishes found', 'Get closer, hold the phone flat over the menu and avoid glare.', '<button data-go="menu">New photo</button>'));
  $('#found').querySelectorAll('.plate').forEach(p => watch.observe(p));
}
const watch = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { watch.unobserve(e.target); fillPlate(e.target); } }), { rootMargin: '500px' });
async function fillPlate(p) {
  const d = dishes.get(p.dataset.photo), kin = data.dishes.find(x => x.gen && d.es.startsWith(x.es + ' ')); let f = null;
  try { f = await photos.dish(d); } catch (e) { console.warn(e); }
  if (!f && kin) f = await photos.dish(kin).then(x => x && { ...x, kin: true }).catch(() => null);
  if (f) { $('img', p).src = f.src; p.classList.add('real'); }
  return f;
}
const hero = k => k ? `<figure class="hero">${plate(k)}<figcaption></figcaption></figure>` : '';
function fillHero() {
  const p = $('.hero .plate', detail); if (p) fillPlate(p).then(f => { const c = p.nextElementSibling; c.innerHTML = f ? `${f.kin ? 'A similar dish.' : 'A typical version.'} Photo: <a href="${esc(f.page)}" target="_blank" rel="noopener">${esc([f.by, f.lic].filter(Boolean).join(', ') || 'Wikimedia Commons')}</a>${f.page && navigator.onLine ? ' <button data-act="otherpic">Wrong dish? Try another</button>' : ''}` : navigator.onLine ? 'No example photo found.' : 'The example photo needs signal the first time.'; });
}
function openScan(i) {
  const d = menuById(route[1])?.dishes[i]; if (!d) return;
  const { k, what, gloss, has } = about(d), order = k && !d.en && !k.gen ? entries.get(k.order) : { es: `¿Me da ${d.es[0].toLowerCase() + d.es.slice(1)}, por favor?`, en: 'Could I have this one, please?' };
  showDetail(order, `${hero(k)}<p class="es" lang="es-MX">${esc(d.es)}</p><span class="ph">${ph(d.es)}</span>${gloss ? `<span class="en">${esc(gloss)}</span>` : ''}${what ? `<p style="margin-top:12px;font-size:17px">${esc(what)}</p>` : ''}
  ${google(d.es, k, d.section, k || d.en ? '' : d.note)}
  ${d.note ? `<p class="tip"><b>The menu says:</b> <span lang="es-MX">${esc(d.note)}</span></p>` : ''}
  <h2>${k ? 'Likely ingredients' : 'Named on the menu'}</h2><p class="facts">${has.map(x => `<span>${esc(caps(x))}</span>`).join('') || '<span>Nothing listed</span>'}${k ? `<span>${k.heat ? heat(k) : ''}${HEAT[k.heat]}</span>` : ''}</p>
  ${orderBox(order)}`, d.es, () => openScan(i)); fillHero();
}
const orderBox = order => `<h2>${order.es.startsWith('¿Tiene') ? 'Ask for it' : 'Order it'}</h2><p class="es" style="font-size:22px;font-weight:600;margin-top:10px" lang="es-MX">${esc(order.es)}</p><span class="ph">${ph(order.es)}</span>
  <div class="acts" data-say="${esc(order.es)}"><button class="btn main" data-act="say">${icon('microphone')}Say it</button><button class="btn" data-act="listen">${icon('speaker-high')}Listen</button><button class="btn" data-act="slow">${icon('speaker-low')}Slowly</button></div>
  <h2>Before you order</h2>${['¿Es muy picoso?', '¿Qué trae este platillo?', '¿Esto lleva lácteos?'].map(e => row(entries.get(e))).join('')}`;

// ---------- conversations ----------
let tk = null;
const other = () => S.set.voice === 'b' ? 'a' : 'b';
function talks() {
  view.innerHTML = `<div class="top"><button class="round f" data-go="practice" aria-label="Back to practice">${icon('caret-left')}</button><h1>Conversations</h1></div><p class="note" style="margin-top:0">They speak, you answer out loud. It moves on when a local would have understood you.</p>
  ${data.talks.map(t => `<button class="list" data-go="talks/${t.id}"><img src="art/${t.art}.svg" alt="" loading="lazy"><span><b>${esc(t.name)}</b>${S.talks[t.id] ? `Best: ${S.talks[t.id]} of ${t.turns.length} lines` : esc(t.hint)}</span>${icon('caret-right')}</button>`).join('')}`;
}
function talk(id) {
  const t = data.talks.find(x => x.id === id); if (!t) return go('talks');
  if (tk?.t !== t || tk.at >= t.turns.length) tk = { t, at: 0, log: [], ok: 0, tried: false };
  drawTalk(true);
}
function drawTalk(speak) {
  const { t, at, log } = tk, u = t.turns[at], h = S.set.help;
  const top = `<div class="top"><button class="round f" data-go="talks" aria-label="Back to conversations">${icon('caret-left')}</button><h1 style="font-size:25px">${esc(t.name)}</h1>${u ? `<button class="mini" data-act="help">${icon(h ? 'eye-slash' : 'eye')}${h ? 'Hide Spanish' : 'Show Spanish'}</button>` : ''}</div>`;
  if (!u) {
    S.talks[t.id] = Math.max(S.talks[t.id] || 0, tk.ok); save();
    view.innerHTML = `${top}<div class="card"><img src="art/${t.art}.svg" alt=""><p class="big" style="margin-top:20px">${tk.ok} of ${t.turns.length}</p><p style="font-size:18px;margin-top:6px">${tk.ok === t.turns.length ? 'You carried the whole conversation.' : 'lines passed. Run it again and pick up the rest.'}</p><div class="stack"><button class="btn dark" data-act="retalk">${icon('arrow-clockwise')}${h ? 'Again, without the Spanish' : 'Again'}</button><button class="btn" data-go="talks">More conversations</button></div></div>`;
    return;
  }
  const said = (i, cls, sm) => `<div class="bub ${cls}">${sm || h || tk.peek ? `<span class="es" lang="es-MX">${esc(i.es)}</span>${sm ? '' : `<span class="ph">${ph(i.es)}</span>`}<span class="en">${esc(i.en)}</span>` : `<button data-act="peek" class="peek">Show what they said</button>`}</div>`;
  view.innerHTML = `${top}<div class="dots" aria-hidden="true">${t.turns.map((_, n) => `<i class="${n === at ? 'c' : n < at ? (log[n].ok ? 'y' : 'n') : ''}"></i>`).join('')}</div>
  <div class="chat">${log.slice(-1).map((l, n) => said(t.turns[at - 1].hear, 'them old', 1) + said(l.i, 'you old', 1)).join('')}
  <div class="now"><img src="art/${t.art}.svg" alt="">${said(u.hear, 'them')}<button class="round f" data-act="hearthem" aria-label="Hear them again">${icon('speaker-high')}</button></div></div>
  <h2 class="sec">${u.say.length > 1 ? 'Say one of these' : 'Your turn'}</h2>
  ${u.say.map(i => `<div class="opt-line"><span class="t"><b>${esc(i.en)}</b>${h || tk.show ? `<span class="es" lang="es-MX">${esc(i.es)}</span><span class="ph">${ph(i.es)}</span>` : ''}</span><button class="round" data-play="${esc(i.es)}" aria-label="Listen to ${esc(i.es)}">${icon('speaker-high')}</button></div>`).join('')}
  <div class="acts" id="turn" data-say="${esc(u.say[0].es)}"><button class="btn main" data-act="say">${icon('microphone')}Answer</button>${h || tk.show ? '' : `<button class="btn" data-act="hint">Show me how</button>`}<button class="btn" data-act="skipturn" ${h || tk.show ? 'style="grid-column:1/-1"' : ''}>Skip this line</button></div>`;
  const box = $('#turn'), mine = at;
  box._opts = u.say.map(i => i.es);
  box._after = (s, es) => {
    if (!s.pass) { tk.tried = true; return; }
    setTimeout(() => { if (tk?.t === t && tk.at === mine && box.isConnected) nextTurn(true, u.say.find(i => i.es === es)); }, 1500);
  };
  if (speak) { scrollTo(0, 0); play(u.hear.es, false, null, other(), true); }
}
function nextTurn(ok, i) { tk.log.push({ i, ok }); if (ok) tk.ok++; tk.at++; tk.tried = tk.peek = tk.show = false; drawTalk(true); }

// ---------- catch the price ----------
let pr = null;
const COLORS = ['#ffb31a', '#25bccb', '#a98bf0', '#ff7a2b'];
function price(id) {
  const lv = LEVELS.find(l => l.id === id);
  if (!lv) {
    view.innerHTML = `<div class="top"><button class="round f" data-go="practice" aria-label="Back to practice">${icon('caret-left')}</button><h1>Catch the price</h1></div><p class="note" style="margin-top:0">Hear a price at normal speed, then tap the right amount.</p>
    ${LEVELS.map((l, i) => `<button class="list" data-go="price/${l.id}"><img src="art/${['street', 'shopping', 'restaurant'][i]}.svg" alt=""><span><b>${l.name}</b>${l.hint}${S.price[l.id] !== undefined ? `. Best: ${S.price[l.id]} of 10` : ''}</span>${icon('caret-right')}</button>`).join('')}`;
    return;
  }
  if (pr?.lv !== lv || pr.at >= 10) pr = { lv, at: 0, res: [], items: [...lv.items].sort(() => Math.random() - .5).slice(0, 10) };
  newPrice();
}
function newPrice() { const i = pr.items[pr.at]; if (i) { pr.opts = choices(i.n, pr.lv); pr.got = null; pr.voice = Math.random() < .5 ? 'a' : 'b'; } drawPrice(); if (i) play(i.es, false, null, pr.voice, true); }
const money = n => '$' + n.toLocaleString('en-US');
function drawPrice() {
  const i = pr.items[pr.at], done = pr.got !== null;
  const top = `<div class="top"><button class="round f" data-go="price" aria-label="Back to levels">${icon('caret-left')}</button><h1 class="one">${pr.lv.name}</h1></div>`;
  if (!i) {
    const ok = pr.res.filter(Boolean).length; S.price[pr.lv.id] = Math.max(S.price[pr.lv.id] || 0, ok); save();
    view.innerHTML = `${top}<div class="card"><img src="art/money.svg" alt=""><p class="big" style="margin-top:20px">${ok} of 10</p><p style="font-size:18px;margin-top:6px">${ok === 10 ? 'Nobody is overcharging you.' : ok > 6 ? 'Your ear is getting quick.' : 'Slow ones first, then try again at full speed.'}</p><div class="stack"><button class="btn dark" data-act="reprice">${icon('arrow-clockwise')}Ten more</button><button class="btn" data-go="price">Change level</button></div></div>`;
    return;
  }
  view.innerHTML = `${top}<div class="dots" aria-hidden="true">${pr.items.map((_, n) => `<i class="${n === pr.at && !done ? 'c' : pr.res[n] === true ? 'y' : pr.res[n] === false ? 'n' : ''}"></i>`).join('')}</div>
  <div class="acts" style="margin:0 0 16px"><button class="btn" data-act="pagain">${icon('speaker-high')}Again</button><button class="btn" data-act="pslow">${icon('speaker-low')}Slowly</button></div>
  <div class="bills">${pr.opts.map((n, k) => `<button data-price="${n}" style="--c:${COLORS[k]}" class="${done ? (n === i.n ? 'right' : n === pr.got ? 'wrong' : 'dim') : ''}" ${done ? 'disabled' : ''}>${money(n)}${done && n === i.n ? icon('check-circle') : ''}</button>`).join('')}</div>
  <div aria-live="polite">${done ? `<div class="res ${pr.got === i.n ? 'pass' : 'fail'}" style="margin-top:16px"><h3>${pr.got === i.n ? '¡Eso!' : `It was ${money(i.n)}`}</h3><p class="es" style="font-size:20px;font-weight:600;margin-top:8px" lang="es-MX">${esc(i.es)}</p><span class="ph">${ph(i.es)}</span></div><button class="btn dark" data-act="pnext" style="width:100%;margin-top:12px">Next price</button>` : ''}</div>`;
}

// ---------- practice ----------
let deck = null;
function decks() {
  const ls = S.lists.filter(l => l.items.length);
  view.innerHTML = `<div class="top"><h1>Practice</h1></div><button class="feature" data-go="talks" style="background:#ea1a82;color:#fff"><span><b>Conversations</b>Rehearse a whole exchange, out loud</span><img src="art/smalltalk.svg" alt=""></button>
  <button class="feature" data-go="price" style="background:#0aa57c;color:#fff"><span><b>Catch the price</b>Hear it fast, tap the amount</span><img src="art/money.svg" alt=""></button>
  <h2 class="sec">Phrase drills</h2><p class="note" style="margin-top:4px">Ten at a time. You see the English and say the Spanish.</p>
  ${ls.length ? `<h2 class="sec">My lists</h2>${ls.map(l => `<button class="list" data-go="practice/l-${l.id}"><img src="${cover(l)}" alt=""><span><b>${esc(l.name)}</b>${tally(l.items)}</span>${icon('caret-right')}</button>`).join('')}<h2 class="sec">Situations</h2>` : ''}
  ${data.cats.map(c => `<button class="list" data-go="practice/s-${c.id}"><img src="art/${c.id}.svg" alt="" loading="lazy"><span><b>${esc(c.name)}</b>${tally(c.sections.flatMap(s => s.items))}</span>${icon('caret-right')}</button>`).join('')}`;
}
const tally = a => `${a.filter(i => passed(i.es)).length} of ${a.length} passed`;
function practice(key) {
  const [k, id] = [key[0], key.slice(2)];
  const src = k === 's' ? data.cats.find(c => c.id === id) : listById(id);
  if (!src) return go('practice');
  const all = k === 's' ? src.sections.flatMap(s => s.items) : src.items;
  if (deck?.key !== key || deck.at >= deck.items.length) {
    const rank = i => { const d = S.done[i.es]; return !d ? 1 : d.last === 'fail' ? 0 : 2 + d.t / 1e14; };
    deck = { key, name: src.name, art: k === 's' ? `art/${id}.svg` : cover(src), items: [...all].sort((a, b) => rank(a) - rank(b)).slice(0, 10).map(i => { const v = variants(i); return v[Math.floor(Math.random() * v.length)]; }), at: 0, res: [], open: false };
  }
  drawCard();
}
function drawCard() {
  const d = deck, i = d.items[d.at];
  const dots = `<div class="dots" aria-hidden="true">${d.items.map((_, n) => `<i class="${n === d.at ? 'c' : d.res[n] === true ? 'y' : d.res[n] === false ? 'n' : ''}"></i>`).join('')}</div>`;
  const top = `<div class="top"><button class="round f" data-go="practice" aria-label="Back to practice">${icon('caret-left')}</button><h1 class="one">${esc(d.name)}</h1></div>`;
  if (!i) {
    const ok = d.res.filter(Boolean).length;
    view.innerHTML = `${top}<div class="card"><img src="${d.art}" alt=""><p class="big" style="margin-top:20px">${ok} of ${d.items.length}</p><p style="font-size:18px;margin-top:6px">${ok === d.items.length ? 'Every one passed. A local would understand you.' : 'passed. The ones you missed come first next time.'}</p><div class="stack"><button class="btn dark" data-act="again">${icon('arrow-clockwise')}Ten more</button></div></div>`;
    return;
  }
  view.innerHTML = `${top}${dots}<div class="card"><img src="${d.art}" alt=""><p class="q">${esc(i.en)}</p>
  ${d.open ? `<p class="es" lang="es-MX" style="font-size:25px;font-weight:700;margin-top:12px">${esc(i.es)}</p><span class="ph">${ph(i.es)}</span>` : ''}
  <div class="acts" data-say="${esc(i.es)}" data-ctx="card"><button class="btn main" data-act="say">${icon('microphone')}Say it in Spanish</button>${d.open ? `<button class="btn" data-act="listen">${icon('speaker-high')}Listen</button>` : `<button class="btn" data-act="reveal">Show me how</button>`}<button class="btn" data-act="next">${d.res[d.at] === undefined ? 'Skip' : 'Next'}</button></div></div>`;
}

// ---------- flashcards ----------
// S.cards: { spanish: record } (see lib/cards.js). A deck is addressed as all, miss, dishes, s-<situation>, w-<topic number> or l-<list>.
let fc = null, cardArt;
const loadArt = () => cardArt ||= fetch('card-art.json').then(r => r.json()).catch(() => { cardArt = null; return { pic: {}, shapes: {} }; });
const PILES = [['', ''], ['Needs work', 'Missed. These come back within a few cards, then again in your next rounds.'], ['Getting there', 'Right, but slowly, or only once since a miss.'], ['Learned', 'Right and quick, or right twice. Each one returns after 1, 3, 7 and then 21 days to check it stuck.']];
const cardOf = i => ({ es: i.es, en: i.en, base: i.base || i.es }), uniq = a => [...new Map(a.map(i => [i.es, cardOf(i)])).values()];
const catCards = c => uniq([...c.sections.flatMap(s => s.items), ...c.words]);
const dishCards = known.map(cardOf);
const everyCard = () => uniq([...data.cats.flatMap(catCards), ...data.words.flatMap(g => g.items), ...dishCards, ...S.lists.flatMap(l => l.items)]);
function cardDeck(key) {
  const id = key.slice(2);
  if (key === 'all') return { name: 'Everything', items: everyCard() };
  if (key === 'miss') return { name: 'Needs work', only: true, items: everyCard().filter(i => pile(S.cards[i.es]) === 1) };
  if (key === 'dishes') return { name: 'Dishes', items: dishCards };
  if (key[0] === 's') { const c = data.cats.find(x => x.id === id); return c && { name: c.name, items: catCards(c) }; }
  if (key[0] === 'w') { const g = data.words[id]; return g && { name: g.name, items: uniq(g.items) }; }
  const l = listById(id); return l && l.items.length ? { name: l.name, items: uniq(l.items) } : null;
}
const piles = items => items.reduce((n, i) => (n[pile(S.cards[i.es])]++, n), [0, 0, 0, 0]);
const meter = n => { const t = n[0] + n[1] + n[2] + n[3] || 1; return `<i class="meter" aria-hidden="true">${[3, 2, 1].map(k => n[k] ? `<i class="p${k}" style="width:${n[k] / t * 100}%"></i>` : '').join('')}</i>`; };
const deckRow = (key, name, items, img) => { const n = piles(items); return `<button class="list deck" data-go="cards/${key}">${img ? `<img src="${img}" alt="" loading="lazy">` : ''}<span><b>${esc(name)}</b>${items.length} cards${n[3] ? `, ${n[3]} learned` : ''}${n[1] ? `, ${n[1]} to work on` : ''}${meter(n)}</span>${icon('caret-right')}</button>`; };
const cardLine = i => entries.has(i.es) || !dishes.has(i.es) ? row(i) : row(i).replace('data-open=', 'data-dish=');
function cardHome() {
  fc = null; loadArt();
  const all = everyCard(), n = piles(all), ls = S.lists.filter(l => l.items.length), first = S.set.front || 'en';
  view.innerHTML = `<div class="top"><h1>Flashcards</h1></div>
  <div class="piles">${[1, 2, 3].map(k => `<button class="p${k}" data-go="cards/pile/${k}"><b>${n[k]}</b>${PILES[k][0]}</button>`).join('')}</div>
  ${n[1] ? `<button class="feature" data-go="cards/miss" style="background:#e2371f;color:#fff"><span><b>Work on your misses</b>${n[1]} ${n[1] === 1 ? 'card' : 'cards'} to get right twice in a row</span><img src="art/emergency.svg" alt=""></button>` : ''}
  <button class="feature" data-go="cards/all" style="background:#ffb31a;color:#1c1024"><span><b>Everything</b>${all.length.toLocaleString('en-US')} cards, 12 at a time</span><img src="art/voluta.svg" alt=""></button>
  <p class="set">Front of the card</p><div class="opt">${[['en', 'English'], ['es', 'Spanish']].map(([v, t]) => `<button data-front="${v}" aria-pressed="${first === v}">${t}</button>`).join('')}</div>
  ${ls.length ? `<h2 class="sec">My lists</h2>${ls.map(l => deckRow('l-' + l.id, l.name, uniq(l.items), cover(l))).join('')}` : ''}
  <h2 class="sec">Activities</h2>${data.cats.map(c => deckRow('s-' + c.id, c.name, catCards(c), `art/${c.id}.svg`)).join('')}${deckRow('dishes', 'Dishes', dishCards, 'art/menu.svg')}
  <h2 class="sec">Word topics</h2>${data.words.map((g, i) => deckRow('w-' + i, g.name, uniq(g.items))).join('')}`;
}
function cardPile(_, k) {
  const items = everyCard().filter(i => pile(S.cards[i.es]) === +k), [name, about] = PILES[k] || []; if (!name) return go('cards');
  if (+k === 1) items.sort((a, b) => S.cards[b.es][2] - S.cards[a.es][2]);
  view.innerHTML = `<div class="top"><button class="round f" data-go="cards" aria-label="Back to flashcards">${icon('caret-left')}</button><h1>${name}</h1></div><p class="note" style="margin-top:0">${about}</p>
  ${+k === 1 && items.length ? `<div class="stack" style="margin:14px 0 6px"><button class="btn dark" data-go="cards/miss">${icon('cards')}Work on these</button></div>` : ''}${items.length ? items.slice(0, 200).map(cardLine).join('') : '<div class="empty"><img src="art/voluta.svg" alt=""><p>No cards here yet.</p></div>'}`;
}
// The picture for a card. Phrases you added yourself borrow the picture of a word inside them.
function cardPic({ pic, shapes }, i) {
  let n = pic[i.es] || pic[i.base];
  if (!n) { const t = ` ${fold(i.es)} `; let best = 0; for (const k in pic) { const f = bare(fold(k)); if (f.length > 3 && f.length > best && t.includes(` ${f} `)) { best = f.length; n = pic[k]; } } }
  if (n && (n[0] === '#' || shapes[n])) return { svg: print(shapes[n] || {}, n), color: n[0] === '#' ? '#ffb31a' : ground(shapes[n].ground) };
  return { svg: `<img src="art/${entries.get(i.es)?.from || 'voluta'}.svg" alt="">`, color: '#ea1a82' };
}
function cardRound(key) {
  if (fc?.key === key && !fc.over) return drawFlash();
  const d = cardDeck(key); if (!d) return go('cards');
  startRound(key, d, round(d.items.map(i => i.es), S.cards, Date.now(), d.only));
}
function startRound(key, d, order) {
  const at = new Map(d.items.map(i => [i.es, i]));
  fc = { key, name: d.name, queue: order.map(k => at.get(k)), total: order.length, shown: {}, first: {}, moved: {}, back: null }; nextFlash();
}
function nextFlash() { const i = fc.queue[0]; fc.open = false; if (i) { fc.shown[i.es] = (fc.shown[i.es] || 0) + 1; fc.t = Date.now(); } else fc.over = true; drawFlash(); }
const CORNER = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M3 3Q24 5 21 21Q5 24 3 3Z"/><path d="M26 4Q33 5 38 3Q34 10 26 4ZM4 26Q5 33 3 38Q10 34 4 26Z"/><path class="c" d="M6 6Q17 9 16 16Q9 15 6 6Z"/></svg>';
async function drawFlash() {
  const i = fc.queue[0], mine = fc, first = S.set.front || 'en';
  const top = `<div class="top"><button class="round f" data-go="cards" aria-label="Back to flashcards">${icon('caret-left')}</button><h1 class="one">${esc(fc.name)}</h1>${fc.back ? `<button class="round f" data-act="fundo" aria-label="Undo the last answer">${icon('arrow-u-up-left')}</button>` : ''}</div>`;
  if (!i) return flashDone(top);
  const c = S.cards[i.es], tag = fc.shown[i.es] > 1 ? 'Back again' : pile(c) ? PILES[pile(c)][0] : 'New';
  const art = await loadArt(); if (fc !== mine || fc.queue[0] !== i || route[0] !== 'cards') return;
  const p = cardPic(art, i), q = first === 'en' ? i.en : i.es, len = q.length > 60 ? 's' : q.length > 26 ? 'm' : 'l';
  view.innerHTML = `${top}<div class="tally"><span>${Object.keys(fc.first).length} of ${fc.total}</span><i class="meter"><i class="p3" style="width:${(fc.total - new Set(fc.queue.map(x => x.es)).size) / fc.total * 100}%"></i></i><span class="tag p${fc.shown[i.es] > 1 ? 1 : pile(c)}">${tag}</span></div>
  <div class="flash${fc.open ? ' open' : ''}" data-say="${esc(i.es)}"><div class="turn">
    <button class="side front" data-act="flip" ${fc.open ? 'inert' : ''}>${CORNER.repeat(4)}<span class="q ${len}" ${first === 'es' ? 'lang="es-MX"' : ''}>${esc(q)}</span><small>Tap to turn over</small></button>
    <div class="side backs" ${fc.open ? '' : 'inert'}><div class="pic" style="background:${p.color}">${p.svg}</div><div class="cap"><div><p class="es ${i.es.length > 34 ? 's' : ''}" lang="es-MX">${esc(i.es)}</p><span class="ph">${ph(i.es)}</span><span class="en">${esc(i.en)}</span></div><button class="round" data-act="listen" aria-label="Listen to ${esc(i.es)}">${icon('speaker-high')}</button></div></div>
  </div></div><div class="marks">${marks()}</div>`;
  if (first === 'es' && !fc.open) play(i.es, false, null, undefined, true);
}
const marks = () => fc.open ? `<button class="btn miss" data-act="fmiss">${icon('x')}Missed it</button><button class="btn got" data-act="fgot">${icon('check')}Got it</button>` : `<button class="btn dark" data-act="flip" style="grid-column:1/-1">Turn over</button>`;
function flip() {
  if (!fc?.queue.length || fc.open) return; const i = fc.queue[0]; fc.open = true; fc.ms = Date.now() - fc.t;
  $('.flash').classList.add('open'); $('.front').inert = true; $('.backs').inert = false; $('.marks').innerHTML = marks(); play(i.es, false, null, undefined, true);
}
function mark(ok) {
  if (!fc?.open) return; speech.cancel(); const i = fc.queue[0], k = i.es, was = S.cards[k];
  fc.back = { queue: [...fc.queue], shown: { ...fc.shown }, first: { ...fc.first }, moved: { ...fc.moved }, k, was };
  const [rec, gap] = grade(was, ok, quick(fc.ms, i.es, i.en), Date.now(), fc.shown[k]);
  S.cards[k] = rec; save(); fc.first[k] ??= ok; fc.moved[k] = rec[0]; fc.queue.shift();
  if (gap && !(ok && fc.queue.length < 2)) fc.queue.splice(Math.min(gap, fc.queue.length), 0, i);
  navigator.vibrate?.(ok ? 25 : [30, 50, 30]); nextFlash(); scrollTo(0, 0);
}
function flashDone(top) {
  const seen = Object.keys(fc.first), right = seen.filter(k => fc.first[k]).length, miss = seen.filter(k => !fc.first[k]), learned = seen.filter(k => fc.moved[k] === 3).length;
  if (!seen.length) { view.innerHTML = `${top}<div class="empty"><img src="art/voluta.svg" alt=""><p>Nothing needs work right now.</p></div><div class="stack"><button class="btn dark" data-go="cards">Choose a deck</button></div>`; return; }
  view.innerHTML = `${top}<div class="card"><p class="big">${right} of ${seen.length}</p><p style="font-size:18px;margin-top:6px">right the first time.${learned ? ` ${learned} ${learned === 1 ? 'is' : 'are'} in your Learned pile.` : ''}</p>
  <div class="stack">${miss.length ? `<button class="btn miss" data-act="fretry">${icon('arrow-clockwise')}Go again on the ${miss.length === 1 ? 'one' : miss.length} you missed</button>` : ''}<button class="btn dark" data-act="fmore">Next round</button><button class="btn" data-go="cards">Choose another deck</button></div></div>
  ${miss.length ? `<h2 class="sec">Missed this round</h2>${miss.map(k => cardLine(dishCards.find(i => i.es === k && !entries.has(k)) || findItem(k))).join('')}` : ''}`;
}
const fcAct = {
  flip, fgot: () => mark(true), fmiss: () => mark(false),
  fretry: () => { const d = cardDeck(fc.key === 'miss' ? 'all' : fc.key); startRound(fc.key, { ...d, name: fc.name }, Object.keys(fc.first).filter(k => !fc.first[k]).sort(() => Math.random() - .5)); scrollTo(0, 0); },
  fmore: () => { const k = fc.key; fc = null; cardRound(k); scrollTo(0, 0); },
  fundo: () => { const { k, was, ...b } = fc.back; if (was) S.cards[k] = was; else delete S.cards[k]; save(); speech.cancel(); Object.assign(fc, b, { back: null, over: false, open: true }); drawFlash(); },
};
// Swipe a turned card: right for got it, left for missed.
let sw = null;
view.addEventListener('pointerdown', e => { if (fc?.open && e.target.closest('.flash') && !e.target.closest('.round')) sw = { x: e.clientX, y: e.clientY, el: $('.flash') }; });
addEventListener('pointermove', e => { if (sw) { const x = e.clientX - sw.x; sw.el.style.transform = `translateX(${x}px) rotate(${x / 28}deg)`; sw.el.dataset.lean = x > 70 ? 'got' : x < -70 ? 'miss' : ''; } });
const drop = e => { if (!sw) return; const x = e.clientX - sw.x, { el } = sw; sw = null; el.style.transform = ''; el.dataset.lean = ''; if (e.type === 'pointerup' && Math.abs(x) > 70) mark(x > 0); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

// ---------- phrase detail ----------
let cur = null;
const findItem = es => entries.get(es) || S.lists.flatMap(l => l.items).find(i => i.es === es) || { es, en: '' };
const swapped = i => { let k = 0; return i.swap.es.map((p, n) => n % 2 ? `<button class="swap" data-swap="${k}" aria-label="Change ${esc(p[i.picks[k]])}">${esc(p[i.picks[k++]])}</button>` : esc(p)).join(''); };
const swapChips = i => slots(i).map((o, k) => `<div class="chips slide" role="group" aria-label="Swap a word">${o.map((w, n) => `<button data-swap="${k}" data-n="${n}" aria-pressed="${i.picks[k] === n}">${esc(w)}</button>`).join('')}</div>`).join('');
function openDetail(es) {
  const i = findItem(es);
  showDetail(i, `<p class="es" lang="es-MX">${i.swap ? swapped(i) : esc(i.es)}</p><span class="ph">${ph(i.es)}</span><span class="en">${esc(i.en)}</span>${i.swap ? swapChips(i) : ''}${i.tip ? `<p class="tip">${esc(i.tip)}</p>` : ''}
  <div class="acts" data-say="${esc(es)}"><button class="btn" data-act="listen">${icon('speaker-high')}Listen</button><button class="btn" data-act="slow">${icon('speaker-low')}Slowly</button><button class="btn main" data-act="say">${icon('microphone')}Say it</button></div>
  ${i.replies ? `<h2>You might hear back</h2>${i.replies.map(row).join('')}` : ''}`, i.base || es);
}
function swapTo(k, n) {
  const p = [...cur.picks], o = slots(cur)[k]; p[k] = n === undefined ? (p[k] + 1) % o.length : +n;
  const y = [...detail.querySelectorAll('.chips')].map(c => c.scrollLeft), es = pick(cur, p).es; speech.cancel(); openDetail(es);
  detail.querySelectorAll('.chips').forEach((c, j) => { c.scrollLeft = y[j]; }); $(`.chips [data-swap="${k}"][aria-pressed=true]`, detail)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); play(es);
}
let redo = null;
function showDetail(item, html, mark, again) {
  const was = !detail.hidden, es = item.es; cur = item; redo = again;
  const saved = S.lists.some(l => l.items.some(i => i.es === es));
  detail.innerHTML = `<div class="bar2"><button class="round" data-act="close" aria-label="Close">${icon('x')}</button><span><button class="round" data-act="show" aria-label="Show it full screen">${icon('arrows-out')}</button><button class="round" data-act="keep" aria-label="Save to a list">${icon(saved ? 'bookmark-simple-fill' : 'bookmark-simple')}</button></span></div>${html}`;
  detail.hidden = false; if (!was) detail.scrollTop = 0; document.body.classList.add('split');
  if (!was) history.pushState({ detail: 1 }, '');
  document.querySelectorAll('#view .row').forEach(r => r.classList.toggle('on', r.dataset.es === mark || r.dataset.es === es));
  if (offline.state.done || offline.has('model')) speech.warm().catch(() => {});
}
const reopen = es => redo ? redo() : openDetail(es);
function closeDetail(silent) {
  if (detail.hidden) return; speech.cancel(); detail.hidden = true; cur = null; document.body.classList.remove('split');
  document.querySelectorAll('.row.on').forEach(r => r.classList.remove('on'));
  if (!silent && history.state?.detail) history.back();
}

// ---------- say it ----------
async function sayIt(box) {
  const opts = box._opts || [box.dataset.say]; let es = opts[0]; const main = $('.btn.main', box); if (!main) return;
  box.querySelector('.res')?.remove();
  const mic = document.createElement('div'); mic.className = 'mic';
  mic.innerHTML = `<div class="wave">${'<i></i>'.repeat(15)}</div><span>Getting ready…</span>`; main.replaceWith(mic);
  const label = $('span', mic), bars = [...mic.querySelectorAll('i')];
  let r, err;
  mic.addEventListener('click', () => speech.stop());
  try {
    r = await speech.listen(opts, decoys(opts), {
      ready: () => { label.textContent = 'Say it now. Tap when done.'; navigator.vibrate?.(30); },
      level: v => { bars.forEach((b, i) => { const m = 1 - Math.abs(i - 7) / 9; b.style.height = 5 + Math.min(38, v * 420 * m * (.7 + Math.random() * .6)) + 'px'; }); },
      thinking: () => { label.textContent = 'Checking…'; },
    });
  } catch (e) { err = e; }
  if (!mic.isConnected) return;
  const btn = document.createElement('button'); btn.className = 'btn main'; btn.dataset.act = 'say'; btn.innerHTML = icon('microphone') + (r || err ? 'Try again' : 'Say it'); mic.replaceWith(btn);
  const res = document.createElement('div');
  if (err) {
    if (err.message === 'cancel') return;
    const why = { denied: ['The microphone is off for this app', 'Tap the lock or settings icon by the address, or hold the app icon, then App info, Permissions, and allow the microphone.'], silence: ["I didn't hear anything", 'Tap, wait for the buzz, then speak close to the phone.'], nomodel: ['The speaking check is still downloading', 'It needs wifi once, then works offline.'] }[err.message] || ['That didn\'t work', 'Close the app fully, open it again and retry.'];
    if (!(err.message in { denied: 1, silence: 1, nomodel: 1 })) console.error(err);
    res.className = 'res none'; res.innerHTML = `<h3>${why[0]}</h3><p>${why[1]}</p>`;
  } else {
    const s = opts.map(o => ({ o, ...score(o, r.limited, r.free, S.set.level) })).sort((a, b) => b.total - a.total)[0]; es = box.dataset.say = s.o; const ws = es.replace(/[^a-záéíóúüñ ]/gi, ' ').split(/\s+/).filter(Boolean);
    const d = S.done[es] ||= { p: 0, f: 0 }; d[s.pass ? 'p' : 'f']++; d.last = s.pass ? 'pass' : 'fail'; d.t = Date.now(); const base = entries.get(es)?.base; if (base && base !== es) { const b = S.done[base] ||= { p: 0, f: 0 }; b[s.pass ? 'p' : 'f']++; b.last = d.last; b.t = d.t; } save(); box._after?.(s, es);
    if (deck && box.dataset.ctx) { deck.res[deck.at] ??= s.pass; }
    res.className = 'res ' + (s.pass ? 'pass' : 'fail');
    const clean = s.words.every(Boolean);
    res.innerHTML = `<h3>${s.pass ? '¡Eso! You passed' : 'Not yet'}</h3><p>${s.pass ? (clean ? 'Clear from start to finish.' : 'A local would understand you. The underlined part could be clearer.') : s.heard ? 'Listen once more, then lean on the underlined parts.' : "I couldn't make out any Spanish. Get closer to the phone and slow down."}</p>
    <div class="w">${ws.map((w, i) => `<span class="${s.words[i] ? 'yes' : 'no'}"><em>${esc(w)}</em><small>${ph(w)}</small></span>`).join('')}</div>
    <div class="two"><button data-act="mine">${icon('play')}Hear yourself</button><button data-act="listen">${icon('speaker-high')}Hear it right</button></div>`;
    navigator.vibrate?.(s.pass ? [40, 60, 40] : 120);
    const n = $('[data-act=next]', box); if (n) n.textContent = 'Next';
  }
  btn.before(res); res.scrollIntoView({ block: 'nearest' });
}
function decoys(opts) {
  const n = opts[0].length, a = [...entries.keys()].filter(k => !opts.includes(k) && Math.abs(k.length - n) < 6), out = [];
  for (let i = 0; i < 20 && a.length; i++) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]);
  return out;
}

// ---------- dialogs ----------
function openDialog(html) { dialog.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; dialog.hidden = false; $('input', dialog)?.focus(); }
function closeDialog() { dialog.hidden = true; dialog.innerHTML = ''; }
function keepDialog() {
  const has = l => l.items.some(i => i.es === cur.es);
  openDialog(`<h2>Save to</h2>${S.lists.map(l => `<button class="pick" data-toggle="${l.id}" aria-pressed="${has(l)}">${icon(has(l) ? 'check-circle' : 'circle')}<span>${esc(l.name)}</span></button>`).join('')}<div class="stack"><button class="btn" data-act="newlist">${icon('plus')}New list</button><button class="btn dark" data-act="shut">Done</button></div>`);
}
const nameDialog = (title, v, act, extra = '') => openDialog(`<h2>${title}</h2><label>Name<input id="name" type="text" maxlength="40" value="${esc(v)}" placeholder="Surf day, Dinner at Contramar…"></label><div class="stack"><button class="btn dark" data-act="${act}">Save</button>${extra}<button class="btn" data-act="shut">Cancel</button></div>`);
function settings() {
  const o = (k, arr) => `<div class="opt">${arr.map(([v, t]) => `<button data-set="${k}:${v}" aria-pressed="${S.set[k] === v}">${t}</button>`).join('')}</div>`;
  openDialog(`<h2>Settings</h2><p class="set" style="margin-top:0">Voice</p>${o('voice', [['b', 'Brighter'], ['a', 'Deeper']])}
  <p class="set">Phonetics</p>${o('style', Object.entries(STYLES).map(([k, v]) => [k, v.label]))}
  <p class="set">Speaking check</p>${o('level', [['forgiving', 'Forgiving'], ['strict', 'Strict']])}
  <p class="set">Offline</p><p class="note" style="margin-top:4px">${offline.state.done ? 'Everything is saved on this phone.' : 'Still saving. Keep the app open on wifi.'}</p>
<p class="note">Your lists, progress, recordings and menu photos never leave this phone. Dish names go to Wikimedia Commons to find example pictures, and to Google when you tap Search Google.</p><div class="stack"><button class="btn dark" data-act="shut">Done</button></div>`);
}

// ---------- one click handler for everything ----------
const A = {
  ...fcAct,
  settings, retry: () => offline.start(), close: () => closeDetail(), shut: closeDialog,
  listen: b => play(b.closest('[data-say]').dataset.say, false, b), slow: b => play(b.closest('[data-say]').dataset.say, true, b),
  say: b => sayIt(b.closest('[data-say]')), mine: () => speech.playMine(),
  keep: keepDialog,
  show: () => { dialog.innerHTML = `<div class="show" data-act="shut"><p class="es" lang="es-MX">${esc(cur.es)}</p><p>Tap to close</p></div>`; dialog.hidden = false; },
  clear: () => { q = ''; group = null; find(); $('#q').focus(); },
  newlist: () => nameDialog('New list', '', 'makelist'),
  makelist: () => {
    const name = $('#name').value.trim(); if (!name) return $('#name').focus();
    const l = { id: 'l' + Date.now().toString(36), name, items: [] }; if (cur) l.items.push({ es: cur.es, en: cur.en, ...(cur.tip && { tip: cur.tip }) });
    S.lists.push(l); save(); closeDialog(); if (cur) { toast(`Saved to ${esc(name)}`); reopen(cur.es); } else go('lists/' + l.id);
  },
  editlist: () => nameDialog('Edit list', listById(route[1]).name, 'renamelist', `<button class="btn" data-act="droplist" style="color:var(--red)">${icon('trash')}Delete list</button>`),
  renamelist: () => { const n = $('#name').value.trim(); if (!n) return; listById(route[1]).name = n; save(); closeDialog(); render(true); },
  droplist: () => {
    const i = S.lists.findIndex(l => l.id === route[1]), [l] = S.lists.splice(i, 1); save(); closeDialog(); go('lists');
    toast(`Deleted ${esc(l.name)} <button data-act="undo">Undo</button>`, 7000); A.undo = () => { S.lists.splice(i, 0, l); save(); toast('List restored'); render(); };
  },
  addown: () => openDialog(`<h2>Add your own phrase</h2><label>Spanish<input id="own-es" type="text" lang="es" autocapitalize="sentences" maxlength="120"></label><label>English<input id="own-en" type="text" maxlength="120"></label><p class="note">Voluta writes the phonetics for you.</p><div class="stack"><button class="btn dark" data-act="saveown">Save</button><button class="btn" data-act="shut">Cancel</button></div>`),
  saveown: () => { const es = $('#own-es').value.trim(), en = $('#own-en').value.trim(); if (!es) return $('#own-es').focus(); const l = listById(route[1]); if (!l.items.some(i => i.es === es)) l.items.push({ es, en }); save(); closeDialog(); render(true); },
  reveal: () => { deck.open = true; drawCard(); }, next: () => { speech.cancel(); deck.at++; deck.open = false; drawCard(); scrollTo(0, 0); },
  again: () => { const k = deck.key; deck = null; practice(k); scrollTo(0, 0); },
  update: () => offline.applyUpdate(),
  help: () => { speech.cancel(); S.set.help = !S.set.help; save(); drawTalk(); }, peek: () => { tk.peek = true; drawTalk(); }, hint: () => { tk.show = true; drawTalk(); },
  hearthem: b => play(tk.t.turns[tk.at].hear.es, false, b, other()), skipturn: () => { speech.cancel(); nextTurn(false, tk.t.turns[tk.at].say[0]); },
  retalk: () => { S.set.help = false; save(); const { t } = tk; tk = null; talk(t.id); },
  pagain: b => play(pr.items[pr.at].es, false, b, pr.voice), pslow: b => play(pr.items[pr.at].es, true, b, pr.voice), pnext: () => { pr.at++; newPrice(); scrollTo(0, 0); }, reprice: () => price(pr.lv.id),
  otherpic: async b => { const k = $('.hero .plate', detail).dataset.photo; b.disabled = true; try { await photos.other(dishes.get(k)); } catch { return toast('No signal, or no other photo right now.'); } document.querySelectorAll('.plate').forEach(p => { if (p.dataset.photo === k) fillPlate(p); }); fillHero(); },
  menus: () => go('menu'), reread: () => readMenu(menuById(route[1])),
  dropmenu: () => {
    const i = S.menus.findIndex(m => m.id === route[1]), [m] = S.menus.splice(i, 1); save(); go('menu');
    const t = setTimeout(() => dropPics(m), 7500); toast('Menu deleted <button data-act="undo">Undo</button>', 7000); A.undo = () => { clearTimeout(t); S.menus.splice(i, 0, m); save(); toast('Menu restored'); render(); };
  },
  up: () => history.length > 1 ? history.back() : go('find'), mclear: () => { mq = ''; drawMenu(); $('#mq').value = ''; $('#mq').focus(); },
};
document.addEventListener('click', e => {
  if (e.target === dialog) return closeDialog();
  const web = e.target.closest('a.google');
  if (web) { if (innerWidth < 600 && !detail.hidden && !detail.contains(web)) { e.preventDefault(); return closeDetail(); } if (!navigator.onLine) { e.preventDefault(); toast('Google needs signal. Try again when you have some.'); } return; }
  const b = e.target.closest('[data-go],[data-swap],[data-dish],[data-scan],[data-page],[data-price],[data-filter],[data-dgroup],[data-open],[data-play],[data-act],[data-part],[data-group],[data-toggle],[data-set],[data-front]');
  if (!b) { if (innerWidth < 600 && !detail.hidden && dialog.hidden && !detail.contains(e.target)) closeDetail(); return; }
  if (innerWidth < 600 && !detail.hidden && dialog.hidden && !detail.contains(b) && !b.closest('#toast')) return closeDetail();
  const d = b.dataset;
  if ('go' in d) { if (location.hash.replace(/^#\/?/, '') === d.go) render(); else go(d.go); }
  else if (d.swap) swapTo(+d.swap, d.n); else if (d.dish) openDish(d.dish); else if (d.scan) openScan(+d.scan);
  else if (d.page) photos.saved(d.page).then(p => { if (p) { dialog.innerHTML = `<button class="look" data-act="shut" aria-label="Close"><img src="${p.src}" alt="Your menu photo"></button>`; dialog.hidden = false; } });
  else if (d.price) { pr.got = +d.price; pr.res[pr.at] = pr.got === pr.items[pr.at].n; navigator.vibrate?.(pr.res[pr.at] ? [40, 60, 40] : 120); drawPrice(); }
  else if (d.filter) { mf.has(d.filter) ? mf.delete(d.filter) : mf.add(d.filter); drawMenu(); } else if ('dgroup' in d) { const x = b.parentElement.scrollLeft; mg = d.dgroup; drawMenu(); $('.slide').scrollLeft = x; }
  else if (d.front) { S.set.front = d.front; save(); render(true); }
  else if (d.open) openDetail(d.open); else if (d.play) play(d.play, false, b);
  else if (d.part) { part[route[1]] = d.part; const top = $('.seg').offsetTop; render(true); if (scrollY > top) scrollTo(0, top); }
  else if ('group' in d) { group = d.group || null; hits(); scrollTo(0, 0); }
  else if (d.toggle) { const l = listById(d.toggle), i = l.items.findIndex(x => x.es === cur.es); if (i >= 0) l.items.splice(i, 1); else l.items.push({ es: cur.es, en: cur.en, ...(cur.tip && { tip: cur.tip }) }); save(); keepDialog(); }
  else if (d.set) { const [k, v] = d.set.split(':'); S.set[k] = v; save(); settings(); if (k === 'voice') play('Buenos días'); if (k === 'style') { const es = cur?.es, f = redo; render(true); if (es) f ? f() : openDetail(es); } }
  else if (d.act === 'shut') { const es = cur?.es; closeDialog(); if (es && !detail.hidden) { const r = $('.res', detail); if (!r) reopen(es); else $('[data-act=keep]', detail).innerHTML = icon(S.lists.some(l => l.items.some(i => i.es === es)) ? 'bookmark-simple-fill' : 'bookmark-simple'); } if (route[0] === 'lists') { const y = es; render(true); if (y) openDetail(y); } }
  else A[d.act]?.(b);
});
document.addEventListener('change', e => { if ('pics' in e.target.dataset) { const f = [...e.target.files]; e.target.value = ''; takePics(f); } });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!dialog.hidden) closeDialog(); else closeDetail(); } if (route[0] === 'cards' && fc?.open && dialog.hidden && detail.hidden) { if (e.key === 'ArrowRight') mark(true); if (e.key === 'ArrowLeft') mark(false); } if (e.key === 'Enter' && e.target.id === 'name') $('.box .btn.dark').click(); if (e.key === 'Enter' && ['q', 'mq'].includes(e.target.id)) e.target.blur(); });

offline.onupdate(() => toast('A new version is ready <button data-act="update">Restart</button>', 0));
speech.setup(offline);
offline.onchange(freshen);
offline.onchange(() => { if (offline.state.done) setTimeout(() => photos.fill(data.dishes), 4000); });
render(); offline.start();
