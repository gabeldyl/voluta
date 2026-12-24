// Finds and reads lines of text in a photo with PP-OCRv6, on the phone. One of these runs per processor core in use.
import * as ort from '../ort.js';
let det, rec, chars;
const run = async (s, data, dims) => (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', data, dims) }))[s.outputNames[0]];
// Pixels to the blue, green, red planes from -1 to 1 that the models were trained on.
function planes(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h), n = w * h, out = new Float32Array(n * 3);
  for (let i = 0, p = 0; i < n; i++, p += 4) { out[i] = data[p + 2] / 127.5 - 1; out[i + n] = data[p + 1] / 127.5 - 1; out[i + 2 * n] = data[p] / 127.5 - 1; }
  return out;
}
const canvas = (w, h) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });

async function find(img, side) {
  const k = Math.min(1, side / Math.max(img.width, img.height)), w = Math.max(32, Math.round(img.width * k / 32) * 32), h = Math.max(32, Math.round(img.height * k / 32) * 32);
  const c = canvas(w, h); c.drawImage(img, 0, 0, w, h);
  const map = (await run(det, planes(c, w, h), [1, 3, h, w])).data, seen = new Uint8Array(w * h), out = [], stack = [];
  for (let s = 0; s < map.length; s++) {
    if (seen[s] || map[s] < .3) continue;
    const edge = new Map(); let sum = 0, n = 0; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i - x) / w; sum += map[i]; n++;
      const e = edge.get(y); if (!e) edge.set(y, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
      if (x && !seen[i - 1] && map[i - 1] >= .3) { seen[i - 1] = 1; stack.push(i - 1); } if (x < w - 1 && !seen[i + 1] && map[i + 1] >= .3) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y && !seen[i - w] && map[i - w] >= .3) { seen[i - w] = 1; stack.push(i - w); } if (y < h - 1 && !seen[i + w] && map[i + w] >= .3) { seen[i + w] = 1; stack.push(i + w); }
    }
    if (n < 24 || sum / n < .5) continue;
    const b = tilt([...edge].flatMap(([y, [a, z]]) => [[a, y], [z, y], [a, y + 1], [z, y + 1]])), grow = b.w * b.h * 1.6 / (2 * (b.w + b.h));
    b.w += 2 * grow; b.h += 2 * grow; if (b.h < 6) continue;
    out.push({ x: b.x * img.width / w, y: b.y * img.height / h, w: b.w * img.width / w, h: b.h * img.height / h, a: b.a });
  }
  return out;
}
// The smallest tilted box around the points. Text lines on a menu lean at most about 40 degrees.
function tilt(p) {
  let best = null;
  const test = a => {
    const c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of p) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const w = x1 - x0, h = y1 - y0, m = (x0 + x1) / 2, n = (y0 + y1) / 2; if (!best || w * h < best.w * best.h) best = { x: m * c - n * s, y: m * s + n * c, w, h, a };
  };
  for (let d = -40; d <= 40; d += 4) test(d * Math.PI / 180);
  const m = best.a; for (let d = -3; d <= 3; d++) test(m + d * Math.PI / 180);
  return best;
}
async function read(img, b) {
  const w = Math.min(1600, Math.max(48, Math.round(48 * b.w / b.h))), c = canvas(w, 48);
  c.imageSmoothingQuality = 'high'; c.setTransform(w / b.w, 0, 0, 48 / b.h, w / 2, 24); c.rotate(-b.a); c.translate(-b.x, -b.y); c.drawImage(img, 0, 0);
  const { data, dims: [, t, n] } = await run(rec, planes(c, w, 48), [1, 3, 48, w]); let s = '', last = 0, sum = 0, k = 0;
  for (let i = 0; i < t; i++) {
    let m = 0, v = -1; for (let j = 0, o = i * n; j < n; j++) if (data[o + j] > v) { v = data[o + j]; m = j; }
    if (m && m !== last) { s += chars[m - 1] ?? ' '; sum += v; k++; } last = m;
  }
  return { ...b, text: s.trim(), sure: k ? sum / k : 0 };
}
let img;
onmessage = async ({ data: m }) => {
  try {
    let r;
    if (m.wasm) {
      ort.env.wasm.wasmBinary = m.wasm; ort.env.wasm.numThreads = 1; chars = m.chars; const o = { executionProviders: ['wasm'] };
      if (m.det) det = await ort.InferenceSession.create(m.det, o); rec = await ort.InferenceSession.create(m.rec, o);
    } else if (m.photo) { img?.close(); img = await createImageBitmap(m.photo); } else if (m.find) r = await find(img, m.find); else if (m.read) r = await read(img, m.read);
    postMessage({ id: m.id, r });
  } catch (e) { postMessage({ id: m.id, err: String(e?.stack || e) }); }
};
