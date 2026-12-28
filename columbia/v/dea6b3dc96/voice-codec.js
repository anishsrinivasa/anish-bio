// Opus in both directions for voice.js: from the worklet of the microphone to messages for the server, and from messages to the worklets of those who are heard. It runs in a Worker with ways of its own to the worklets (MessagePorts), because the
// answers of encoder and decoder otherwise wait for a gap between two pictures, about one for each. Where a Worker has no Opus the page runs the same code itself.
import { opusTime, SPAN, writeVoice } from './packet.js';

export const FORMAT = { codec: 'opus', sampleRate: 48000, numberOfChannels: 1 }; const SENDS = { ...FORMAT, bitrate: 24000 }, US = 60000, TUNED = { ...SENDS, opus: { frameDuration: US, application: 'voip', signal: 'voice', complexity: 5 } };
export async function able() {      // -> {hears, speaks}: speaks is what the encoder is to be told, or null
  const ok = async (C, c) => { try { return !!(await C.isConfigSupported(c)).supported; } catch { return false; } }, here = typeof AudioDecoder !== 'undefined', there = typeof AudioEncoder !== 'undefined';
  return { hears: here && await ok(AudioDecoder, FORMAT), speaks: !there ? null : await ok(AudioEncoder, TUNED) ? TUNED : await ok(AudioEncoder, SENDS) ? SENDS : null };
}

// send: a message for the server; bad: what came from this one was no sound
export function createCodec({ send, bad }) {
  const ears = new Map(); let mouth = null, near = false, number = 0;
  function decoder(s) {
    const d = new AudioDecoder({
      output(f) { const pcm = new Float32Array(f.numberOfFrames); try { f.copyTo(pcm, { planeIndex: 0, format: 'f32-planar' }); } catch { /* silence then */ } const m = { pcm, gap: 0, first: false, last: false }; while (s.metas.length && s.metas[0].t <= f.timestamp + 100) { const q = s.metas.shift(); m.gap += q.gap; m.first ||= q.first; m.last ||= q.last; } f.close(); if (s.decoder === d) s.port.postMessage(m, [pcm.buffer]); },
      error() { if (s.decoder !== d) return; s.decoder = null; s.metas = []; bad(s.id); },      // a new decoder for what follows
    }); d.configure(FORMAT); return d;
  }
  // what the encoder gives back is put together to messages of 60 ms: Chromium makes one packet of them, others may make three
  function encoder(me) {
    let packets = [], ms = 0; me.marks = []; const flush = () => { const m = me.marks.shift() || {}; send(writeVoice({ first: m.first, last: m.last, number: number = number + 1 & 65535, packets })); packets = []; ms = 0; };
    const e = new AudioEncoder({ output(c) { if (me.encoder !== e) return; const b = new Uint8Array(c.byteLength); c.copyTo(b); const t = opusTime(b); if (!t || t > SPAN) return; if (ms + t > SPAN) flush(); packets.push(b); ms += t; if (ms >= SPAN || packets.length === 3) flush(); }, error() { if (me.encoder === e) me.encoder = null; } }); e.configure(me.config); return e;
  }
  function piece(me, m) {
    if (mouth !== me) return; if (!m.last && !near) { if (me.going) { me.going = false; send(writeVoice({ last: true, number: number = number + 1 & 65535, packets: [] })); } return; } if (m.last && !me.going) return; const first = !me.going; me.going = !m.last;      // nobody near could hear it: then it is not even sent
    try { me.encoder ||= encoder(me); if (me.encoder.encodeQueueSize > 10) return; me.marks.push({ first, last: m.last }); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: m.pcm.length, numberOfChannels: 1, timestamp: me.time, data: m.pcm }); me.time += US; me.encoder.encode(a); a.close(); } catch { me.encoder = null; }
  }
  const shut = c => { try { c?.close(); } catch { /* it is closed */ } };
  return {
    open(id, port) { ears.set(id, { id, port, decoder: null, metas: [], time: 0 }); },
    drop(id) { const s = ears.get(id); if (!s) return; ears.delete(id); const d = s.decoder; s.decoder = null; shut(d); s.port.close(); },
    heard(id, packets, gap, first, last) {
      const s = ears.get(id); if (!s) return; if (!packets.length) { s.port.postMessage({ pcm: new Float32Array(0), last }); return; } if (s.decoder?.decodeQueueSize > 20) return;
      packets.forEach((data, k) => { const t = s.time += 60000; s.metas.push({ t, gap: k || first ? 0 : gap, first: !k && first, last: last && k === packets.length - 1 }); try { (s.decoder ||= decoder(s)).decode(new EncodedAudioChunk({ type: 'key', timestamp: t, duration: opusTime(data) * 1000, data })); } catch { s.decoder = null; s.metas = []; } });
    },
    mouth(port, config) { this.quiet(); const me = mouth = { port, config, encoder: null, marks: [], time: 0, going: false }; port.onmessage = e => piece(me, e.data); }, quiet() { const me = mouth; mouth = null; if (me) { shut(me.encoder); me.port.close(); } },
    near(is) { near = is; }, close() { this.quiet(); for (const id of [...ears.keys()]) this.drop(id); },
  };
}

// The same from the page's side: in a Worker if it can do there what it can do here. -> the functions of createCodec, and `apart`
// A page that is busy with its first pictures hears the answer late: until then it does the work itself, one piece for each picture, and then hands it over. lost(other): go on with that one
export async function startCodec({ send, bad, can, lost }) {
  const here = () => Object.assign(createCodec({ send, bad }), { apart: false }); let w, late = null; try { w = new Worker(new URL('voice-codec.js', import.meta.url), { type: 'module' }); } catch { return here(); }
  const good = a => a?.hears && !(can.speaks && !a.speaks), tell = (f, a, move = []) => w.postMessage([f, ...a], move), theirs = { apart: true, open: (id, port) => tell('open', [id, port], [port]), drop: id => tell('drop', [id]), heard: (id, packets, ...more) => tell('heard', [id, packets.map(p => p.slice()), ...more]), mouth: (port, config) => tell('mouth', [port, config], [port]), quiet: () => tell('quiet', []), near: is => tell('near', [is]), close: () => w.terminate() };
  const take = () => { w.onmessage = ({ data: m }) => m.send ? send(m.send) : bad(m.bad); w.onerror = () => { w.terminate(); lost(here()); }; return theirs; };
  const there = await new Promise(r => { const t = setTimeout(() => r('late'), 4000), said = a => { clearTimeout(t); r(a); late?.(a); }; w.onmessage = e => said(e.data); w.onerror = () => said(null); }); if (good(there)) return take();
  const mine = here(), close = mine.close.bind(mine); if (there !== 'late') { w.terminate(); return mine; } mine.close = () => { late = null; w.terminate(); close(); }; late = a => { late = null; if (!good(a)) return w.terminate(); lost(take()); close(); }; return mine;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const c = createCodec({ send: b => self.postMessage({ send: b }, [b.buffer]), bad: id => self.postMessage({ bad: id }) }); self.onmessage = ({ data: [f, ...a] }) => c[f](...a); able().then(a => self.postMessage(a)); }
