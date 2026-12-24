// Parses src/phrases.txt and src/words.txt into plain data.
import fs from 'node:fs';
import { LEVELS } from '../src/lib/prices.js';
import { variants } from '../src/lib/swap.js';
// "{dos|tres} mesas" -> ['', ['dos','tres'], ' mesas']
const cut = t => t.split(/\{([^}]*)\}/).map((x, i) => i % 2 ? x.split('|') : x);
const root = new URL('../src/', import.meta.url);
export function load() {
  const cats = []; let cat, sec, last;
  for (const raw of fs.readFileSync(new URL('phrases.txt', root), 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('# ')) continue;
    if (l[0] === '@') {
      const [id, name, , , hint] = l.slice(1).split('|').map(x => x.trim());
      cats.push(cat = { id, name, hint, sections: [], words: [], hear: [] }); continue;
    }
    if (l.startsWith('## ')) { cat.sections.push(sec = { name: l.slice(3), items: [] }); continue; }
    const kind = '*<>'.includes(l[0]) ? l[0] : '';
    const m = (kind ? l.slice(1).trim() : l).match(/^(.*?) = (.*?)(?: ; (.*))?$/);
    if (!m) throw new Error('Cannot read line: ' + raw);
    const it = { es: m[1], en: m[2] };
    if (it.es.includes('{')) {
      it.swap = { es: cut(m[1]), en: cut(m[2]) };
      it.swap.es.forEach((o, i) => { if (i % 2 && o.length !== it.swap.en[i]?.length) throw new Error('Swaps do not line up: ' + raw); });
      Object.assign(it, variants(it)[0]);
    } if (m[3]) it.tip = m[3];
    if (kind === '*') cat.words.push(it);
    else if (kind === '<') cat.hear.push(it);
    else if (kind === '>') (last.replies ||= []).push(it);
    else sec.items.push(last = it);
  }
  for (const c of cats) c.sections = c.sections.filter(s => s.items.length);
  const words = [];
  for (const l of fs.readFileSync(new URL('words.txt', root), 'utf8').split('\n')) {
    if (l.startsWith('## ')) { words.push({ name: l.slice(3).trim(), items: [] }); continue; }
    if (!l.includes('|') || l[0] === '#') continue;
    const [en, es] = l.split('|'); words.at(-1).items.push({ en, es });
  }
  const talks = []; let t;
  for (const raw of fs.readFileSync(new URL('talks.txt', root), 'utf8').split('\n')) {
    const l = raw.trim(); if (!l || l[0] === '#') continue;
    if (l[0] === '@') { const [id, name, art, hint] = l.slice(1).split('|').map(x => x.trim()); talks.push(t = { id, name, art, hint, turns: [] }); continue; }
    const m = l.slice(1).trim().match(/^(.*?) = (.*)$/), it = { es: m[1], en: m[2] };
    if (l[0] === '<') t.turns.push({ hear: it, say: [] }); else t.turns.at(-1).say.push(it);
  }
  const pics = JSON.parse(fs.readFileSync(new URL('photo-picks.json', root), 'utf8'));
  const seek = Object.fromEntries(fs.readFileSync(new URL('photo-search.txt', root), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|')));
  const dishes = fs.readFileSync(new URL('dishes.txt', root), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
    const [mark, order, what, has, heat, group, made] = l.split('|').map(x => x.trim()), name = mark.replace('~', '');
    return { es: name, order: order[0] === '¿' ? order : `Me da ${order}, por favor`, en: what, has: has.split(',').map(x => x.trim()), heat: +heat, group, made: made.split(',').map(x => x.trim()), ...(mark[0] === '~' && { gen: 1 }), ...(seek[name] && { seek: seek[name] }), ...(pics[name] && { pic: pics[name] }) };
  });
  const gloss = fs.readFileSync(new URL('menu-words.txt', root), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [es, en] = l.split(' ='); return [es.replace('~', '').trim(), en.trim(), l[0] === '~' ? 0 : 1]; });
  return { cats, words, talks, dishes, gloss };
}
export function allSpanish({ cats, words, talks, dishes }) {
  const s = new Set();
  const add = i => { variants(i).forEach(v => s.add(v.es)); (i.replies || []).forEach(add); };
  for (const c of cats) { c.sections.forEach(x => x.items.forEach(add)); c.words.forEach(add); c.hear.forEach(add); }
  words.forEach(g => g.items.forEach(add));
  talks.forEach(t => t.turns.forEach(u => { add(u.hear); u.say.forEach(add); }));
  dishes.filter(d => !d.gen).forEach(d => { s.add(d.es); s.add(d.order); });
  LEVELS.forEach(l => l.items.forEach(i => s.add(i.es)));
  return [...s];
}
if (process.argv[2] === 'list') { console.log(JSON.stringify(allSpanish(load()))); }
