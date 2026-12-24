"""Render every Spanish line with an offline Piper voice. usage: voices.py list.json model_dir out_dir"""
import sys, json, os, hashlib, glob, numpy as np, soundfile as sf
from piper import PiperVoice, SynthesisConfig
items = json.load(open(sys.argv[1])); d = sys.argv[2]; out = sys.argv[3]; os.makedirs(out, exist_ok=True)
part, of = (int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else "0/1").split("/"))
m = glob.glob(d + "/*.onnx")[0]
voice = PiperVoice.load(m)
cfg = SynthesisConfig(length_scale=1.08, noise_scale=0.45, noise_w_scale=0.5)
for t in items[part::of]:
    f = f"{out}/{hashlib.sha1(t.encode()).hexdigest()[:12]}.wav"
    if os.path.exists(f): continue
    say = t.replace("...", "").strip()
    if say[-1] not in ".?!": say += "."
    x = np.concatenate([c.audio_float_array for c in voice.synthesize(say, cfg)])
    # trim silence, level, soft edges
    e = np.abs(x) > 0.012 * max(1e-6, np.abs(x).max()) * 2
    i = np.flatnonzero(e)
    x = x[max(0, i[0] - 1300): i[-1] + 2600]
    x = x / max(1e-6, np.abs(x).max()) * 0.89
    n = 200; x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    sf.write(f, x, voice.config.sample_rate)
