import { phoneticWord, phonetic, STYLES } from './lib/phonetics.js';
import { score } from './lib/score.js';
import * as offline from './lib/offline.js';
import * as speech from './lib/speech.js';
import { ICONS } from './icons.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = n => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true">${ICONS[n]}</svg>`;
const view = $('#view'), detail = $('#detail'), dialog = $('#dialog');

// ---------- data and saved state (stays on this phone) ----------
const data = await (await fetch('data.json')).json();
const entries = new Map();
const addEntry = (i, from) => { if (!entries.has(i.es)) entries.set(i.es, { ...i, from }); (i.replies || []).forEach(r => addEntry(r, from)); };
for (const c of data.cats) { c.sections.forEach(s => s.items.forEach(i => addEntry(i, c.id))); c.words.forEach(i => addEntry(i, c.id)); c.hear.forEach(i => addEntry(i, c.id)); }
data.words.forEach(g => g.items.forEach(i => addEntry(i, null)));

const KEY = 'voluta';
const S = Object.assign({ lists: [{ id: 'l1', name: 'Favorites', items: [] }], done: {}, set: {} }, read());
S.set = Object.assign({ voice: 'b', style: 'caps', level: 'forgiving' }, S.set);
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('This phone is out of space, so that was not saved.'); } }

// ---------- small helpers ----------
const ph = t => esc(phonetic(t, S.set.style)).replace(/[A-Z]{1,}(?:[A-Z']*)/g, m => `<b>${m}</b>`);
const lite = c => ['#2a4bd7', '#e2371f', '#0aa57c', '#ea1a82'].includes(c);
let toastT; function toast(html, ms = 2600) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); if (ms) toastT = setTimeout(() => t.classList.remove('on'), ms); }
const passed = es => S.done[es]?.p > 0;
const row = i => `<div class="row" data-es="${esc(i.es)}"><button class="t" data-open="${esc(i.es)}"><span class="es" lang="es-MX">${esc(i.es)}${passed(i.es) ? `<svg class="ok" viewBox="0 0 256 256" fill="currentColor" role="img" aria-label="Passed">${ICONS['check-circle']}</svg>` : ''}</span><span class="ph">${ph(i.es)}</span><span class="en">${esc(i.en)}</span></button><button class="round" data-play="${esc(i.es)}" aria-label="Listen to ${esc(i.es)}">${icon('speaker-high')}</button></div>`;

async function play(es, slow, btn) {
  btn?.classList.add('playing');
  try { await speech.play(es, { voice: S.set.voice, slow }); }
  catch (e) { toast(e.message === 'novoice' ? 'This phone has no Spanish voice for words you added. The phonetics still work.' : 'The voices are still downloading. Try again in a moment.'); }
  btn?.classList.remove('playing');
}

// ---------- routes ----------
const TABS = [['', 'house-simple', 'Situations'], ['lists', 'bookmark-simple', 'My lists'], ['find', 'magnifying-glass', 'Look up'], ['practice', 'microphone', 'Practice']];
let route = [], scroll = {};
const go = h => { location.hash = '#/' + h; };
function render(keep) {
  const path = location.hash.replace(/^#\/?/, ''); const y = scrollY;
  route = path.split('/').map(decodeURIComponent);
  closeDetail(true);
  const [a, b] = route;
  $('#tabs').innerHTML = TABS.map(([id, ic, t]) => `<button data-go="${id}" ${(id || 's') === (a || 's') || (id === '' && a === 's') ? 'aria-current="page"' : ''}>${icon(ic)}${t}</button>`).join('');
  const f = { s: situation, lists: b ? oneList : lists, find, practice: b ? practice : decks }[a] || home;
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
  ${p === 'say' ? c.sections.map(s => `<h2 class="sec">${esc(s.name)}</h2>${s.items.map(row).join('')}`).join('') + `<div class="stack"><button class="btn dark" data-go="practice/s-${c.id}">${icon('microphone')}Practice these</button></div>`
    : p === 'words' ? c.words.map(row).join('') : `<p class="note">What people may say to you. Tap one to hear it.</p>` + c.hear.map(row).join('')}`;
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
  return out.sort((a, b) => b[0] - a[0]).slice(0, 40).map(x => x[1]);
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
      : `<p class="note">${entries.size.toLocaleString('en-US')} words and phrases, all offline. Or browse by topic:</p><div class="chips">${data.words.map(x => `<button data-group="${esc(x.name)}">${esc(x.name)}</button>`).join('')}</div>`;
    return;
  }
  if (h.length) { el.innerHTML = `<div style="margin-top:10px">${h.map(row).join('')}</div>`; return; }
  const parts = fold(q).split(' ').filter(w => !SKIP.has(w)).map(w => search(w)[0]).filter(Boolean);
  el.innerHTML = (parts.length ? `<p class="note">No exact match, but these words are in it:</p>${[...new Set(parts)].map(row).join('')}` : `<div class="empty"><img src="art/voluta.svg" alt=""><p>“${esc(q)}” isn't in the offline library. Try a simpler word.</p></div>`)
    + `<p class="note">With signal, you can <a href="https://translate.google.com/?sl=auto&tl=es&op=translate&text=${encodeURIComponent(q)}" target="_blank" rel="noopener" style="color:var(--say)">check Google Translate</a>, then save the answer to one of your lists.</p>`;
}

// ---------- practice ----------
let deck = null;
function decks() {
  const ls = S.lists.filter(l => l.items.length);
  view.innerHTML = `<div class="top"><h1>Practice</h1></div><p class="note" style="margin-top:0">Pick a set. You'll see ten in English and say each one in Spanish.</p>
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
    deck = { key, name: src.name, art: k === 's' ? `art/${id}.svg` : cover(src), items: [...all].sort((a, b) => rank(a) - rank(b)).slice(0, 10), at: 0, res: [], open: false };
  }
  drawCard();
}
function drawCard() {
  const d = deck, i = d.items[d.at];
  const dots = `<div class="dots" aria-hidden="true">${d.items.map((_, n) => `<i class="${n === d.at ? 'c' : d.res[n] === true ? 'y' : d.res[n] === false ? 'n' : ''}"></i>`).join('')}</div>`;
  const top = `<div class="top"><button class="round f" data-go="practice" aria-label="Back to practice">${icon('caret-left')}</button><h1 style="font-size:26px">${esc(d.name)}</h1></div>`;
  if (!i) {
    const ok = d.res.filter(Boolean).length;
    view.innerHTML = `${top}<div class="card"><img src="${d.art}" alt=""><p class="big" style="margin-top:20px">${ok} of ${d.items.length}</p><p style="font-size:18px;margin-top:6px">${ok === d.items.length ? 'Every one passed. A local would understand you.' : 'passed. The ones you missed come first next time.'}</p><div class="stack"><button class="btn dark" data-act="again">${icon('arrow-clockwise')}Ten more</button></div></div>`;
    return;
  }
  view.innerHTML = `${top}${dots}<div class="card"><img src="${d.art}" alt=""><p class="q">${esc(i.en)}</p>
  ${d.open ? `<p class="es" lang="es-MX" style="font-size:25px;font-weight:700;margin-top:12px">${esc(i.es)}</p><span class="ph" style="font-size:19px">${ph(i.es)}</span>` : ''}
  <div class="acts" data-say="${esc(i.es)}" data-ctx="card"><button class="btn main" data-act="say">${icon('microphone')}Say it in Spanish</button>${d.open ? `<button class="btn" data-act="listen">${icon('speaker-high')}Listen</button>` : `<button class="btn" data-act="reveal">Show me how</button>`}<button class="btn" data-act="next">${d.res[d.at] === undefined ? 'Skip' : 'Next'}</button></div></div>`;
}

// ---------- phrase detail ----------
let cur = null;
const findItem = es => entries.get(es) || S.lists.flatMap(l => l.items).find(i => i.es === es) || { es, en: '' };
function openDetail(es) {
  const was = !detail.hidden; cur = findItem(es);
  const saved = S.lists.some(l => l.items.some(i => i.es === es));
  detail.innerHTML = `<div class="bar2"><button class="round" data-act="close" aria-label="Close">${icon('x')}</button><span><button class="round" data-act="show" aria-label="Show it full screen">${icon('arrows-out')}</button><button class="round" data-act="keep" aria-label="Save to a list">${icon(saved ? 'bookmark-simple-fill' : 'bookmark-simple')}</button></span></div>
  <p class="es" lang="es-MX">${esc(cur.es)}</p><span class="ph">${ph(cur.es)}</span><span class="en">${esc(cur.en)}</span>${cur.tip ? `<p class="tip">${esc(cur.tip)}</p>` : ''}
  <div class="acts" data-say="${esc(es)}"><button class="btn" data-act="listen">${icon('speaker-high')}Listen</button><button class="btn" data-act="slow">${icon('speaker-low')}Slowly</button><button class="btn main" data-act="say">${icon('microphone')}Say it</button></div>
  ${cur.replies ? `<h2>You might hear back</h2>${cur.replies.map(row).join('')}` : ''}`;
  detail.hidden = false; detail.scrollTop = 0; document.body.classList.add('split');
  if (!was) history.pushState({ detail: 1 }, '');
  document.querySelectorAll('#view .row').forEach(r => r.classList.toggle('on', r.dataset.es === es));
  if (offline.state.done || offline.has('model')) speech.warm().catch(() => {});
}
function closeDetail(silent) {
  if (detail.hidden) return; speech.cancel(); detail.hidden = true; cur = null; document.body.classList.remove('split');
  document.querySelectorAll('.row.on').forEach(r => r.classList.remove('on'));
  if (!silent && history.state?.detail) history.back();
}

// ---------- say it ----------
async function sayIt(box) {
  const es = box.dataset.say, main = $('.btn.main', box); if (!main) return;
  box.querySelector('.res')?.remove();
  const mic = document.createElement('div'); mic.className = 'mic';
  mic.innerHTML = `<div class="wave">${'<i></i>'.repeat(15)}</div><span>Getting ready…</span>`; main.replaceWith(mic);
  const label = $('span', mic), bars = [...mic.querySelectorAll('i')];
  let r, err;
  mic.addEventListener('click', () => speech.stop());
  try {
    r = await speech.listen(es, decoys(es), {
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
    const s = score(es, r.limited, r.free, S.set.level), ws = es.replace(/[^a-záéíóúüñ ]/gi, ' ').split(/\s+/).filter(Boolean);
    const d = S.done[es] ||= { p: 0, f: 0 }; d[s.pass ? 'p' : 'f']++; d.last = s.pass ? 'pass' : 'fail'; d.t = Date.now(); save();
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
function decoys(es) {
  const n = es.length, a = [...entries.keys()].filter(k => k !== es && Math.abs(k.length - n) < 6), out = [];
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
  <p class="note">Your lists, progress and recordings never leave this phone.</p><div class="stack"><button class="btn dark" data-act="shut">Done</button></div>`);
}

// ---------- one click handler for everything ----------
const A = {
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
    S.lists.push(l); save(); closeDialog(); if (cur) { toast(`Saved to ${esc(name)}`); openDetail(cur.es); } else go('lists/' + l.id);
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
};
document.addEventListener('click', e => {
  if (e.target === dialog) return closeDialog();
  const b = e.target.closest('[data-go],[data-open],[data-play],[data-act],[data-part],[data-group],[data-toggle],[data-set]');
  if (!b) { if (innerWidth < 600 && !detail.hidden && dialog.hidden && !detail.contains(e.target)) closeDetail(); return; }
  if (innerWidth < 600 && !detail.hidden && dialog.hidden && !detail.contains(b) && !b.closest('#toast')) return closeDetail();
  const d = b.dataset;
  if ('go' in d) { if (location.hash.replace(/^#\/?/, '') === d.go) render(); else go(d.go); }
  else if (d.open) openDetail(d.open); else if (d.play) play(d.play, false, b);
  else if (d.part) { part[route[1]] = d.part; const top = $('.seg').offsetTop; render(true); if (scrollY > top) scrollTo(0, top); }
  else if ('group' in d) { group = d.group || null; hits(); scrollTo(0, 0); }
  else if (d.toggle) { const l = listById(d.toggle), i = l.items.findIndex(x => x.es === cur.es); if (i >= 0) l.items.splice(i, 1); else l.items.push({ es: cur.es, en: cur.en, ...(cur.tip && { tip: cur.tip }) }); save(); keepDialog(); }
  else if (d.set) { const [k, v] = d.set.split(':'); S.set[k] = v; save(); settings(); if (k === 'voice') play('Buenos días'); if (k === 'style') { const es = cur?.es; render(true); if (es) openDetail(es); } }
  else if (d.act === 'shut') { const es = cur?.es; closeDialog(); if (es && !detail.hidden) { const r = $('.res', detail); if (!r) openDetail(es); else $('[data-act=keep]', detail).innerHTML = icon(S.lists.some(l => l.items.some(i => i.es === es)) ? 'bookmark-simple-fill' : 'bookmark-simple'); } if (route[0] === 'lists') { const y = es; render(true); if (y) openDetail(y); } }
  else A[d.act]?.(b);
});
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!dialog.hidden) closeDialog(); else closeDetail(); } if (e.key === 'Enter' && e.target.id === 'name') $('.box .btn.dark').click(); if (e.key === 'Enter' && e.target.id === 'q') e.target.blur(); });

offline.onupdate(() => toast('A new version is ready <button data-act="update">Restart</button>', 0));
speech.setup(offline);
render(); offline.start();
