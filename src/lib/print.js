// Prints a flashcard picture as a linocut: a colored ground with cuts flowing outward, a color plate, then an ink plate with gouge marks.
// The shapes come from card-art.json: { name: [[path, color or 0 for ink, area], …], accent, ground }.
const C = { pink: '#ea1a82', marigold: '#ffb31a', chile: '#e2371f', jade: '#0aa57c', blue: '#2a4bd7', lilac: '#a98bf0', aqua: '#25bccb', orange: '#ff7a2b', ink: '#1c1024', paper: '#fffaf0' };
const SHADE = { pink: '#c30a66', marigold: '#ff9a1a', chile: '#b7220f', jade: '#057a5a', blue: '#1532a6', lilac: '#8a67de', aqua: '#0b97a7', orange: '#e0560a' };
export const ground = g => C[g];
const r1 = n => Math.round(n * 10) / 10;
export function print({ p = [], accent = 'pink', ground: g = 'marigold' }, name = '') {
  let seed = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // a tapered cut, like one push of the carving tool
  const cut = (x, y, len, w, a) => { const c = Math.cos(a), s = Math.sin(a), h = len / 2, q = (u, v) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`; return `M${q(-h, 0)}Q${q(-h * .1, w / 2)} ${q(h, 0)}Q${q(h * .2, -w / 2)} ${q(-h, 0)}Z`; };
  let rays = '';
  for (let r = 74, k = 0; r < 165; r += 11, k++) for (let i = 0, n = Math.round(r / 3.4); i < n; i++) {
    const a = (i + k % 2 / 2 + (rnd() - .5) * .3) / n * Math.PI * 2, x = 100 + Math.cos(a) * r, y = 100 + Math.sin(a) * r;
    if (x > -8 && x < 208 && y > -8 && y < 208) rays += cut(x, y, 8 + rnd() * 7, 1.5 + rnd() * 1.3, a);
  }
  // gouge marks across the block, leaning one way, kept inside a plate by its clip
  const hatch = (gap, len, w, a, keep) => { let d = ''; for (let y = 20, k = 0; y < 182; y += gap, k++) for (let x = 14 + k % 2 * len * .7; x < 190; x += len * 1.45) if (rnd() < keep) d += cut(x + rnd() * 4, y + rnd() * 2, len * (.7 + rnd() * .5), w, a + (rnd() - .5) * .25); return d; };
  if (name[0] === '#') {
    const t = name.slice(1), size = [150, 150, 128, 88, 66, 58][Math.min(5, t.length)], text = `x="100" y="${100 + size * .35}" text-anchor="middle" font-family="Gabarito" font-weight="800" font-size="${size}"`;
    return `<svg viewBox="-10 -10 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><clipPath id="n${t.replace(/\W/g, '')}"><text ${text}>${t}</text></clipPath></defs><path fill="${C[g]}" d="M-60-60h320v320h-320z"/><path fill="${SHADE[g]}" d="${rays}"/><text ${text} fill="${C.ink}" stroke="${C[g]}" stroke-width="14" paint-order="stroke" stroke-linejoin="round">${t}</text><path clip-path="url(#n${t.replace(/\W/g, '')})" fill="${C[accent]}" d="${hatch(8, 11, 2.5, -.6, .8)}"/></svg>`;
  }
  const id = 'p' + name.replace(/\W/g, '') + Math.floor(rnd() * 1e6), all = p.map(x => x[0]).join(''), holes = p.filter(x => x[1]), T = 'transform="translate(16 16) scale(5.25)"', lean = -.7 + rnd() * .35;
  const big = holes.filter(x => x[2] > .012 && x[1] !== 'ink');
  return `<svg viewBox="-10 -10 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><clipPath id="${id}a"><path ${T} d="${all}" clip-rule="evenodd"/></clipPath><clipPath id="${id}b"><path ${T} d="${big.map(x => x[0]).join('')}"/></clipPath></defs>
<path fill="${C[g]}" d="M-60-60h320v320h-320z"/><path fill="${SHADE[g]}" d="${rays}"/>
<g ${T}><path d="${all}" fill="${C[g]}" stroke="${C[g]}" stroke-width="2.3" stroke-linejoin="round"/>${holes.map(x => `<path d="${x[0]}" fill="${C[x[1]]}"/>`).join('')}</g>
${big.length ? `<path clip-path="url(#${id}b)" fill="${C.ink}" d="${hatch(12, 13, 2, lean, .5)}"/>` : ''}
<path ${T} d="${all}" fill="${C.ink}" fill-rule="evenodd" stroke="${C.ink}" stroke-width=".16"/>
<path clip-path="url(#${id}a)" fill="${C[accent]}" d="${hatch(8, 11, 2.5, lean, .8)}"/></svg>`;
}
