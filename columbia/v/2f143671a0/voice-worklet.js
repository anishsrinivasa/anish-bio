// The two ends of a voice that run on the sound card's own thread, where a picture that takes long cannot disturb them: Mouth cuts the microphone into pieces and says when somebody speaks, Ear evens out how irregularly the pieces of others arrive.
const FS = 48000, PIECE = FS * .06, MS = FS / 1000, SOFT = 5 * MS;      // samples: 60 ms, one, and how long a beginning and an end take, so that nothing clicks
const clean = v => v >= -1 && v <= 1 ? v : v > 1 ? 1 : v < -1 ? -1 : 0;      // no number at all becomes silence

// want: 0 not to be heard, 1 while somebody speaks. Out of it come pieces {pcm, first, last}; the last sound before one begins comes along, or every word would lose its first letter.
export class Mouth {
  constructor(out) { this.out = out; this.buf = new Float32Array(PIECE); this.n = 0; this.want = false; this.on = false; this.held = null; this.still = 0; this.floor = .002; this.loud = 0; }
  set(want) { if (this.want === want) return; this.want = want; if (!want) this.end(); else { this.n = 0; this.held = null; } }
  end() {      // let go, or cut off: what is there goes out, fading
    if (this.on) { this.buf.fill(0, this.n); for (let i = 0; i < SOFT && i < this.n; i++) this.buf[this.n - 1 - i] *= i / SOFT; this.out({ pcm: this.buf, first: false, last: true }); this.buf = new Float32Array(PIECE); } this.on = false; this.n = 0; this.held = null; this.loud = 0;
  }
  take(x) { if (!this.want) return; for (let i = 0; i < x.length;) { const k = Math.min(x.length - i, PIECE - this.n); this.buf.set(x.subarray(i, i + k), this.n); this.n += k; i += k; if (this.n === PIECE) this.piece(); } }
  piece() {
    const b = this.buf; let e = 0; for (let i = 0; i < PIECE; i++) { b[i] = clean(b[i]); e += b[i] * b[i]; } const rms = Math.sqrt(e / PIECE); this.loud = rms; this.buf = new Float32Array(PIECE); this.n = 0;
    this.floor = rms < this.floor ? this.floor + (rms - this.floor) * .3 : Math.min(.02, this.floor * 1.012 + 1e-6);      // how quiet the room is: found at once, forgotten slowly
    const speaks = rms > Math.max(.003, this.floor * 2.5); this.still = speaks ? 0 : this.still + 1; if (!this.on) { if (!speaks) { this.held = b; return; } const h = this.held; this.held = null; this.on = true; const start = h || b; for (let i = 0; i < SOFT; i++) start[i] *= i / SOFT; if (h) this.out({ pcm: h, first: true, last: false }); this.out({ pcm: b, first: !h, last: false }); return; }
    const last = this.still > 8; if (last) { for (let i = 0; i < PIECE; i++) b[i] *= 1 - i / PIECE; this.on = false; } this.out({ pcm: b, first: false, last });      // half a second of silence is the end; the breath between two words is not
  }
}

// Between two pieces lie 60 ms, but they come by the pictures of the page and the ways of the net. So one waits before the first (`slack`, more when they come late, less again when they do not) and has something in hand.
export class Ear {
  constructor() { this.q = []; this.have = 0; this.at = 0; this.plays = false; this.over = true; this.waited = 0; this.slack = 60 * MS; this.most = 140 * MS; this.least = Infinity; this.looked = 0; this.calm = 0; this.level = 0; this.tail = 0; this.dry = 0; this.cut = 0; this.was = 0; }
  slow(is) { this.most = (is ? 290 : 140) * MS; this.slack = is ? Math.max(this.slack, 200 * MS) : Math.min(this.slack, this.most); }      // a page with few pictures a second gets the pieces in lots: there it may wait up to 350 ms, elsewhere 200
  get delay() { return (this.slack + PIECE) / MS; }      // ms from the arrival to the ear
  push({ pcm, gap = 0, first, last }) {
    const x = pcm; for (let i = 0; i < x.length; i++) x[i] = clean(x[i]);
    if (first && !this.plays) this.over = false; if (gap && !first && this.have) { const end = this.q.at(-1); for (let i = 0; i < SOFT && i < end.length; i++) end[end.length - 1 - i] *= i / SOFT; const no = new Float32Array(Math.min(3, gap) * PIECE); this.q.push(no); this.have += no.length; for (let i = 0; i < SOFT && i < x.length; i++) x[i] *= i / SOFT; }      // something got lost: a short silence in its place, and the rest stays in time
    if (x.length) { this.q.push(x); this.have += x.length; } this.over = !!last; const MOST = Math.max(400 * MS, this.slack + 4 * PIECE);
    if (this.have > MOST) { while (this.q.length > 1 && this.have > this.slack + 2 * PIECE) { this.have -= this.q[0].length - this.at; this.q.shift(); this.at = 0; } const h = this.q[0]; for (let i = 0; i < SOFT && this.at + i < h.length; i++) h[this.at + i] *= i / SOFT; if (this.plays) this.tail = this.was; this.cut++; }      // the page stood still and all came at once: what is long past is left out
  }
  read(n) { n += this.at; for (const p of this.q) { if (n < p.length) return p[n]; n -= p.length; } return 0; }
  skip(n) { this.at += n; this.have -= n; while (this.q.length && this.at >= this.q[0].length) { this.at -= this.q[0].length; this.q.shift(); } }
  pull(out) {      // fills it; true while there is something to hear
    const n = out.length;
    if (!this.plays) {
      out.fill(0); this.release(out); if (!this.have) return this.tail !== 0; this.waited += n; if (this.waited < this.slack && !this.over && this.have < this.slack + PIECE) return true; this.plays = true; this.waited = 0; this.level = 0; this.least = Infinity; this.looked = 0; }
    const k = Math.min(n, this.have), ending = this.over && this.have <= SOFT + n; let v = 0;
    for (let i = 0; i < k; i++) { this.level = Math.min(1, this.level + 1 / SOFT); v = this.read(i) * this.level; if (ending) v *= Math.max(0, Math.min(1, (this.have - i) / SOFT)); out[i] = v; } this.was = v; this.skip(k); if (this.tail) this.release(out);
    if (k < n || !this.have && this.over) {      // the end, or nothing has come in time
      const end = this.over; this.plays = false; this.waited = 0; this.tail = end ? 0 : v; out.fill(0, k); if (k < n) this.release(out, k); if (!end) { this.dry++; this.calm = 0; this.slack = Math.min(this.most, this.slack + 30 * MS); } else this.over = true; return !end;
    }
    this.least = Math.min(this.least, this.have); if ((this.looked += n) > FS) {      // once a second: how much was in hand at the least? More than was needed is waited for in vain
      const spare = this.least; this.looked = 0; this.least = Infinity; if (++this.calm > 6 && spare > 30 * MS) { this.slack = Math.max(20 * MS, this.slack - 10 * MS); this.calm = 3; } if (spare > this.slack + 10 * MS && this.have > 25 * MS) this.shorten(out); }
    return true;
  }
  release(out, from = 0) { for (let i = from; i < out.length && this.tail; i++) { this.tail *= .97; if (Math.abs(this.tail) < 1e-4) this.tail = 0; out[i] += this.tail; } }      // from the last value softly to nothing
  shorten(out) {      // 10 ms left out, one side fading into the other
    const n = out.length, jump = 10 * MS, far = Array.from({ length: n }, (_, i) => this.read(i + jump)), near = Array.from({ length: n }, (_, i) => this.read(i)); for (let i = 0; i < n; i++) { const w = i / n; far[i] = near[i] * (1 - w) + far[i] * w; }
    this.skip(n + jump); const x = Float32Array.from(far); if (this.at) { this.q[0] = this.q[0].slice(this.at); this.at = 0; } this.q.unshift(x); this.have += n;
  }
}

// How a sound is shared out: below 500 Hz, up to 2 kHz, above. For the lips of whoever speaks (src/life.cpp)
export class Bands {
  constructor() { this.z = new Float64Array(8); this.s = [0, 0, 0]; this.all = this.n = this.was = 0; }
  add(x) {
    const z = this.z, s = this.s, a = 1 - Math.exp(-2 * Math.PI * 500 / FS), b = 1 - Math.exp(-2 * Math.PI * 2000 / FS), pass = (v, k, c) => { z[k] += c * (v - z[k]); z[k + 1] += c * (z[k] - z[k + 1]); return z[k + 1]; }, stop = (v, k, c) => { z[k] += c * (v - z[k]); v -= z[k]; z[k + 1] += c * (v - z[k + 1]); return v - z[k + 1]; };
    for (let i = 0; i < x.length; i++) { const y = clean(x[i]), v = y - .95 * this.was /* the low tones of every voice are far louder than what tells the vowels apart */; this.was = y; this.all += y * y; const l = pass(v, 0, a), m = pass(stop(v, 2, a), 4, b), h = stop(v, 6, b); s[0] += l * l; s[1] += m * m; s[2] += h * h; } this.n += x.length;
  }
  take() { const r = this.s.map(v => Math.sqrt(v / (this.n || 1))), k = Math.sqrt(this.all / (this.n || 1)) / (Math.hypot(...r) || 1); this.s = [0, 0, 0]; this.all = this.n = 0; return r.map(v => v * k); }      // together as loud as the sound itself
}

if (globalThis.registerProcessor) {
  registerProcessor('voice-mouth', class extends AudioWorkletProcessor {
    constructor() { super(); this.k = 0; this.b = new Bands(); this.to = null; this.m = new Mouth(p => this.to?.postMessage(p, [p.pcm.buffer])); this.port.onmessage = e => { if (e.data.port) { this.to = e.data.port; return; } /* the way to the encoder */ this.m.set(!!e.data.want); this.port.postMessage({ loud: 0, sends: false }); }; }
    process([[x]]) { if (x && this.m.want) { this.m.take(x); this.b.add(x); } if (++this.k % 8 === 0 && this.m.want) this.port.postMessage({ loud: this.m.loud, sends: this.m.on, bands: this.b.take() }); return true; }      // every 21 ms how loud it is
  });
  registerProcessor('voice-ear', class extends AudioWorkletProcessor {
    constructor() { super(); this.e = new Ear(); this.k = 0; this.sum = 0; this.b = new Bands(); this.was = false; this.port.onmessage = ({ data: m }) => { if (m.close) this.done = true; else if ('slow' in m) this.e.slow(m.slow); else { this.from = m.port; this.from.onmessage = e => this.e.push(e.data); } }; }      // the way from the decoder
    process(_, [[y]]) {
      if (this.done) return false; const on = this.e.pull(y); for (let i = 0; i < y.length; i++) this.sum += y[i] * y[i]; if (on) this.b.add(y); if (++this.k < 8 && on === this.was) return true;      // 21 ms
      if (on || this.was) this.port.postMessage({ loud: Math.sqrt(this.sum / this.k / y.length), bands: this.b.take(), on, delay: this.e.delay, dry: this.e.dry, cut: this.e.cut }); this.was = on; this.k = 0; this.sum = 0; return true;
    }
  });
}
