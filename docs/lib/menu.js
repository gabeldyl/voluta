// Turns the lines read from a menu photo into dishes: names, prices and printed descriptions, matched to the dish list.
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const SMALL = new Set('de del la el los las al a con en y e o u un una unos unas su sus nuestro nuestra orden pza pzas pieza piezas gr grs g kg ml lt oz rico rica ricos ricas famoso famosa famosos famosas tradicional tradicionales'.split(' '));
const one = w => w.length > 4 ? w.replace(/(?<=[^aeiou])es$|(?<=[aeiou])s$/, '') : w;
const words = s => fold(s).split(' ').filter(w => w && !SMALL.has(w) && !/^\d+$/.test(w)).map(one);
// 0 to 1: how alike two words are, allowing for misread letters.
function alike(a, b) {
  if (a === b) return 1; const n = a.length, m = b.length; if (Math.abs(n - m) > 2 || Math.min(n, m) < 4) return 0;
  let p = Array.from({ length: m + 1 }, (_, i) => i);
  for (let i = 1; i <= n; i++) { const q = [i]; for (let j = 1; j <= m; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return 1 - p[m] / Math.max(n, m);
}
const SAME = .75;
// Words that may come before the dish's own name: "pastel de tres leches", "filete de robalo".
const LEAD = new Set(['pastel', 'plato', 'copa', 'vaso', 'tarro', 'jarra', 'media', 'filete', 'corte', 'delicioso', 'deliciosa']);
// Headings, with what to put in front of a bare "Pastor" or "Jamaica" listed under them.
const HEADS = { taco: ['Tacos', 'tacos'], tamal: ['Tamales', 'tamal'], torta: ['Sandwiches', 'torta'], quesadilla: ['Quesadillas', 'quesadilla'], tostada: ['Tostadas', 'tostada'], enchilada: ['Enchiladas', 'enchiladas'], huevo: ['Eggs', 'huevos'], tlayuda: ['Tlayudas', 'tlayuda'], sincronizada: ['Sincronizadas', 'sincronizada'], gringa: ['Gringas', 'gringas'], hamburguesa: ['Burgers', 'hamburguesa'], burrito: ['Burritos', 'burrito'], sope: ['Sopes', 'sope'], huarache: ['Huaraches', 'huarache'], gordita: ['Gorditas', 'gordita'], memela: ['Memelas', 'memelas'], alambre: ['Alambres', 'alambre'], pizza: ['Pizzas', 'pizza'], crepa: ['Crepes', 'crepas'], sandwich: ['Sandwiches', 'sándwich'], baguette: ['Baguettes', 'baguette'], mole: ['Moles', 'mole'], ceviche: ['Ceviches', 'ceviche'], camaron: ['Shrimp', 'camarones'], pescado: ['Fish', 'pescado'], pulpo: ['Octopus', 'pulpo'], coctel: ['Cocktails', 'coctel'], cocteleria: ['Cocktails'], agua: ['Waters', 'agua'], 'agua fresca': ['Fruit waters', 'agua'], sopa: ['Soups', 'sopa'], caldo: ['Soups', 'caldo'], jugo: ['Juices', 'jugo'], pastel: ['Cakes', 'pastel'], chilaquil: ['Chilaquiles', 'chilaquiles'], empanada: ['Turnovers', 'empanada'],
  entrada: ['Starters'], antojito: ['Small plates'], botana: ['Snacks'], ensalada: ['Salads', 'ensalada'], desayuno: ['Breakfast'], almuerzo: ['Brunch'], comida: ['Lunch'], cena: ['Dinner'], 'plato fuerte': ['Mains'], fuerte: ['Mains'], principal: ['Mains'], especialidad: ['Specialties'], marisco: ['Seafood'], carne: ['Meats'], corte: ['Steaks'], ave: ['Poultry'], pollo: ['Chicken'], pasta: ['Pasta'], guarnicion: ['Sides'], complemento: ['Sides'], extra: ['Extras'], salsa: ['Salsas', 'salsa'], postre: ['Desserts'], bebida: ['Drinks'], refresco: ['Soft drinks'], cafe: ['Coffee', 'café'], cerveza: ['Beer'], vino: ['Wine', 'vino'], mezcal: ['Mezcal'], licor: ['Spirits'], 'del mar': ['From the sea'], mar: ['From the sea'], tierra: ['From the land'], parrilla: ['From the grill'], brasa: ['From the grill'] };

export function maker({ dishes, gloss }) {
  const list = dishes.map(d => ({ d, w: words(d.es), glued: fold(d.es).replace(/ /g, '') })), terms = new Map();
  for (const [es, en, food] of gloss) { terms.set(fold(es), { en, food }); if (!terms.has(fold(es).split(' ').map(one).join(' '))) terms.set(fold(es).split(' ').map(one).join(' '), { en, food }); }
  const longest = Math.max(...[...terms.keys()].map(k => k.split(' ').length));

  // Is this list dish named at the start of the line? The dish with the most matching words wins.
  function match(name) {
    const l = words(name), glued = fold(name).replace(/ /g, ''); let best = null;
    for (const c of list) {
      let score = 0, ok = c.w.length > 0, at = l.length > 1 && LEAD.has(l[0]) && c.w[0] !== l[0] ? 1 : 0; const first = at, used = new Set();
      for (const [i, w] of c.w.entries()) { let top = 0, k = -1; for (let j = at; j < Math.min(l.length, i ? at + 3 : first + 1); j++) { const s = alike(w, l[j]); if (s > top) { top = s; k = j; } } if (top < SAME) { ok = false; break; } score += top; at = k + 1; used.add(l[k]); }
      if (!ok && c.glued.length > 6 && alike(c.glued, glued) > .85) { ok = true; score = c.w.length * .9; l.forEach(w => used.add(w)); }
      if (ok) { const s = score - .1 * Math.max(0, l.length - c.w.length); if (!best || s > best.s || (s === best.s && best.d.gen && !c.d.gen)) best = { d: c.d, s, used: first ? used.add(l[0]) : used, extra: Math.max(0, l.length - c.w.length) }; }
    }
    return best;
  }
  // A list dish mentioned later in the line, such as "pollo en mole negro".
  const within = name => { const t = ' ' + words(name).join(' ') + ' '; return list.filter(c => c.w.length > 1 && t.includes(' ' + c.w.join(' ') + ' ')).sort((a, b) => b.w.length - a.w.length)[0]?.d; };
  function term(w) { if (terms.has(w)) return terms.get(w); if (terms.has(one(w))) return terms.get(one(w)); if (w.length > 4) for (const [k, v] of terms) if (alike(k, w) >= .84) return v; return null; }
  function explain(text) {
    const out = [], foods = []; let missed = 0;
    const t = text.toLowerCase().replace(/[,;:.()/]/g, ' , ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < t.length;) {
      let n = 0, hit; if (t[i] === ',') { i++; continue; }
      for (n = Math.min(longest, t.length - i); n > 0; n--) { const k = fold(t.slice(i, i + n).join(' ')); if (k && (hit = n > 1 ? terms.get(k) : term(k))) break; }
      if (hit) { if (hit.en) out.push(hit); if (hit.food && !foods.includes(hit.en)) foods.push(hit.en); i += n; } else { if (!/^\W*\d/.test(t[i])) { out.push({ en: t[i], raw: 1 }); missed++; } i++; }
    }
    let en = ''; const join = /^(with|without|and|or|in|served with)$/;
    out.forEach((x, i) => { en += (i ? join.test(out[i - 1].en) || join.test(x.en) ? ' ' : ', ' : '') + x.en; });
    if (foods.some(f => / chili/.test(f)) && foods.includes('chili')) foods.splice(foods.indexOf('chili'), 1);
    return { en: en.replace(/ (with|and|or|in)$/, ''), foods, missed, known: out.length - missed };
  }

  function heading(text) {
    const l = words(text).slice(0, 4); if (!l.length) return null;
    const sum = h => h.split(' ').filter(x => !SMALL.has(x)).reduce((t, x, i) => t + alike(x, l[i] || ''), 0); // "sopas" is closer to sopa than to sope
    const k = Object.keys(HEADS).filter(h => { const w = h.split(' ').filter(x => !SMALL.has(x)); return w.every((x, i) => alike(x, l[i] || '') >= SAME); }).sort((a, b) => b.length - a.length || sum(b) - sum(a))[0];
    return k && l.length <= k.split(' ').length + 1 ? { en: HEADS[k][0], front: HEADS[k][1] } : null;
  }

  return function understand(raw) {
    // Straighten the page. A photo taken at an angle leans differently at the top and bottom, so each line follows its neighbors.
    const mid = raw.map(l => l.x).sort((a, b) => a - b)[raw.length >> 1] || 0;
    const lean = y => { const n = [...raw].filter(l => l.w > 3 * l.h).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y)).slice(0, 7), w = n.reduce((t, l) => t + l.w, 0); return w ? n.reduce((t, l) => t + l.a * l.w, 0) / w : 0; };
    const L = raw.map(l => { const y = l.y - Math.tan(lean(l.y)) * (l.x - mid); return { l: l.x - l.w / 2, r: l.x + l.w / 2, y, h: l.h, text: l.text.replace(/[.·…_-]{3,}/g, ' ').replace(/(^|\s)[S§](?=\d{2,4}\b)/g, '$1$$').trim() }; }).filter(l => l.text);
    const P = /(?:\$|mxn)?\s*(\d{2,4})(?:[.,]\d{2})?\s*(?:\$|mxn|m\.?n\.?|pesos|c\/u)?/i, only = new RegExp(`^${P.source}(?:\\s*[/|-]\\s*${P.source})*$`, 'i'), tail = new RegExp(`(?:\\s|\\$)${P.source}(?:\\s*[/|-]\\s*${P.source})*$`, 'i');
    const nums = t => (t.replace(/[.,]\d{2}(?!\d)/g, '').match(/\d{2,4}/g) || []).join(' / '), prices = [], names = [];
    for (const l of L) {
      if (only.test(l.text)) { prices.push(l); continue; }
      const m = l.text.match(tail); if (m && /[a-z]{3}/i.test(l.text.slice(0, m.index)) && !/^\s*\d+\s*(ml|gr?|kg|oz|pz)/i.test(m[0])) { l.price = nums(m[0]); l.text = l.text.slice(0, m.index).replace(/[\s.$-]+$/, ''); }
      if (/[a-záéíóúñ]{3}/i.test(l.text)) names.push(l);
    }
    const pairs = [];
    for (const p of prices) { const row = names.filter(l => l.l < p.l && Math.abs(l.y - p.y) < .8 * Math.max(l.h, p.h)); for (const l of row) if (!row.some(o => o.l > l.r)) pairs.push([Math.abs(l.y - p.y), l, p]); }
    const add = (n, p) => { n.price = n.price ? `${n.price} / ${nums(p.text)}` : nums(p.text); p.used = 1; };
    for (const [, l, p] of pairs.sort((a, b) => a[0] - b[0])) if (!p.used && !l.price) add(l, p);
    for (const p of prices) if (!p.used) { const n = pairs.find(x => x[2] === p)?.[1] || names.filter(l => !l.price && p.y > l.y && p.y - l.y < 3.2 * l.h && p.l < l.r && p.r > l.l).sort((a, b) => b.y - a.y)[0]; if (n) add(n, p); }
    // A "$" misread as a digit makes one price ten times the rest: "5110" for "$110".
    const typical = names.flatMap(l => l.price ? l.price.split(' / ') : []).sort((a, b) => a - b), middle = +typical[typical.length >> 1] || 0;
    for (const l of names) if (l.price) l.price = l.price.split(' / ').map(p => p.length === 4 && /^[58]/.test(p) && middle < 500 ? p.slice(1) : p).join(' / ');
    const priced = names.filter(l => l.price).length > 2;
    // Reading order: columns left to right, each from top to bottom.
    // Priced lines set the columns, so a centered title or a long description can't start one of its own.
    const width = Math.max(...names.map(x => x.r)) - Math.min(...names.map(x => x.l)), cols = [];
    for (const l of (priced ? names.filter(x => x.price) : [...names]).sort((a, b) => a.l - b.l)) { const k = cols.at(-1); if (k && (l.l - k.l < width * .16 || (l.l + l.r) / 2 < k.edge)) { k.push(l); k.edge = Math.max(k.edge, Math.min(l.r, k.l + width * .4)); } else cols.push(Object.assign([l], { l: l.l, edge: Math.min(l.r, l.l + width * .4) })); }
    if (priced) for (const l of names) if (!l.price) (cols.filter(k => k.l < l.l + width * .06).at(-1) || cols[0]).push(l);
    // In a taco place, "orden de bistec" next to "orden de tacos al pastor" is an order of tacos too.
    const tacos = names.some(l => /^\W*orden de tacos/.test(fold(l.text)));
    const items = []; let head = null, last = null;
    for (const col of cols) {
      last = null;
      for (const l of col.sort((a, b) => a.y - b.y)) {
        const near = last && l.y - last.end < 1.9 * Math.max(l.h, last.h * .7), h = l.price ? null : heading(l.text);
        const lower = /^[a-záéíóúñ(]/.test(l.text), smaller = last && l.h < last.h * .86;
        if (near && !l.price && (lower || smaller || (last.note && l.h < last.h * .95) || (priced && last.price && !h && match(l.text)?.extra !== 0))) { last.note = (last.note ? last.note + ' ' : '') + l.text; last.end = l.y; continue; }
        if (h && !(near && last.price && l.h <= last.h * 1.05)) { const m = match(l.text); if (!m || words(l.text).length < 2 || m.d.es.split(' ').length < 2) { head = h; last = null; continue; } }
        // "Bistec" under a Tlayudas heading is a tlayuda, unless the line names a dish of its own.
        const front = head?.front || (tacos && /^\W*orden de /.test(fold(l.text)) ? 'tacos' : ''), own = l.text.replace(/\s*\(?\b\d+\s*(tacos|piezas|pzas?)\.?\)?/gi, '');
        let m = match(own); if (front && (!m || m.d.gen || m.s < 1.5) && !(m && fold(m.d.es).startsWith(fold(front).slice(0, 4)))) { const f = match(`${front} ${own.replace(/^\W*orden de /i, '')}`); if (f && (!m || m.d.gen || (f.s > m.s + .6 && !f.d.gen))) m = f; }
        const ex = explain(m ? own.replace(/[^\s,;()]+/g, w => m.used.has(one(fold(w))) ? '' : w).replace(/^[\s,]+|^\s*(de|del|la|el)\s+/gi, '') : own); if (!m && !l.price && !(ex.known && ex.foods.length && ex.missed <= ex.known)) continue;
        last = { es: tidy(l.text), price: l.price || '', head: head?.en || '', m, ex, h: l.h, end: l.y, note: '' }; items.push(last);
      }
    }
    return items.map(({ es, price, head, m, ex, note }) => {
      const n = note ? explain(note) : null, also = m ? null : within(es), base = m?.d || null, printed = [...new Set([...(m && !m.extra ? [] : ex.foods), ...(n?.foods || [])])];
      return { es, price, section: head, dish: base?.es || '', near: also?.es || '', en: m && (!m.extra || !ex.foods.length) ? '' : ex.known ? ex.en : '', note: note ? tidy(note) : '', printed };
    });
  };
}
const tidy = t => { const s = t.replace(/^\W+/, '').replace(/\s*\(\s*\d+[^)]*\)/g, '').replace(/^[\s*•·\-–.]+|[\s*•·\-–.,:]+$/g, '').replace(/,(?=\S)/g, ', '); const low = s === s.toUpperCase() ? s.toLowerCase() : s; return low ? low[0].toUpperCase() + low.slice(1) : low; };
