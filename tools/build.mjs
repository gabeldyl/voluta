// Builds the finished app into docs/. usage: node tools/build.mjs [folder with rendered voices] [vosk model .tar.gz] [npm folder]
// Without arguments the voice and model files already in docs/ are kept, so text and design edits need nothing else.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { load, allSpanish } from './content.mjs'; import { render, grounds } from './art.mjs'; import { cardArt } from './cards.mjs';
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : args.splice(i, 2)[1]; }, ocr = opt('ocr'), shots = opt('photos');
const [wavs, model, npm] = args, out = 'docs', hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
fs.mkdirSync(out + '/art', { recursive: true }); fs.mkdirSync(out + '/lib', { recursive: true });
const w = (f, d) => fs.writeFileSync(path.join(out, f), d);
const all = load(), { cats, words, talks, dishes, gloss } = all; cats.forEach(c => { c.color = grounds[c.id]; });
w('data.json', JSON.stringify({ cats, words, talks, dishes, gloss }));
w('card-art.json', JSON.stringify(cardArt()));
for (const k in grounds) w(`art/${k}.svg`, render(k));
for (const f of fs.readdirSync('src/static')) fs.copyFileSync('src/static/' + f, `${out}/${f}`);
for (const f of ['app.js', 'icons.js', 'vosk.js', 'ort.js', 'ocr-chars.json']) if (fs.existsSync('src/' + f)) fs.copyFileSync('src/' + f, `${out}/${f}`);
for (const f of fs.readdirSync('src/lib')) fs.copyFileSync('src/lib/' + f, `${out}/lib/${f}`);
const files = fs.existsSync(out + '/files.json') ? JSON.parse(fs.readFileSync(out + '/files.json')) : {};
const big = (key, name, ext, type, buf) => { const url = `${name}-${hash(buf)}.${ext}`; if (files[key] && files[key].url !== url) fs.rmSync(`${out}/${files[key].url}`, { force: true }); w(url, buf); files[key] = { url, size: buf.length, type }; };
// Recordings go in an "extra" pack beside the first one, so phones only download what is new.
if (wavs) for (const [k, dir] of [['b', 'claude-high'], ['a', 'ald-medium']]) {
  const old = JSON.parse(fs.readFileSync(`${out}/voice-${k}.json`)), at = {}, parts = []; let o = 0;
  for (const t of allSpanish(all)) { if (t in old) continue; const b = fs.readFileSync(`${wavs}/${dir}/${crypto.createHash('sha1').update(t).digest('hex').slice(0, 12)}.mp3`); at[t] = [o, b.length]; parts.push(b); o += b.length; }
  big('extra-' + k, 'extra-' + k, 'bin', 'application/octet-stream', Buffer.concat(parts)); w(`extra-${k}.json`, JSON.stringify(at));
}
if (model) big('model', 'model', 'tar.gz', 'application/gzip', fs.readFileSync(model));
if (npm) for (const f of ['vosk.wasm', 'vosk.worker.js']) fs.copyFileSync(`${npm}/@lichess-org/vosk-browser/dist/${f}`, `${out}/${f}`);
// The menu reader: node tools/build.mjs --ocr <folder with ocr-wasm.wasm, ocr-det.onnx, ocr-rec.onnx>. Photos: --photos <folder with photos.json and the .jpg files it names>.
if (ocr) for (const [k, ext, type] of [['ocr-wasm', 'wasm', 'application/wasm'], ['ocr-det', 'onnx', 'application/octet-stream'], ['ocr-rec', 'onnx', 'application/octet-stream']]) big(k, k, ext, type, fs.readFileSync(`${ocr}/${k}.${ext}`));
if (shots) {
  const from = JSON.parse(fs.readFileSync(shots + '/photos.json')), at = {}, parts = []; let o = 0;
  for (const [d, { file, ...about }] of Object.entries(from)) { const b = fs.readFileSync(`${shots}/${file}`); at[d] = { at: o, size: b.length, ...about }; parts.push(b); o += b.length; }
  big('photos', 'photos', 'bin', 'application/octet-stream', Buffer.concat(parts)); w('photos.json', JSON.stringify(at));
} else if (!fs.existsSync(out + '/photos.json')) w('photos.json', '{}');
w('files.json', JSON.stringify(files)); w('.nojekyll', '');
const known = Object.assign({}, ...['voice-b', 'extra-b'].map(f => fs.existsSync(`${out}/${f}.json`) ? JSON.parse(fs.readFileSync(`${out}/${f}.json`)) : {}));
const missing = allSpanish(all).filter(t => !(t in known)); if (missing.length) console.warn('No recording yet for:', missing);
const bigs = new Set(Object.values(files).map(f => f.url)), list = [], h = crypto.createHash('sha256');
const walk = d => fs.readdirSync(d).sort().forEach(f => { const p = path.join(d, f), r = path.relative(out, p); if (fs.statSync(p).isDirectory()) return walk(p); if (bigs.has(f) || f === 'sw.js' || f === '.nojekyll') return; list.push(r); h.update(r).update(fs.readFileSync(p)); }); walk(out);
w('sw.js', fs.readFileSync('src/sw.template.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(['./', ...list])));
console.log(list.length, 'app files;', Object.values(files).map(f => f.url + ' ' + (f.size / 1e6).toFixed(1) + 'MB').join(', '));
