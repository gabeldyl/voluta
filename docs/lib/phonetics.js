// Spanish (Mexican) spelling -> easy English-reader respelling, e.g. "¿Cuánto cuesta?" -> "KWAHN-toh KWEHS-tah".
// To change the phonetic style, edit STYLES. To fix one word, add it to EXCEPTIONS.

// Words that don't follow Spanish spelling rules. Syllables split by "-", stressed one in capitals.
const EXCEPTIONS = {
  méxico: 'MEH-hee-koh', oaxaca: 'wah-HAH-kah', wifi: 'WEE-fee', hola: 'OH-lah',
  surf: 'SOORF', surfear: 'soor-feh-AHR', surfeado: 'soor-feh-AH-doh', shorts: 'CHORTS', pizza: 'PEET-sah', internet: 'een-tehr-NEHT',
  flash: 'FLAHSH', tours: 'TOORS', taxi: 'TAHK-see', taxis: 'TAHK-sees', taxímetro: 'tahk-SEE-meh-troh',
  sándwich: 'SAHND-weech', y: 'ee', excelente: 'ehk-seh-LEHN-teh', exposición: 'ehks-poh-see-SYOHN',
  exacto: 'ehk-SAHK-toh', hamburguesa: 'ahm-boor-GHEH-sah', huitlacoche: 'weet-lah-KOH-cheh',
  tlayuda: 'tlah-YOO-dah', tlacoyo: 'tlah-KOH-yoh', bar: 'BAHR', kilo: 'KEE-loh', seis: 'SAYSS',
  champú: 'chahm-POO', vodka: 'VOHD-kah', yogur: 'yoh-GOOR', norte: 'NOHR-teh', huaraches: 'wah-RAH-chehs',
};
// Small unstressed words are written in lower case.
const WEAK = new Set('el la los las un de del a al en y o u e que me te se nos le les lo su sus mi mis tu con por para sin si es muy'.split(' '));

const V = 'aeiouáéíóúü', STRONG = 'aeoáéíóú';
const isV = c => c && V.includes(c);
const PAIRS = ['bl','br','cl','cr','dr','fl','fr','gl','gr','pl','pr','tr','tl','ch','ll','rr','qu'];

export function syllabify(w) {
  // 1. split into consonant / vowel units
  const u = [];
  for (let i = 0; i < w.length;) {
    const two = w.slice(i, i + 2);
    if (two === 'qu' || (two === 'gu' && 'eéií'.includes(w[i + 2] || '-'))) { u.push({ c: two }); i += 2; continue; }
    if (['ch','ll','rr'].includes(two)) { u.push({ c: two }); i += 2; continue; }
    const c = w[i];
    if (isV(c) || (c === 'y' && !isV(w[i + 1]) && i > 0)) {
      let n = c; i++;
      while (i < w.length) {
        const p = n[n.length - 1], q = w[i];
        const qv = isV(q) || (q === 'y' && !isV(w[i + 1]));
        if (!qv) break;
        if (STRONG.includes(p) && STRONG.includes(q)) break; // hiatus
        if (p === q) break;
        n += q; i++;
      }
      u.push({ v: n });
    } else { u.push({ c }); i++; }
  }
  // 2. attach consonants to vowels
  const out = []; let cur = '';
  const vi = u.map((x, i) => x.v ? i : -1).filter(i => i >= 0);
  if (!vi.length) return [w];
  let start = 0;
  vi.forEach((v, k) => {
    const next = vi[k + 1];
    if (next === undefined) { out.push(u.slice(start).map(x => x.v || x.c)); return; }
    const cons = u.slice(v + 1, next).map(x => x.c);
    let onset = cons.length ? 1 : 0;
    if (cons.length >= 2 && PAIRS.includes(cons.slice(-2).join(''))) onset = 2;
    const end = next - onset;
    out.push(u.slice(start, end).map(x => x.v || x.c)); start = end;
  });
  return out.map(s => s.join(''));
}

export function stressIndex(syl, w) {
  const a = syl.findIndex(s => /[áéíóú]/.test(s));
  if (a >= 0) return a;
  if (syl.length === 1) return 0;
  return /[aeiouns]$/.test(w) ? syl.length - 2 : syl.length - 1;
}

const plain = c => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' }[c] || c);

// One syllable -> respelling
function say(s, first, prevEndsN) {
  const m = s.match(/^([^aeiouáéíóúü]*(?:(?<=q)u|(?<=g)u(?=[eéií]))?)(.*)$/);
  let on = m[1], rest = m[2];
  if (!rest) { on = ''; rest = s; }
  const k = rest.search(/[^aeiouáéíóúüy]/);
  let nuc = k < 0 ? rest : rest.slice(0, k), coda = k < 0 ? '' : rest.slice(k);
  nuc = [...nuc].map(plain).join('');
  const soft = 'ei'.includes(nuc[0]);
  // onset
  const O = { qu: 'k', gu: 'gh', c: soft ? 's' : 'k', g: soft ? 'h' : 'g', j: 'h', h: '', ll: 'y', y: 'y', v: 'b', z: 's', ñ: 'ny', rr: 'rr', x: first ? 's' : 'ks',
              cl: 'kl', cr: 'kr', vr: 'br' };
  let o = on in O ? O[on] : on;
  if (on === 'r' && first) o = 'rr';
  // nucleus
  const base = { a: 'ah', e: 'eh', i: 'ee', o: 'oh', u: 'oo' };
  let glide = '', n = nuc, off = '';
  if (n.length > 1 && 'iy'.includes(n[0])) { glide = 'y'; n = n.slice(1); }
  else if (n.length > 1 && 'uü'.includes(n[0])) { glide = 'w'; n = n.slice(1); }
  if (glide === 'y' && (o.endsWith('y') || o === 'ny')) glide = '';
  if (glide === 'w' && !o) o = '';                       // hue- -> weh
  let v;
  const two = n.slice(0, 2);
  if (two === 'ai' || two === 'ay') v = 'eye'; else if (two === 'ei' || two === 'ey') v = 'ay';
  else if (two === 'oi' || two === 'oy') v = 'oy'; else if (two === 'au') v = 'ow'; else if (two === 'eu') v = 'eh-oo';
  else if (two === 'ui' || two === 'uy') v = 'wee';
  else v = base[n[0] === 'ü' ? 'u' : n[0] === 'y' ? 'i' : n[0]] || n;
  if (v === 'eye' && (o || glide)) v = 'y' === o ? 'eye' : 'ī';
  // coda
  const C = { c: 'k', z: 's', x: 'ks', j: 'h', ll: 'y', d: 'd', v: 'b', h: '', ñ: 'ny' };
  let e = coda in C ? C[coda] : [...coda].map(x => C[x] ?? x).join('');
  let r = o + glide + v + e;
  // clearer English spellings
  r = r.replace(/ī/, 'y').replace(/^ny(?=[aeo])/, 'ny');
  return r;
}

export const STYLES = {
  caps: { label: 'KWAHN-toh', join: '-', strong: s => s.toUpperCase() },
  soft: { label: 'kwahn-toh', join: '-', strong: s => s },
};

export function phoneticWord(raw, style = 'caps') {
  const st = STYLES[style] || STYLES.caps;
  const w = raw.toLowerCase();
  let parts, k;
  if (EXCEPTIONS[w]) {
    const p = EXCEPTIONS[w].split('-'); k = p.findIndex(x => x === x.toUpperCase());
    parts = p.map(x => x.toLowerCase());
  } else {
    const syl = syllabify(w); k = stressIndex(syl, w);
    parts = syl.map((s, i) => say(s, i === 0 || /[nls]$/.test(syl[i - 1])));
    if (WEAK.has(w)) k = -1;
  }
  return parts.map((p, i) => i === k ? st.strong(p) : p).join(st.join);
}

export function phonetic(text, style) {
  return text.replace(/[¿¡]/g, '').replace(/[a-záéíóúüñ]+/gi, w => phoneticWord(w, style)).replace(/\s+/g, ' ').trim();
}

// Comparable sound key, used by the speaking check: words that sound alike in Mexico get the same key.
export function soundKey(text) {
  return text.toLowerCase().replace(/[^a-záéíóúüñ ]/g, '').split(/\s+/).filter(Boolean).map(w => w
    .replace(/[áéíóú]/g, plain).replace(/méxico|mexico/, 'mejico').replace(/^hue/, 'we').replace(/h(?!$)/g, (m, i, s) => s[i - 1] === 'c' ? 'h' : '')
    .replace(/ch/g, 'C').replace(/qu(?=[ei])/g, 'k').replace(/gu(?=[ei])/g, 'G').replace(/g(?=[ei])/g, 'j').replace(/G/g, 'g')
    .replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/ll/g, 'y').replace(/v/g, 'b').replace(/rr/g, 'r').replace(/ü/g, 'u').replace(/x/g, 'ks').replace(/ñ/g, 'N'));
}
