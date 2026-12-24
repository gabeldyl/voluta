// Speaking check: compares what the recogniser heard with the phrase.
// heardLimited = result when it could only choose between this phrase and decoys; heardFree = anything goes.
import { soundKey } from './phonetics.js';
const SMALL = new Set('el la los las un una de del a al en y o e me te se nos le les lo su mi por para'.split(' ').concat(['fabor']));
export const PASS = { forgiving: 0.5, strict: 0.72 };

function sim(a, b) {
  if (!a || !b) return 0;
  const m = new Array(b.length + 1).fill(0);
  for (const c of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const t = m[j]; m[j] = c === b[j - 1] ? p + 1 : Math.max(m[j], m[j - 1]); p = t; } }
  return 2 * m[b.length] / (a.length + b.length);
}
export function score(target, heardLimited, heardFree, level = 'forgiving') {
  const T = soundKey(target), L = soundKey(heardLimited.replace(/\[unk\]/g, '')), F = soundKey(heardFree);
  const pool = [...L];
  const words = T.map((w, k) => {
    const i = pool.indexOf(w);
    if (i >= 0) { pool.splice(i, 1); return 1; }
    let best = 0;
    F.forEach((f, j) => { best = Math.max(best, sim(w, f), j + 1 < F.length ? sim(w, f + F[j + 1]) : 0); });
    return best >= 0.6 ? best : best * 0.4;
  });
  const wt = T.map(w => SMALL.has(w) ? 0.8 : w.length + 1);
  const cover = words.reduce((s, x, i) => s + x * wt[i], 0) / wt.reduce((a, b) => a + b, 0);
  const total = Math.max(cover, sim(T.join(''), F.join('')) * 0.95);
  return { heard: !!(L.length || F.length), total, pass: total >= PASS[level], words: words.map(w => w >= 0.6) };
}
