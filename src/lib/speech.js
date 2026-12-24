// Voices, recording and the on-device speech recogniser. Nothing is sent anywhere.
import { createVoskClient } from '../vosk.js';
let off; const packs = {}; let audio, mineUrl;
export const setup = o => { off = o; };

// ---------- playing ----------
async function clip(es, voice) {
  let bad = null;
  for (const name of ['voice-' + voice, 'extra-' + voice]) {
    const p = packs[name] ||= (async () => ({ blob: await off.blob(name), at: await (await fetch(name + '.json')).json() }))();
    try { const v = await p, a = v.at[es]; if (a) return v.blob.slice(a[0], a[0] + a[1], 'audio/mpeg'); } catch (e) { delete packs[name]; bad = e; }
  }
  if (bad) throw bad; return null;
}
function sound(blob, rate) {
  return new Promise((ok, no) => {
    audio?.pause(); audio?.done?.(); const u = URL.createObjectURL(blob), a = audio = new Audio(u);
    a.preservesPitch = true; a.playbackRate = rate; const end = () => { URL.revokeObjectURL(u); ok(); };
    a.done = end; a.onended = end; a.onerror = () => { end(); no(new Error('audio')); }; a.play().catch(e => { end(); e.name === 'AbortError' ? 0 : no(e); });
  });
}
export async function play(es, { voice, slow, rate }) {
  let b; try { b = await clip(es, voice); } catch (e) { b = await clip(es, voice === 'a' ? 'b' : 'a'); }
  if (b) return sound(b, rate || (slow ? 0.62 : 1));
  if (!('speechSynthesis' in window)) throw new Error('novoice');
  let vs = speechSynthesis.getVoices(); if (!vs.length) { await new Promise(r => { speechSynthesis.onvoiceschanged = r; setTimeout(r, 1200); }); vs = speechSynthesis.getVoices(); }
  const sp = vs.filter(v => /^es/i.test(v.lang)), v = sp.find(v => v.localService && /MX|US/.test(v.lang)) || sp.find(v => v.localService) || sp[0]; if (!v) throw new Error('novoice');
  return new Promise((ok, no) => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(es); u.voice = v; u.lang = v.lang; u.rate = slow ? 0.55 : 0.9; u.onend = ok; u.onerror = () => no(new Error('novoice')); speechSynthesis.speak(u); });
}
export const playMine = async () => { if (mineUrl) { audio?.pause(); audio = new Audio(mineUrl); await audio.play().catch(() => {}); } };

// ---------- recogniser ----------
let client;
export function warm() {
  return client ||= (async () => {
    if (!off.has('model')) throw new Error('nomodel');
    const c = await createVoskClient({ modelUrl: new URL(off.url('model'), location.href).href, workerUrl: new URL('vosk.worker.js', location.href).href, wasmUrl: new URL('vosk.wasm', location.href).href, logLevel: -1 });
    return c;
  })().catch(e => { client = null; throw e || new Error('model'); });
}
const clean = t => t.toLowerCase().replace(/[^a-záéíóúüñ ]/g, ' ').replace(/\s+/g, ' ').trim();
function recogniser(c, grammar) {
  const r = new c.KaldiRecognizer(16000, grammar && JSON.stringify(grammar)), text = [];
  let last; const fin = new Promise(ok => { last = ok; }); let ending = false;
  r.on('result', m => { if (m.result?.text) text.push(m.result.text); if (ending) last(text.join(' ')); });
  return { feed: x => r.acceptWaveformFloat(x, 16000), end: () => { ending = true; r.retrieveFinalResult(); return Promise.race([fin, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))]).finally(() => r.remove()); } };
}
function to16k(x, sr) {
  if (sr === 16000) return x; const k = sr / 16000, n = Math.floor(x.length / k), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.min(x.length, Math.max(a + 1, Math.floor((i + 1) * k))); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / (b - a); }
  return y;
}
function wav(x) {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true)); return new Blob([b], { type: 'audio/wav' });
}
let live = null;
export const stop = () => live?.finish(false), cancel = () => { live?.finish(true); audio?.pause(); };

export async function listen(target, decoys, on) {
  cancel(); let stream, ctx, cancelled = false, finish;
  const over = new Promise(r => { finish = r; }); const me = live = { finish: c => { cancelled ||= c; finish(); } };
  const chunks = []; let first = -1, lastLoud = 0;
  try {
    const cp = warm(); cp.catch(() => {});
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { throw new Error(['NotAllowedError', 'SecurityError'].includes(e.name) ? 'denied' : 'mic: ' + e.name); }
    await cp; if (cancelled) throw new Error('cancel');
    ctx = new AudioContext(); await ctx.resume(); await ctx.audioWorklet.addModule('mic-worklet.js');
    const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
    let floor = 0.004, spoke = 0, quiet = 0, t = 0, warmup = 0; const dt = 2048 / ctx.sampleRate;
    node.port.onmessage = e => {
      const x = e.data; let s = 0; for (const v of x) s += v * v; const rms = Math.sqrt(s / x.length);
      chunks.push(to16k(x, ctx.sampleRate)); t += dt; on.level(rms);
      if (warmup < 4) { warmup++; floor = Math.min(0.02, Math.max(floor, rms)); return; }
      if (rms > Math.max(0.012, floor * 2.4)) { if (first < 0) first = chunks.length - 1; lastLoud = chunks.length; spoke += dt; quiet = 0; } else { quiet += dt; if (!spoke) floor = floor * .9 + rms * .1; }
      if ((spoke > 0.15 && quiet > 0.95) || (!spoke && t > 7) || t > 14) finish();
      me.spoke = spoke;
    };
    src.connect(node); on.ready(); await over;
    node.port.onmessage = null; stream.getTracks().forEach(k => k.stop()); if (cancelled) throw new Error('cancel');
    const keep = first < 0 ? chunks : chunks.slice(Math.max(0, first - 8), lastLoud + 8); // drop the silence around the words
    const x = new Float32Array(keep.reduce((n, c) => n + c.length, 0)); let o = 0; for (const c of keep) { x.set(c, o); o += c.length; }
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    if (!(me.spoke > 0.1) || peak < 0.01) throw new Error('silence');
    on.thinking(); const g = Math.min(12, 0.8 / peak); for (let i = 0; i < x.length; i++) x[i] *= g;
    if (mineUrl) URL.revokeObjectURL(mineUrl); mineUrl = URL.createObjectURL(wav(x));
    const c = await cp;
    const free = recogniser(c), lim = recogniser(c, [...target.map(clean), ...decoys.map(clean), '[unk]']);
    const pad = new Float32Array(4800);
    for (const r of [free, lim]) { r.feed(pad.slice()); for (let i = 0; i < x.length; i += 8000) r.feed(x.slice(i, i + 8000)); r.feed(pad.slice()); }
    const [f, l] = await Promise.all([free.end(), lim.end()]); return { free: f, limited: l };
  } finally { stream?.getTracks().forEach(k => k.stop()); ctx?.close().catch(() => {}); if (live === me) live = null; }
}
