// Reads the text in a photo on the phone itself. Several workers share the lines so a page takes a second or two.
import * as offline from './offline.js';
let pool = null, idle = 0;
export const ready = () => ['ocr-wasm', 'ocr-det', 'ocr-rec'].every(offline.has);
function worker() {
  const w = new Worker(new URL('./ocr.worker.js', import.meta.url), { type: 'module' }), wait = new Map(); let n = 0;
  const fail = e => { for (const [, no] of wait.values()) no(e); wait.clear(); };
  w.onerror = e => fail(new Error(e.message || 'worker'));
  w.onmessage = ({ data: m }) => { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.err ? no(new Error(m.err)) : ok(m.r); };
  return { ask: m => new Promise((ok, no) => { wait.set(++n, [ok, no]); w.postMessage({ ...m, id: n }); }), end: () => { w.terminate(); fail(new Error('stopped')); } };
}
export function warm() {
  clearTimeout(idle); idle = setTimeout(rest, 120e3);
  return pool ||= (async () => {
    if (!ready()) throw new Error('nomodel');
    const [wasm, det, rec, chars] = await Promise.all([...['ocr-wasm', 'ocr-det', 'ocr-rec'].map(async k => (await offline.blob(k)).arrayBuffer()), fetch('ocr-chars.json').then(r => r.json())]);
    const ws = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)) }, worker);
    await Promise.all(ws.map((w, i) => w.ask({ wasm, rec, chars, det: i ? null : det }))); return ws;
  })().catch(e => { pool = null; throw e; });
}
// Frees the memory when no menu has been read for a while.
function rest() { const p = pool; pool = null; p?.then(ws => ws.forEach(w => w.end())); }
let turn = Promise.resolve();
export const lines = photo => turn = turn.catch(() => {}).then(async () => {
  const ws = await warm(); await Promise.all(ws.map(w => w.ask({ photo })));
  const todo = await ws[0].ask({ find: 1280 }), out = [];
  await Promise.all(ws.map(async w => { while (todo.length) { const l = await w.ask({ read: todo.shift() }); if (l.text && l.sure > .6) out.push(l); } }));
  return out;
});
