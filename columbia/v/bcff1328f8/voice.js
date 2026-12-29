// Voice by nearness (docs/ONLINE.md, "Voice"): fetched only when a player turns it on (mic.js). Microphone -> voice-worklet.js -> Opus -> the server; and back: Opus -> voice-worklet.js -> through walls, over the distance, to the right side of the head.
import { readVoice } from './packet.js';
import { able, startCodec } from './voice-codec.js';

export const CLEAR = 4, GONE = 25;      // metres
const HEARD = 28;                       // somebody with voice on has to be so near, or nothing is sent
export const loudness = rms => Math.max(0, Math.min(1, (20 * Math.log10(rms + 1e-6) + 48) / 34));      // 0 .. 1 of what the ear takes for quiet and loud
// 1 close by, still two thirds at four metres, nothing at 25
export const level = d => { const near = d < 1.5 ? 1 : (1.5 / d) ** .4; return d >= GONE ? 0 : near * (d <= CLEAR ? 1 : (1 - (d - CLEAR) / (GONE - CLEAR)) ** 1.6); };
// what a wall leaves (on_voice in src/online.cpp): 0 nothing in between, .4 round a corner, .7 a wall or a shut door, 1 more than that. -> [loudness, corner in Hz]
export const behind = w => [10 ** (-(w < .4 ? w / .4 * 4 : w < .7 ? 4 + (w - .4) / .3 * 7 : 11 + (w - .7) / .3 * 9) / 20), 18000 * (700 / 18000) ** Math.min(1, w / .8)];

export async function createVoice({ net, engine, onSpeaks, onMine, onError, muted }) {
  const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); const fail = words => { ctx.close(); throw Error(words); };
  try { await ctx.audioWorklet.addModule(new URL('voice-worklet.js', import.meta.url)); } catch { fail('Voice could not be loaded. Please try again.'); } if (ctx.sampleRate !== 48000) fail('This browser cannot play voices.');
  const can = await able(); if (!can.hears) fail('This browser cannot play voices yet.'); ctx.resume();
  // never louder than this, however many shout at once
  const out = ctx.createGain(), hand = new DynamicsCompressorNode(ctx, { threshold: -12, ratio: 12, knee: 6, attack: .003, release: .2 }); out.connect(hand).connect(ctx.destination);

  // ---- the echo of the room, from the numbers of the engine: two of them, so that one can fade into the other where the room changes
  const echo = ctx.createGain(), rooms = [0, 1].map(() => { const c = new ConvolverNode(ctx, { disableNormalization: true }), g = new GainNode(ctx, { gain: 0 }); echo.connect(c).connect(g).connect(out); return { c, g }; }); let now = 0, roomIs = '', roomAt = -9;
  function room(tail, wet, damp, roof) {
    const step = wet * roof < .02 ? 0 : Math.max(.2, Math.round(tail * 5) / 5), is = step ? `${step} ${Math.round(damp / 500)}` : ''; if (is !== roomIs && ctx.currentTime - roomAt > 1.2) { roomIs = is; roomAt = ctx.currentTime; rooms[now].g.gain.setTargetAtTime(0, ctx.currentTime, .15); now ^= 1; if (step) rooms[now].c.buffer = tailOf(step, damp); }
    if (is === roomIs) rooms[now].g.gain.setTargetAtTime(step ? wet * roof * .7 : 0, ctx.currentTime, .15);
  }
  function tailOf(sec, damp) {      // noise that dies away, darker and darker; its energy is one, whatever its length
    const n = Math.ceil(48000 * Math.min(3.5, sec)), b = ctx.createBuffer(2, n, 48000); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let z = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / 48000, k = 1 - Math.exp(-2 * Math.PI * damp / 48000 * (1 - .6 * i / n)); z += k * (Math.random() * 2 - 1 - z); x[i] = i < 480 ? 0 : z * 10 ** (-3 * t / sec); e += x[i] * x[i]; } const g = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) x[i] *= g; } return b;
  }

  // ---- those one hears
  const others = new Map(), KEPT = 20000, bad = new Map(); let mute = false; const refused = id => (bad.get(id)?.until || 0) > performance.now();
  function speaker(id) {
    const ear = new AudioWorkletNode(ctx, 'voice-ear', { numberOfInputs: 0, outputChannelCount: [1] }), wall = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: .5 }), gain = new GainNode(ctx, { gain: 0 }), side = new PannerNode(ctx, { panningModel: 'HRTF', rolloffFactor: 0, distanceModel: 'linear', positionZ: -1 }), send = new GainNode(ctx, { gain: 0 });
    ear.connect(wall).connect(gain).connect(side).connect(out); wall.connect(send).connect(echo); const way = new MessageChannel(), s = { id, ear, wall, gain, side, send, next: -1, at: performance.now(), loud: 0, on: false, placed: false };
    ear.port.onmessage = ({ data }) => { s.loud = loudness(data.loud); s.stats = data; if (data.on !== s.on) { s.on = data.on; onSpeaks(id, s.on); } engine._on_lips?.(id, s.on ? s.loud : 0, ...data.bands); if (!s.on) engine._on_voice?.(id, 0); }; ear.port.postMessage({ port: way.port1 }, [way.port1]); codec.open(id, way.port2); if (slow) ear.port.postMessage({ slow }); others.set(id, s); place(s); return s;
  }
  function drop(s) { s.ear.port.postMessage({ close: true }); s.ear.port.onmessage = null; for (const n of [s.ear, s.wall, s.gain, s.side, s.send]) n.disconnect(); codec.drop(s.id); others.delete(s.id); if (s.on) onSpeaks(s.id, false); engine._on_voice?.(s.id, 0); }
  // What came from them was no sound. Whoever goes on with it is left alone for a minute
  const broken = id => { const b = bad.get(id) || { n: 0, until: 0 }; if (++b.n > 5) b.until = performance.now() + 60000, b.n = 0; bad.set(id, b); };
  let codec = await startCodec({ can, send: b => { if (mouth) net.speak(b); }, bad: broken, lost(other) { const m = mouth; codec = other; for (const s of [...others.values()]) drop(s); near = null; if (m) listenTo(m); } }), near = null;      // lost: the Worker has died, and the page goes on by itself
  function heard(bytes) {
    const v = readVoice(bytes, true); if (!v || mute || muted(v.who) || refused(v.who)) return; const s = others.get(v.who) || speaker(v.who); s.at = performance.now();
    const step = s.next < 0 ? 0 : v.number - s.next & 65535; if (step > 32768) return; /* older than what was heard already */ s.next = v.number + 1 & 65535;
    if (v.packets.length && !place(s)) return; codec.heard(v.who, v.packets, step, v.first, v.last);
  }
  function place(s) {      // where they are, and what is in between. Without an engine that knows (an older one) by what the net says, and without walls
    let x, y, z, d, w = 0; const p = engine._on_voice?.(s.id, s.on ? s.loud : 0) >>> 2; if (p) { const h = engine.HEAPF32; [x, y, z, d, w] = [h[p], h[p + 1], h[p + 2], h[p + 3], h[p + 4]]; room(h[p + 5], h[p + 6], h[p + 7], h[p + 8]); } else { const q = net.people.get(s.id), h = net.here; if (!q || !h) return false; const a = q.x - h.x, b = q.y - h.y, c = Math.cos(h.view), n = Math.sin(h.view); x = a * n - b * c; y = q.z - h.z; z = a * c + b * n; d = Math.hypot(x, y, z); }
    if (w < 0 || !Number.isFinite(d)) { s.gain.gain.setTargetAtTime(0, ctx.currentTime, .05); return false; } const t = ctx.currentTime, k = 1 / Math.max(.3, d), [less, hz] = behind(w), g = level(d), soon = s.placed ? .05 : .001; s.placed = true;
    s.side.positionX.setTargetAtTime(x * k, t, soon); s.side.positionY.setTargetAtTime(y * k, t, soon); s.side.positionZ.setTargetAtTime(-z * k - .02, t, soon); s.gain.gain.setTargetAtTime(g * less, t, soon); s.wall.frequency.setTargetAtTime(hz, t, soon); s.send.gain.setTargetAtTime(Math.sqrt(g) * less, t, soon); return true;      // farther off the room is more of what one hears
  }
  // Is the page slow? This runs between two pictures like everything else here, so it comes as seldom as they do
  let slow = false, last = 0, gap = 50;
  const beat = setInterval(() => { const t = performance.now(); if (last && !document.hidden) gap += (Math.min(1000, t - last) - gap) * .08; last = t; if (gap > (slow ? 66 : 80) !== slow) { slow = !slow; for (const s of others.values()) s.ear.port.postMessage({ slow }); } for (const s of others.values()) if (s.on || t - s.at < 500) place(s); else if (t - s.at > KEPT) drop(s); if (mouth) { const is = anybody(); if (is !== near) codec.near(near = is); } if (mouth?.sends) engine._on_voice?.(0, mouth.loud); }, 50);

  // ---- my own
  const reach = new Set(); let mouth = null, wants = false;
  net.on('voice', told); function told(m) { if (closed) return; if (m.t === 'voices') { reach.clear(); for (const id of m.ids) reach.add(id); } else if (m.t === 'voiced') { m.on ? reach.add(m.id) : reach.delete(m.id); if (!m.on && others.has(m.id)) drop(others.get(m.id)); } }
  const anybody = () => { const h = net.here; if (!h) return false; for (const id of reach) { const p = net.people.get(id); if (p?.online && Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) < HEARD) return true; } return false; };
  function listenTo(m) { const way = new MessageChannel(); m.node.port.postMessage({ port: way.port1 }, [way.port1]); codec.mouth(way.port2, can.speaks); }
  async function microphone() {
    if (mouth) return; if (!can.speaks) throw Error('This browser cannot send a voice yet. You can still listen.');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
    catch (e) { throw Error(e.name === 'NotAllowedError' ? 'The browser has not allowed the microphone. You can allow it beside the address of this page, or choose “Only listen”.' : e.name === 'NotFoundError' ? 'No microphone was found. You can choose “Only listen”.' : 'The microphone could not be opened. Perhaps another program is using it.'); }
    if (closed) { stream.getTracks().forEach(t => t.stop()); return; }
    const from = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'voice-mouth', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }), track = stream.getAudioTracks()[0], me = mouth = { stream, from, node, loud: 0, sends: false, was: false, k: 0 }; from.connect(node); track.enabled = false;
    listenTo(me); node.port.onmessage = ({ data: m }) => { me.loud = loudness(m.loud); me.sends = m.sends && wants; engine._on_lips?.(0, me.sends && m.bands ? loudness(Math.hypot(...m.bands)) : 0, ...(m.bands || [0, 0, 0])); if (!me.sends) engine._on_voice?.(0, 0); if (++me.k % 3 === 0 || me.sends !== me.was) me.was = me.sends, onMine(me.sends, me.loud); };
    track.onended = () => { if (mouth === me) { quiet(); onError('The microphone is gone. You can still listen.'); } };      // unplugged, or taken back beside the address
  }
  function quiet() { const m = mouth; if (!m) return; speak(false); mouth = null; m.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); m.from.disconnect(); m.node.port.onmessage = null; codec.quiet(); onMine(false, 0); }
  function speak(on) { if (on === wants && mouth) return; wants = !!on && !!mouth; if (!mouth) return; const me = mouth, track = me.stream.getAudioTracks()[0]; if (wants) track.enabled = true; else setTimeout(() => { if (!wants || mouth !== me) track.enabled = false; }, 90); /* cut off at once it would click */ me.node.port.postMessage({ want: wants }); if (!wants) { mouth.sends = false; onMine(false, 0); } }      // the last piece still comes and goes out, fading

  let closed = false; net.heard = heard;
  return { microphone, quiet, speak, anybody, ctx, out: hand, others, get mouth() { return mouth; }, get reach() { return reach; }, get slow() { return slow; }, get apart() { return codec.apart; }, mute(on) { mute = on; if (on) for (const s of [...others.values()]) drop(s); }, forget(id) { if (others.has(id)) drop(others.get(id)); },
    close() { if (closed) return; quiet(); closed = true; net.heard = null; clearInterval(beat); for (const s of [...others.values()]) drop(s); codec.close(); ctx.close(); } };
}
