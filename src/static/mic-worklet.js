class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0; }
  process([input]) {
    const c = input[0];
    if (c) for (let i = 0; i < c.length; i++) { this.b[this.n++] = c[i]; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } }
    return true;
  }
}
registerProcessor('mic', Mic);
