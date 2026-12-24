// Parses src/phrases.txt and src/words.txt into plain data.
import fs from 'node:fs';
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
    const it = { es: m[1], en: m[2] }; if (m[3]) it.tip = m[3];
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
  return { cats, words };
}
export function allSpanish({ cats, words }) {
  const s = new Set();
  const add = i => { s.add(i.es); (i.replies || []).forEach(add); };
  for (const c of cats) { c.sections.forEach(x => x.items.forEach(add)); c.words.forEach(add); c.hear.forEach(add); }
  words.forEach(g => g.items.forEach(add));
  return [...s];
}
if (process.argv[2] === 'list') { console.log(JSON.stringify(allSpanish(load()))); }
