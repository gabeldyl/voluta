// Draws the block-print artwork (linocut style, after Oaxaca's print workshops) as SVG files.
// Change PALETTE to recolour the whole app.
import fs from 'node:fs';
export const PALETTE = { pink: '#ea1a82', marigold: '#ffb31a', chile: '#e2371f', jade: '#0aa57c', blue: '#2a4bd7', lilac: '#a98bf0', aqua: '#25bccb', orange: '#ff7a2b', ink: '#1c1024', paper: '#fffaf0' };
const P = PALETTE;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r1 = n => Math.round(n * 10) / 10;
// a gouge mark: a tapered cut, like one push of the carving tool
const cut = (x, y, len, w, a, bend = 0) => {
  const c = Math.cos(a), s = Math.sin(a), h = len / 2, p = (u, v) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`;
  return `M${p(-h, 0)}Q${p(-h * .1, w / 2 + bend)} ${p(h, 0)}Q${p(h * .2, -w / 2 + bend)} ${p(-h, 0)}Z`;
};
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const circ = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const mir = g => `${g}<g transform="matrix(-1 0 0 1 200 0)">${g}</g>`;
const rot = (g, a, x = 100, y = 100) => `<g transform="rotate(${r1(a)} ${x} ${y})">${g}</g>`;
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2)).join('');
// background: cuts flowing away from the subject
const rays = (cx, cy, from, color, o = .9) => {
  let d = '';
  for (let r = from, k = 0; r < 165; r += 11, k++) {
    const n = Math.round(r / 3.4);
    for (let i = 0; i < n; i++) {
      const a = (i + (k % 2) / 2 + (rnd() - .5) * .3) / n * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (x > -8 && x < 208 && y > -8 && y < 208) d += cut(x, y, 8 + rnd() * 7, 1.5 + rnd() * 1.3, a);
    }
  }
  return path(d, color, `opacity="${o}"`);
};
const flow = (y0, y1, color, amp = 5) => {
  let d = '';
  for (let y = y0, k = 0; y < y1; y += 8, k++) for (let x = -10 + (k % 2) * 9; x < 210; x += 18) {
    const yy = y + Math.sin((x + k * 14) / 24) * amp; d += cut(x + rnd() * 3, yy, 13 + rnd() * 4, 2.2, Math.cos((x + k * 14) / 24) * amp / 24);
  }
  return path(d, color);
};
const halo = (d, bg, w = 9) => path(d, bg, `stroke="${bg}" stroke-width="${w}" stroke-linejoin="round"`);
const solid = (d, bg, fill = P.ink, w) => halo(d, bg, w) + path(d, fill);
// rows of cuts inside a box, clipped by whatever is drawn around them
const spiral = (x, y, r, turns, dir = 1, start = 0) => {
  let d = ''; const n = Math.round(turns * 14);
  for (let i = 0; i <= n; i++) { const t = i / n, a = start + dir * t * turns * Math.PI * 2, q = r * (1 - t * .88); d += (i ? 'L' : 'M') + r1(x + Math.cos(a) * q) + ' ' + r1(y + Math.sin(a) * q); }
  return d;
};
const flower = (x, y, r, a, b, n = 8) => ring(n, (i, t) => path(cut(x + Math.cos(t) * r * .6, y + Math.sin(t) * r * .6, r * .95, r * .62, t), a)) + circ(x, y, r * .24, b);

const art = {
  essentials: [P.marigold, bg => {
    let g = rays(100, 100, 92, P.orange);
    g += ring(12, (i, a) => rot(solid('M88 46 C92 34 90 22 100 10 C110 22 108 34 112 46Z', bg, P.ink, 6) + path(cut(100, 34, 20, 3.4, Math.PI / 2), P.marigold), i * 30));
    g += ring(12, i => rot(path('M93 50 L100 28 L107 50Z', P.chile), i * 30 + 15));
    g += circ(100, 100, 55, bg) + circ(100, 100, 51, P.ink) + circ(100, 100, 45, P.paper) + circ(100, 100, 42.5, P.marigold);
    g += mir(path('M68 92 Q79 82 91 92 Q79 101 68 92Z', P.ink) + circ(80, 91.6, 4, P.paper) + circ(80, 91.6, 2, P.ink) + line('M66 82 Q78 73 91 81', P.ink, 3) + line(spiral(74, 111, 7.5, 1.6), P.chile, 2.4));
    g += path('M96 84 L92 107 Q100 113 108 107 L104 84 Q100 80 96 84Z', P.ink) + path(cut(100, 96, 16, 3, Math.PI / 2), P.marigold);
    g += path('M84 121 Q92 115 100 119 Q108 115 116 121 Q100 134 84 121Z', P.chile) + line('M86 121 Q100 124 114 121', P.ink, 1.8);
    return g + path(ring(5, () => '') + [-20, -10, 0, 10, 20].map(d => cut(100 + d, 67 + Math.abs(d) * .16, 9, 2.6, Math.PI / 2 + d / 60)).join(''), P.ink);
  }],
  smalltalk: [P.pink, bg => {
    let g = rays(100, 118, 40, '#c30a66');
    const body = 'M8 176 C20 160 28 146 34 128 C38 108 52 92 68 92 C80 92 87 100 88 109 L97 114 L87 118 C86 138 72 152 54 156 C40 160 26 166 8 176Z';
    let b = solid(body, bg, P.ink);
    b += path('M38 142 C44 122 56 114 70 118 C72 134 60 148 38 150Z', P.aqua);
    b += path([0, 1, 2, 3].map(i => cut(56 + i * 1.5, 124 + i * 6.4, 26 - i * 4, 3, -.45)).join(''), P.ink);
    b += path([0, 1, 2, 3, 4].map(i => cut(20 + i * 4.6, 164 - i * 4.4, 13, 2.2, -.7)).join(''), P.pink);
    b += path([[60, 101], [67, 106], [54, 107], [62, 111]].map(([x, y]) => cut(x, y, 7, 2.4, .5)).join(''), P.marigold) + circ(75, 104, 5, P.paper) + circ(76, 104, 2.4, P.ink) + path('M88 109 L97 114 L87 118Z', P.marigold);
    b += line('M52 156 L50 172 M60 154 L61 172', P.ink, 3.4);
    b += line('M92 98 C94 84 88 72 74 64', P.ink, 9) + line(spiral(62, 48, 21, 1.75, -1, .9), P.ink, 9) + line('M92 98 C94 84 88 72 74 64', P.paper, 4.2) + line(spiral(62, 48, 21, 1.75, -1, .9), P.paper, 4.2);
    g += mir(b);
    g += path('M0 172 Q100 160 200 172 L200 200 L0 200Z', P.ink) + path(Array.from({ length: 22 }, (_, i) => cut(6 + i * 9, 184 + (i % 2) * 6, 12, 2.6, -.2 + (i % 3) * .2)).join(''), P.pink);
    return g + flower(100, 176, 13, P.marigold, P.chile) + flower(74, 183, 9, P.paper, P.marigold) + flower(126, 183, 9, P.paper, P.marigold);
  }],
  restaurant: [P.chile, bg => {
    let g = rays(100, 100, 88, '#b7220f');
    g += circ(100, 100, 86, bg) + circ(100, 100, 82, P.ink) + circ(100, 100, 77, P.paper) + ring(40, (i, a) => path(cut(100 + Math.cos(a) * 68, 100 + Math.sin(a) * 68, 11, 4, a), i % 2 ? P.blue : P.ink)) + circ(100, 100, 58, P.paper, `stroke="${P.blue}" stroke-width="2.4"`);
    const fish = 'M38 100 C52 74 88 66 120 84 C130 90 137 95 141 97 L163 76 C160 92 160 108 163 124 L141 103 C134 110 126 118 112 123 C84 132 52 124 38 100Z';
    let f = halo(fish, P.paper, 6) + path(fish, P.ink) + path('M84 74 C92 60 108 60 118 68 L112 81Z M88 125 C94 136 104 137 112 132 L106 124Z', P.ink);
    f += path('M62 84 Q72 100 62 117 L66 119 Q78 100 66 82Z', P.marigold) + circ(52, 96, 5, P.paper) + circ(52, 96, 2.3, P.ink) + line('M40 103 Q46 106 51 104', P.paper, 2);
    let s = ''; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const x = 78 + c * 9.6 + (r % 2) * 4.8, y = 82 + r * 9.2; if (Math.abs(y - 100) < 24 - (x - 78) * .3) s += `M${r1(x)} ${r1(y - 4)} q6 4 0 8`; }
    f += line(s, P.paper, 2) + path([-8, -4, 0, 4, 8].map(d => cut(152, 100 + d * 1.7, 14, 2, d / 14)).join(''), P.paper);
    g += rot(f, -18);
    const lime = (x, y, q) => circ(x, y, q, P.ink) + circ(x, y, q - 2.4, P.jade) + circ(x, y, q - 4.6, P.paper) + ring(7, (i, a) => path(cut(x + Math.cos(a) * q * .36, y + Math.sin(a) * q * .36, q * .52, 4.4, a), P.jade));
    return g + lime(134, 136, 15) + lime(62, 66, 11);
  }],
  street: [P.jade, bg => {
    let g = rays(100, 92, 48, '#057a5a');
    const cob = 'M100 14 C124 26 132 62 130 98 C129 130 118 158 100 170 C82 158 71 130 70 98 C68 62 76 26 100 14Z';
    g += solid(cob, bg);
    let k = '';
    for (let y = 30; y < 158; y += 10.5) { const h = 27 * Math.sqrt(Math.max(0, 1 - ((y - 90) / 80) ** 2)), n = h > 21 ? 5 : h > 13 ? 3 : 2; for (let i = 0; i < n; i++) { const w = h * 2 / n, x = 100 - h + i * w; k += `<rect x="${r1(x + .9)}" y="${y - 4.4}" width="${r1(w - 1.8)}" height="8.8" rx="3.6" fill="${rnd() > .86 ? P.chile : rnd() > .82 ? P.paper : P.marigold}"/>`; } }
    g += k;
    const husk = 'M100 188 C62 186 34 160 26 112 C24 98 18 88 10 80 C34 82 50 94 60 112 C70 134 84 158 100 172Z';
    g += mir(solid(husk, bg) + line('M22 90 C42 104 48 140 92 178', P.jade, 2.6) + path([[34, 112, 1.1], [40, 130, 1], [50, 146, .9], [62, 160, .7], [44, 106, 1.1], [54, 124, 1.1], [64, 142, 1], [76, 158, .8]].map(([x, y, a]) => cut(x, y, 15, 3, a)).join(''), P.paper));
    g += path('M92 176 Q100 196 98 206 L106 206 Q108 194 108 176Z', P.ink);
    return g + mir(line('M96 16 C90 6 80 4 72 8 M98 14 C96 4 92 0 88 -4', P.chile, 3));
  }],
  drinks: [P.lilac, bg => {
    let g = rays(100, 78, 56, '#8a67de') + circ(100, 72, 47, P.ink) + circ(100, 72, 43, P.marigold) + path(ring(16, (i, a) => cut(100 + Math.cos(a) * 34, 72 + Math.sin(a) * 34, 11, 3, a)).replace(/undefined/g, ''), P.orange);
    const leaf = (a, L, w) => {
      const d = `M${100 - w * .5} 170 C${100 - w * 1.25} ${170 - L * .35} ${100 - w * .75} ${170 - L * .72} 100 ${170 - L} C${100 + w * .75} ${170 - L * .72} ${100 + w * 1.25} ${170 - L * .35} ${100 + w * .5} 170Z`;
      let t = solid(d, bg, P.ink, 5) + path(cut(100, 170 - L * .46, L * .74, w * .62, -Math.PI / 2), P.jade) + path(cut(97, 170 - L * .44, L * .5, 2, -Math.PI / 2), P.paper);
      for (let i = 2; i < 7; i++) { const y = 170 - L * i / 8.4, q = w * (1.02 - i * .075); t += path(`M${r1(100 - q)} ${r1(y + 3)} l-5 -4 l6 -2Z M${r1(100 + q)} ${r1(y + 3)} l5 -4 l-6 -2Z`, P.ink); }
      return rot(t, a, 100, 172);
    };
    for (const [a, L, w] of [[-88, 84, 9], [88, 84, 9], [-66, 98, 11], [66, 98, 11], [-44, 112, 12], [44, 112, 12], [-23, 124, 13], [23, 124, 13], [0, 132, 14]]) g += leaf(a, L, w);
    return g + path('M0 172 Q100 162 200 172 L200 200 L0 200Z', P.ink) + path(Array.from({ length: 24 }, (_, i) => cut(4 + i * 8.5, 183 + (i % 3) * 5, 12, 2.4, (i % 2 ? .15 : -.15))).join(''), P.lilac);
  }],
  taxi: [P.aqua, bg => {
    let g = rays(100, 104, 74, '#0b97a7');
    g += path('M0 170 L200 170 L200 200 L0 200Z', P.ink) + path([20, 60, 100, 140, 180].map(x => cut(x, 185, 24, 5, 0)).join(''), P.marigold);
    const car = 'M100 38 C66 38 54 52 48 82 C30 86 20 100 20 124 L20 156 C20 162 24 164 30 164 L170 164 C176 164 180 162 180 156 L180 124 C180 100 170 86 152 82 C146 52 134 38 100 38Z';
    g += path('M28 150 h26 v26 h-26z M146 150 h26 v26 h-26z', P.ink) + solid(car, bg);
    g += path('M100 44 C72 44 62 56 57 80 L143 80 C138 56 128 44 100 44Z', P.paper) + path('M100 49 C78 49 69 58 65 76 L135 76 C131 58 122 49 100 49Z', P.blue) + path(cut(84, 63, 20, 4, -.9) + cut(94, 64, 17, 3, -.9), P.paper) + line('M100 48 L100 78', P.ink, 2.4);
    g += path('M54 88 C70 84 130 84 146 88 C138 104 128 132 124 150 L76 150 C72 132 62 104 54 88Z', P.paper) + line('M100 88 L100 146', P.ink, 2.4) + mir(line('M66 94 C72 112 78 130 82 146', P.ink, 2) + path([0, 1, 2, 3].map(i => cut(81 + i * 1.8, 100 + i * 11, 11, 2.4, 1.3)).join(''), P.aqua));
    g += mir(circ(41, 116, 15, P.paper) + circ(41, 116, 11.5, P.marigold) + ring(8, (i, a) => path(cut(41 + Math.cos(a) * 6, 116 + Math.sin(a) * 6, 8, 2.4, a), P.ink)) + path('M29 138 h18 v6 h-18z', P.chile) + path(cut(30, 100, 13, 2.6, -.9) + cut(38, 95, 10, 2.2, -.6), P.aqua));
    g += path('M14 150 Q100 158 186 150 L186 159 Q100 167 14 159Z', P.paper, `stroke="${P.ink}" stroke-width="3"`) + circ(100, 98, 6, P.ink) + circ(100, 98, 3, P.marigold);
    g += path('M78 24 L122 24 L126 40 L74 40Z', P.ink) + path('M82 28 L118 28 L120 36.500 L80 36.500Z', P.marigold) + path([88, 96, 104, 112].map(x => cut(x, 32.4, 6, 2.6, Math.PI / 2)).join(''), P.ink);
    return g;
  }],
  directions: [P.orange, bg => {
    let g = rays(100, 96, 84, '#e0560a');
    g += path('M8 200 L8 96 A92 88 0 0 1 192 96 L192 200Z', P.ink) + ring(22, (i) => { const a = Math.PI + (i + .5) / 22 * Math.PI; return i > 21 ? '' : path(cut(100 + Math.cos(a) * 82, 96 + Math.sin(a) * 78, 12, 5, a), i % 2 ? P.marigold : P.pink); });
    g += path('M70 200 L88 150 L112 150 L130 200Z', '#3a2647');
    const t = 'M54 168 L50 76 C50 50 70 40 100 40 C130 40 150 50 150 76 L146 168 C146 174 142 176 136 176 L64 176 C58 176 54 174 54 168Z';
    g += path(t, P.paper, `stroke="${P.ink}" stroke-width="4"`) + path('M57 112 L143 112 L141 166 Q141 171 135 171 L65 171 Q59 171 59 166Z', P.chile);
    g += path('M60 80 C60 62 74 56 97 55 L97 104 L61 104Z M140 80 C140 62 126 56 103 55 L103 104 L139 104Z', P.ink) + path(cut(74, 78, 24, 4.4, -.9) + cut(83, 84, 24, 3, -.9) + cut(118, 78, 24, 4.4, -.9) + cut(127, 84, 24, 3, -.9), P.aqua);
    g += mir(circ(74, 136, 11, P.ink) + circ(74, 136, 7.6, P.marigold) + circ(74, 136, 3, P.paper)) + path([0, 1, 2, 3].map(i => cut(100, 126 + i * 7, 20, 3.4, 0)).join(''), P.ink) + path('M80 44.500 h40 v7 h-40z', P.marigold) + mir(path(cut(70, 160, 16, 3.4, 0) + cut(92, 160, 12, 3.4, 0), P.paper));
    return g + mir(line('M82 176 L66 204 M94 176 L90 204', P.marigold, 3.6) + path(cut(25, 130, 24, 4, 1.57) + cut(33, 160, 24, 4, 1.57) + cut(24, 178, 20, 3.4, 1.57) + cut(37, 116, 18, 3, 1.57), P.orange));
  }],
  shopping: [P.blue, bg => {
    let g = rays(100, 106, 72, '#1532a6');
    const jar = 'M76 26 L124 26 C128 26 129 32 125 35 C119 40 118 48 122 55 C150 66 166 88 166 114 C166 146 142 172 122 180 L78 180 C58 172 34 146 34 114 C34 88 50 66 78 55 C82 48 81 40 75 35 C71 32 72 26 76 26Z';
    g += mir(line('M78 40 C50 36 40 56 52 74', bg, 18) + line('M78 40 C50 36 40 56 52 74', P.ink, 10) + line('M74 41 C54 40 47 54 54 68', P.pink, 2.6)) + solid(jar, bg);
    g += `<clipPath id="j"><path d="${jar}"/></clipPath><g clip-path="url(#j)">` + path('M30 66 h140 v5 h-140z M30 92 h140 v4 h-140z M30 136 h140 v4 h-140z', P.marigold) + path('M30 97 h140 v38 h-140z', P.pink);
    let tri = '', dots = ''; for (let x = 34; x < 170; x += 12) { tri += `M${x} 91 l6 -17 l6 17Z`; dots += cut(x + 6, 148, 11, 4.4, 1.57); }
    g += path(tri, P.paper) + path(dots, P.aqua) + path(Array.from({ length: 12 }, (_, i) => cut(42 + i * 11, 162, 10, 3, .5)).join(''), P.paper) + '</g>';
    g += flower(100, 116, 19, P.paper, P.marigold) + flower(63, 116, 13, P.marigold, P.ink) + flower(137, 116, 13, P.marigold, P.ink) + line('M82 32 L118 32', P.marigold, 2.6) + path(cut(94, 48, 16, 3, 1.5) + cut(106, 48, 16, 3, 1.6) + cut(100, 48, 16, 3, 1.57), P.pink);
    return g + mir(path('M10 184 L78 180 L78 188 L10 192Z', P.ink)) + path('M60 180 h80 v8 h-80z', P.ink);
  }],
  money: [P.jade, bg => {
    let g = rays(100, 100, 90, '#057a5a');
    g += circ(100, 100, 87, bg) + circ(100, 100, 83, P.ink) + circ(100, 100, 78, P.marigold) + ring(24, i => rot(path('M94 31 L100 20.500 L106 31Z', P.ink), i * 15)) + circ(100, 100, 66, P.ink) + ring(16, (i, a) => i % 2 ? circ(r1(100 + Math.cos(a) * 56), r1(100 + Math.sin(a) * 56), 5, P.pink) : rot(line(spiral(100, 44, 6, 1.4), P.paper, 2.6), i * 22.5)) + circ(100, 100, 46, P.paper) + circ(100, 100, 42, P.chile) + ring(28, (i, a) => path(cut(100 + Math.cos(a) * 37, 100 + Math.sin(a) * 37, 8, 2.6, a), P.marigold));
    const S = 'M117 86 C114 74 86 73 84 87 C82 101 118 98 117 113 C116 128 86 128 83 114';
    return g + line(S + ' M100 66 L100 134', P.ink, 14) + line(S + ' M100 66 L100 134', P.paper, 7.5);
  }],
  hotel: [P.lilac, bg => {
    let g = rays(100, 70, 62, '#8a67de');
    const heart = 'M100 112 C76 96 50 80 50 54 C50 34 66 22 82 22 C91 22 97 27 100 34 C103 27 109 22 118 22 C134 22 150 34 150 54 C150 80 124 96 100 112Z';
    const stem = 'M91 98 L109 98 L109 188 C109 193 91 193 91 188Z', bit = 'M107 146 h32 v11 h-9 v7 h9 v14 h-32z';
    g += halo(heart, bg, 12) + halo(stem, bg, 12) + halo(bit, bg, 12) + path(stem + bit + heart, P.ink);
    const inner = 'M100 92 C82 80 66 69 66 53 C66 42 74 36 83 36 C92 36 97 43 100 50 C103 43 108 36 117 36 C126 36 134 42 134 53 C134 69 118 80 100 92Z';
    g += path(inner, P.pink) + flower(100, 63, 17, P.marigold, P.paper) + mir(path(cut(58, 44, 13, 3, 1.9) + cut(56, 60, 13, 3, 1.4) + cut(64, 76, 13, 3, .9) + cut(76, 89, 13, 3, .7) + cut(66, 30, 11, 3, -.6), P.marigold));
    g += path('M88 112 h24 v5 h-24z M88 122 h24 v5 h-24z', P.marigold) + path([136, 146, 156, 166, 176].map(y => cut(97, y, 9, 2.6, 1.57)).join('') + cut(121, 152, 18, 3, 0) + cut(121, 171, 18, 3, 0), P.paper);
    const star = (x, y, q) => ring(4, (i, a) => path(cut(x + Math.cos(a) * q * .5, y + Math.sin(a) * q * .5, q, q * .36, a), P.paper));
    return g + star(38, 128, 13) + star(62, 164, 9) + star(164, 118, 10) + star(166, 32, 8) + star(28, 74, 7);
  }],
  airport: [P.marigold, bg => {
    let g = rays(100, 128, 66, P.orange) + circ(100, 132, 62, bg) + circ(100, 132, 58, P.chile) + path(Array.from({ length: 20 }, (_, i) => { const a = Math.PI + i / 19 * Math.PI; return cut(100 + Math.cos(a) * 48, 132 + Math.sin(a) * 48, 13, 3.4, a); }).join(''), P.marigold);
    const cloud = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${f ? -s : s} ${s})">` + path('M-46 16 C-58 16 -58 0 -45 -1 C-45 -16 -24 -20 -17 -9 C-10 -24 16 -22 17 -5 C30 -14 46 -3 39 8 C50 8 50 16 42 16Z', P.paper, `stroke="${P.ink}" stroke-width="4"`) + line(spiral(-30, 2, 8, 1.4) + spiral(2, -2, 10, 1.5) + spiral(28, 5, 6, 1.3), P.blue, 2.6) + '</g>';
    g += cloud(44, 168, 1.05) + cloud(158, 172, 1.05, 1) + cloud(100, 188, 1.2);
    const pl = 'M100 14 C108 20 111 34 111 52 L111 70 L176 108 L176 122 L111 103 L109 136 L130 152 L130 162 L100 154 L70 162 L70 152 L91 136 L89 103 L24 122 L24 108 L89 70 L89 52 C89 34 92 20 100 14Z';
    let p = halo(pl, bg, 7) + path(pl, P.ink) + path('M94 36 Q100 28 106 36 L105 42 L95 42Z', P.aqua) + path([54, 64, 74, 84, 94].map(y => cut(100, y, 8, 3, 0)).join('') + cut(100, 124, 34, 4, 1.57), P.paper);
    p += mir(path(cut(66, 95, 34, 4.4, -.52) + cut(50, 107, 34, 3.4, -.46), P.pink) + path(cut(82, 151, 14, 3, -.5), P.pink) + path('M58 84 h9 v18 h-9z', P.ink));
    return g + rot(p, 24, 100, 84);
  }],
  beach: [P.aqua, bg => {
    let g = flow(-4, 206, '#0b97a7', 7);
    const flip = 'M70 74 C48 56 30 48 12 56 C14 78 34 96 62 98Z', back = 'M72 134 C56 138 44 152 42 168 C58 168 76 160 84 146Z';
    const shell = 'M100 50 C132 50 148 80 146 108 C144 134 122 154 100 162 C78 154 56 134 54 108 C52 80 68 50 100 50Z', head = 'M100 12 C113 12 118 24 116 36 C114 46 108 52 100 54 C92 52 86 46 84 36 C82 24 87 12 100 12Z';
    let t = mir(halo(flip, bg, 12) + halo(back, bg, 12)) + halo(shell, bg, 12) + halo(head, bg, 12) + mir(path(flip + back, P.ink)) + path(head, P.ink) + path(shell, P.ink);
    t += mir(path([[26, 62, .4], [38, 68, .5], [50, 78, .6], [30, 72, .7], [44, 84, .5]].map(([x, y, a]) => cut(x, y, 11, 4, a)).join('') + cut(58, 154, 14, 3.4, -.8) + cut(68, 146, 13, 3.4, -.7), P.marigold) + circ(91, 30, 3.4, P.paper) + path(cut(94, 42, 9, 2.4, 1.2), P.marigold));
    const hex = (x, y, q, f) => path('M' + Array.from({ length: 6 }, (_, i) => `${r1(x + Math.cos(i * Math.PI / 3 + Math.PI / 6) * q)} ${r1(y + Math.sin(i * Math.PI / 3 + Math.PI / 6) * q)}`).join('L') + 'Z', f);
    t += [74, 100.5, 127].map((y, i) => hex(100, y, 14, [P.pink, P.marigold, P.pink][i]) + flower(100, y, 9, P.paper, P.ink, 6)).join('');
    t += mir(hex(75, 87, 13, P.jade) + hex(75, 114, 13, P.jade) + path(cut(75, 87, 14, 3.4, 1) + cut(80, 87, 10, 2.6, 1) + cut(75, 114, 14, 3.4, -1) + cut(80, 114, 10, 2.6, -1), P.ink) + path(cut(62, 76, 9, 3, -1.1) + cut(59, 101, 11, 3, 1.57) + cut(64, 129, 10, 3, .9) + cut(80, 60, 9, 3, -.6) + cut(84, 148, 10, 3, .5), P.aqua));
    return g + rot(t, 16);
  }],
  surf: [P.pink, bg => {
    let g = rays(100, 60, 60, '#c30a66');
    const b = 'M100 6 C124 34 130 84 126 128 C124 156 116 184 100 196 C84 184 76 156 74 128 C70 84 76 34 100 6Z';
    let s = halo(b, bg, 10) + path(b, P.ink) + path('M100 16 C119 42 124 86 120 128 C118 154 111 176 100 187 C89 176 82 154 80 128 C76 86 81 42 100 16Z', P.marigold);
    s += path('M78.500 72 L121.500 72 L122 84 L78 84Z M78 90 L122 90 L122 96 L78 96Z', P.chile) + flower(100, 50, 15, P.paper, P.chile) + line('M100 18 L100 32 M100 100 L100 184', P.ink, 2.4) + mir(path([110, 124, 138].map(y => cut(90, y, 11, 3.4, .7)).join(''), P.orange));
    g += rot(s, 14, 100, 110);
    const w = (y, c, dx) => { let o = ''; for (let x = -40 + dx; x < 230; x += 50) o += path(`M${x} 210 L${x} ${y + 24} C${x + 2} ${y + 2} ${x + 16} ${y - 12} ${x + 34} ${y - 8} C${x + 46} ${y - 4} ${x + 50} ${y + 8} ${x + 50} ${y + 24} L${x + 50} 210Z`, P.ink) + line(spiral(x + 32, y + 9, 10.5, 1.5, 1, -2.2), c, 4) + line(`M${x + 5} ${y + 34} C${x + 6} ${y + 12} ${x + 14} ${y - 1} ${x + 26} ${y - 2}`, P.paper, 3) + path(cut(x + 20, y + 26, 13, 3, 1.3) + cut(x + 34, y + 29, 14, 3, 1.5), c); return o; };
    return g + w(126, P.aqua, 0) + w(158, P.blue, 25);
  }],
  museum: [P.orange, bg => {
    let g = rays(100, 74, 44, '#e0560a') + circ(100, 52, 34, P.ink) + circ(100, 52, 30, P.marigold) + path(ring(14, (i, a) => cut(100 + Math.cos(a) * 21, 52 + Math.sin(a) * 21, 11, 3, a)), P.chile);
    const st = [[78, 40], [62, 62], [44, 86], [26, 110], [8, 134]];
    const d = st.map(([x, y]) => `M${x + 5} ${y + 24} L${x + 12} ${y + 22 - 18 + 14} h0`).join('');
    let pyr = ''; st.forEach(([x, y], i) => { const yy = 62 + i * 23; pyr += `M${x + 6} ${yy} L${194 - x} ${yy} L${200 - x} ${yy + 23} L${x} ${yy + 23}Z`; });
    g += halo(pyr, bg, 8) + path(pyr, P.ink);
    st.forEach(([x], i) => { const yy = 62 + i * 23; let c = '', q = ''; for (let k = x + 13; k < 80; k += 11) { c += cut(k, yy + 13, 12, 4, 1.57); q += cut(200 - k, yy + 13, 12, 3, 1.57); } g += path(`M${x + 6} ${yy} h${188 - 2 * x} v3.600 h-${188 - 2 * x}z`, P.paper) + path(c, P.pink) + path(q, P.marigold); });
    g += path('M86 62 L114 62 L124 177 L76 177Z', P.ink) + path('M89 62 L111 62 L119 177 L81 177Z', P.paper) + path(Array.from({ length: 14 }, (_, i) => `M${r1(88.500 - i * .55)} ${66 + i * 8} h${r1(23 + i * 1.1)} v3.400 h-${r1(23 + i * 1.1)}z`).join(''), P.ink);
    g += path('M84 42 h32 v20 h-32z', P.ink) + path('M93 48 h14 v14 h-14z', P.chile) + path('M80 38 h40 v6 h-40z', P.ink) + path(cut(100, 41, 32, 2.6, 0), P.paper);
    return g + path('M0 177 L200 177 L200 200 L0 200Z', P.ink) + path(Array.from({ length: 22 }, (_, i) => cut(6 + i * 9, 186 + (i % 2) * 6, 13, 2.8, 0)).join(''), P.jade);
  }],
  health: [P.chile, bg => {
    let g = rays(100, 108, 70, '#b7220f');
    const h = 'M100 184 C64 158 30 132 30 98 C30 74 48 60 66 60 C82 60 94 69 100 80 C106 69 118 60 134 60 C152 60 170 74 170 98 C170 132 136 158 100 184Z';
    const fl = 'M100 78 C80 66 76 48 86 34 C88 42 92 44 94 42 C92 28 98 14 108 6 C107 20 114 24 117 34 C120 32 121 28 121 24 C130 42 122 66 100 78Z';
    g += solid(fl, bg) + path('M100 72 C88 62 86 52 91 45 C97 50 101 42 103 28 C110 40 116 46 114 54 C112 62 107 68 100 72Z', P.marigold) + path(cut(101, 56, 22, 6, 1.57), P.chile) + solid(h, bg);
    g += path('M100 172 C68 148 40 126 40 98 C40 80 53 70 66 70 C82 70 93 82 100 95 C107 82 118 70 134 70 C147 70 160 80 160 98 C160 126 132 148 100 172Z', P.pink);
    g += mir(path([[50, 92, 1.7], [54, 108, 1.2], [63, 122, .9], [75, 135, .8], [88, 148, .8], [58, 80, -.8], [74, 80, .5]].map(([x, y, a]) => cut(x, y, 14, 4, a)).join(''), P.ink) + path(cut(62, 95, 15, 4, 1.5) + cut(68, 110, 14, 4, 1), P.paper));
    g += path('M90 96 h20 v16 h16 v20 h-16 v16 h-20 v-16 h-16 v-20 h16z', P.ink) + path('M94 100 h12 v16 h16 v12 h-16 v16 h-12 v-16 h-16 v-12 h16z', P.paper);
    return g + mir(flower(26, 172, 12, P.marigold, P.ink) + path(cut(44, 176, 18, 7, -.3) + cut(28, 154, 14, 6, 1.3), P.jade));
  }],
  emergency: [P.marigold, bg => {
    let g = rays(100, 96, 96, P.orange);
    const bell = 'M100 26 C132 28 142 56 144 92 C145 116 152 132 166 146 L166 156 L34 156 L34 146 C48 132 55 116 56 92 C58 56 68 28 100 26Z';
    let b = circ(100, 22, 14, bg) + `<circle cx="100" cy="22" r="9" fill="none" stroke="${P.ink}" stroke-width="7"/>` + circ(100, 164, 19, bg) + circ(100, 164, 15, P.ink) + circ(100, 166, 8, P.pink) + solid(bell, bg);
    b += `<clipPath id="b"><path d="${bell}"/></clipPath><g clip-path="url(#b)">` + path('M30 62 h140 v5 h-140z M30 104 h140 v5 h-140z M30 138 h140 v5 h-140z', P.marigold) + path('M30 110 h140 v27 h-140z', P.chile);
    let z = ''; for (let x = 34; x < 170; x += 14) z += `M${x} 137 l7 -20 l7 20Z`; b += path(z, P.paper) + path([70, 78, 86].map((x, i) => cut(x + 2, 48 - i * 4, 18, 3.4, -1.2)).join(''), P.paper) + '</g>' + flower(100, 86, 17, P.paper, P.chile) + mir(flower(72, 86, 9, P.pink, P.paper));
    b += path(Array.from({ length: 11 }, (_, i) => cut(44 + i * 11.2, 150, 9, 2.8, 1.2)).join(''), P.marigold);
    g += rot(b, 9, 100, 22);
    return g + mir(line('M26 84 C20 98 18 112 20 126 M12 76 C4 96 2 114 5 134', P.chile, 5));
  }],
  menu: [P.blue, bg => {
    let g = rays(100, 100, 60, '#1532a6');
    const pod = 'M100 48 C116 50 128 60 128 78 C130 112 112 150 62 184 C58 187 54 182 57 178 C78 148 78 116 74 84 C72 62 84 48 100 48Z', cap = 'M72 70 C74 50 86 40 100 40 C116 40 128 52 130 70 C122 62 116 62 112 70 C106 60 98 60 92 70 C86 62 78 62 72 70Z';
    const stem = 'M100 44 C98 30 104 18 118 12', chile = (c, l) => line(stem, bg, 17) + solid(pod, bg, P.ink, 10) + `<g transform="translate(100 104) scale(.86 .9) translate(-100 -104)">${path(pod, c)}</g>` + path(cut(116, 92, 44, 6, 1.45) + cut(104, 128, 34, 5, 2) + cut(84, 158, 20, 4, 2.3), P.paper) + path([[92, 90], [90, 106], [88, 122], [84, 138]].map(([x, y]) => cut(x, y, 11, 3.4, .5)).join(''), l) + solid(cap, bg, P.ink, 4) + path(cut(86, 56, 16, 4, -1) + cut(100, 52, 13, 4, 1.57) + cut(115, 57, 16, 4, 1), P.jade) + line(stem, P.ink, 9) + line(stem, P.jade, 3.4);
    g += `<g transform="translate(212 8) scale(-.98 .98)">${rot(chile(P.marigold, P.ink), 14)}</g>` + `<g transform="translate(-26 4)">${rot(chile(P.chile, P.ink), 8)}</g>`;
    return g + flower(158, 168, 17, P.paper, P.marigold) + flower(38, 40, 12, P.pink, P.marigold);
  }],
  voluta: [P.pink, bg => {
    let g = rays(100, 100, 40, '#c30a66');
    let sp = ''; for (let i = 0; i <= 90; i++) { const t = i / 90, a = 2.75 + t * 1.62 * Math.PI * 2, q = 50 * (1 - t * .84); sp += `L${r1(114 + Math.cos(a) * q)} ${r1(80 + Math.sin(a) * q)}`; }
    const d = 'M44 172 C44 140 50 118 66 100' + sp;
    g += line(d, bg, 34) + line(d, P.ink, 23) + line(d, P.paper, 12);
    return g + flower(150, 160, 20, P.marigold, P.chile) + path(cut(128, 170, 24, 9, .3) + cut(170, 134, 20, 8, 1.2), P.jade);
  }],
};
export function render(id) {
  const [bg, f] = art[id]; seed = 7 + [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M0 0h200v200H0z" fill="${bg}"/>${f(bg)}</svg>`;
}
export const grounds = Object.fromEntries(Object.entries(art).map(([k, v]) => [k, v[0]]));
if (process.argv[1].endsWith('art.mjs')) {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  for (const k in art) fs.writeFileSync(`${out}/${k}.svg`, render(k));
}
