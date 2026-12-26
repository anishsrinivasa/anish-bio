// Brings the engine and the cooked world (tools/web_bundle.py) to the page and starts it, step by step, so that the page stays alive and can show how far it is.
//   import {boot} from './loader.js';
//   const Module = await boot({canvas, tier, share, go, onProgress(text, fraction), onStage(name), onLost(error), onNews(text)});
// tier: 0 telephones, 1 ordinary computers, 2 strong ones; share: of the lines drawn at most, to begin with (web/tier.js finds both). What boot throws has a message for the player, and in `why` what kind of trouble it is:
//   'lost' the graphics card has let go of everything, 'card' it has no memory left, 'memory' the computer has none, 'kept' the browser keeps the card back for some minutes after it has let go twice, 'off' the browser has stopped using the card;
//   anything else would be the same with less detail. `raw`: the words as the program said them, for "Send what went wrong". onLost brings the same kinds of errors while one walks.
// Downloading begins at once. go: a promise that comes true when the player enters; until then the world is only put together while nobody types or points, and the first picture waits for it. onStage: 'download', 'world', 'programs', 'picture', for whoever writes down how far it came (web/tries.js). onNews(text, kind): while one walks. 'light': the light of another hour is on its way ('' without a kind when it has come); 'old': this version of the page is gone from the server.
// The engine lies beside this file, everything else at the address DATA of config.js. The list of it all (world.json) says for each part [name, bytes], and for some a third thing: a list of [name, bytes] when the part is cut into several files, or the place where it begins when it lies in a larger one.
import {guessTier} from './tier.js';
import {SPACE, WORLD, big} from './config.js';
const here = new URL('.', import.meta.url), CACHE = SPACE.slice(0, -1), AT_ONCE = 5, TRIES = 6, STALL = 25000;
const wait = ms => new Promise(r => setTimeout(r, ms));
// lets the browser draw and listen; unlike a timer it is not held back in a window behind others
const breath = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

const OLD = 'The graphics chip of this device cannot draw the campus. A newer phone or computer can.';
const trouble = (why, raw = '') => Object.assign(Error({ lost: 'The graphics card has let go of the campus.', card: 'The graphics card has not enough memory free for the campus.', memory: 'There is not enough memory free for the campus.', kept: 'The browser keeps the graphics card back for a few minutes, because it has let go twice. Please try again then.', off: 'The browser does not get at the graphics card at the moment. Please close all its windows, open it again and come back. If that does not help, look in its settings whether graphics acceleration is switched on.' }[why]), { why, raw: raw || why });
// What the engine and the browser throw when memory runs out: the engine stops at once when the browser gives it no more
const starved = e => /allocat|out of memory|enlarge memory|\bOOM\b|^Aborted\(|invalid array length|array size|not enough storage/i.test(e?.message || '');
export const told = e => e.why || e.raw ? e : starved(e) ? trouble('memory', e.message) : e.name === 'Error' ? e : Object.assign(Error('Something went wrong while the campus was put together. Please try again.'), {raw: e.name + ': ' + e.message});      // the last: what no player can make anything of
function check() {
  const c = document.createElement('canvas'); let no = ''; c.addEventListener('webglcontextcreationerror', e => { no = e.statusMessage || ''; }); const gl = c.getContext('webgl2');
  if (!gl) throw typeof WebGL2RenderingContext === 'undefined' ? Error('This browser cannot draw the campus: it has no WebGL 2. A current Chrome, Edge, Firefox or Safari has it.') : /was blocked/i.test(no) ? trouble('kept', no) : document.createElement('canvas').getContext('webgl') ? Object.assign(Error(OLD), {raw: no || 'no WebGL 2'}) : trouble('off', no || 'no context');
  const good = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), size = gl.getParameter(gl.MAX_TEXTURE_SIZE); gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (!good) throw Error(OLD); if (size < 4096) throw Error(OLD);
  if (typeof DecompressionStream === 'undefined' || typeof OffscreenCanvas === 'undefined') throw Error('This browser is too old for the campus. Please update it.');
}

let brought = 0;      // bytes that came over the net
let store;      // what was downloaded before; names say what is in a file, so an entry never goes stale
async function cache() { if (store === undefined) { try { store = await caches.open(CACHE); } catch { store = null; } } return store; }
const GONE = 'The campus has been renewed since this page was opened. Please load the page again.';
async function piece(url, size, tick) {      // one file, or a stretch of one
  const c = await cache(), kept = c && await c.match(url).catch(() => null);
  if (kept) try { const b = new Uint8Array(await kept.arrayBuffer()); if (b.length === size) { tick(size); return b; } } catch (e) { if (starved(e)) throw told(e); console.warn(url, e.message); }      // what the disk cannot give back is fetched again
  for (let n = 1; ; n++) {
    let got = 0; const stop = new AbortController(); let bell = 0; const awake = () => { clearTimeout(bell); bell = setTimeout(() => stop.abort(), STALL); }; try {      // a line that went dead without a word is given up after a while
      awake(); const r = await fetch(url, {cache: c ? 'no-store' : 'default', signal: stop.signal, priority: 'low'}); if (r.status === 404) throw Object.assign(Error(GONE), {gone: true}); if (!r.ok) throw Error('answer ' + r.status);
      const b = new Uint8Array(size), rd = r.body.getReader(); for (;;) { const {done, value} = await rd.read(); awake(); if (done) break; if (got + value.length > size) throw Error('too long'); b.set(value, got); got += value.length; tick(value.length); }
      if (got !== size) throw Error('incomplete'); brought += size; if (c) c.put(url, new Response(b, {headers: {'content-type': 'application/octet-stream'}})).catch(() => {}); return b;
    } catch (e) { tick(-got); if (e.gone) throw e; if (starved(e)) throw told(e); if (n === TRIES) { console.warn(url, e.message); throw Error('The download was interrupted. Please check the connection and try again.'); } } finally { clearTimeout(bell); }
    await wait(400 * 2 ** (n - 1));
  }
}
const lies = ([name, size, how], at = big) => Array.isArray(how) ? how.map(([n, s]) => [at(n), s]) : how >= 0 ? [[at(name) + `?from=${how}&size=${size}`, size]] : [[at(name), size]];      // where a part of world.json lies: [address, bytes] of each of its files
async function part(p, tick, at) {
  const got = await Promise.all(lies(p, at).map(([url, size]) => piece(url, size, tick))); if (got.length === 1) return got[0];
  const b = new Uint8Array(p[1]); let o = 0; for (const g of got) { b.set(g, o); o += g.length; drop(g); } return b;
}
// Memory that nobody needs any more goes back at once: the browser would come round to it only after some hundred megabytes more, just when the graphics card is being filled
const drop = b => { try { b.buffer.transfer?.(0); } catch { /* an older browser: it does it by itself, later */ } };
async function unpacked(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }

// Files by name. They lie here as they came; when the engine will want one it is unpacked by a worker, and let go of once it has been read.
class Files {
  constructor() { this.held = new Map(); /* how many files are still to be read from each download */ this.raw = new Map(); this.open = new Map(); this.asked = new Set(); this.jobs = new Map(); this.ids = 0; this.workers = []; this.turn = 0; this.fault = null; this.bells = []; this.coming = new Set(); }
  start() { const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)); for (let k = 0; k < n; k++) { const w = new Worker(new URL('loader-worker.js', here)); w.onmessage = e => this.done(e.data); w.onerror = e => this.stop(e.message || 'the helper could not be started'); this.workers.push(w); } }
  stop(text) { this.fault = starved({message: text.replace(/^.*?: /, '')}) ? trouble('memory', text) : Object.assign(Error('The campus could not be unpacked. Please load the page again.'), {raw: text}); this.ring(); }
  ring() { const b = this.bells; this.bells = []; for (const r of b) r(); }
  news() { return new Promise(r => this.bells.push(r)); }      // until something has come in or been unpacked
  add([path, , at, size, kind, , keep, second], bytes) { this.forget(path); this.held.set(bytes.buffer, (this.held.get(bytes.buffer) || 0) + 1); this.raw.set(path, {kind, keep, bytes: bytes.subarray(at, at + size), more: second ? bytes.subarray(second[0], second[0] + second[1]) : null}); this.names = null; this.coming.delete(path); }
  done({id, out, error}) { const path = this.jobs.get(id); this.jobs.delete(id); this.asked.delete(path); if (error) return this.stop(path + ': ' + error); this.open.set(path, out); this.ring(); }
  prepare(path) {      // true: it can be read
    if (this.open.has(path)) return true; const f = this.raw.get(path); if (!f) return false; if (!f.kind) return true; if (this.asked.has(path)) return false; this.asked.add(path); const id = ++this.ids; this.jobs.set(id, path);
    const bytes = f.bytes.slice(), more = f.more && f.more.slice(); this.workers[this.turn++ % this.workers.length].postMessage({id, kind: f.kind, bytes, more}, more ? [bytes.buffer, more.buffer] : [bytes.buffer]); return false;
  }
  has(list) {      // are all of them here, and unpacked? What is on its way is waited for, for what is not in the bundle nobody waits
    let all = true; for (const n of list.split(',')) {
      if (n.endsWith('*')) { const p = n.slice(0, -1); for (const q of this.coming) if (q.startsWith(p)) all = false; this.names ||= [...this.raw.keys()]; for (const q of this.names) if (q.startsWith(p)) all = this.prepare(q) && all; }
      else if (this.raw.has(n)) all = this.prepare(n) && all; else if (this.coming.has(n)) all = false;
    } return all;
  }
  async until(list) { while (!this.has(list)) { if (this.fault) throw this.fault; await this.news(); } }
  file(n) { const o = this.open.get(n); if (o) return o; const f = this.raw.get(n); return f && !f.kind ? f.bytes : null; }
  taken(n) { const f = this.raw.get(n); if (f && !f.keep) { this.shut(n); this.forget(n); this.names = null; } else if (f && f.keep === 1) this.shut(n); }
  shut(n) { const o = this.open.get(n); if (o) { this.open.delete(n); drop(o); } }
  forget(n) { const f = this.raw.get(n); if (!f) return; this.raw.delete(n); const b = f.bytes.buffer, left = this.held.get(b) - 1; if (left) this.held.set(b, left); else { this.held.delete(b); drop(f.bytes); } }
}

export async function boot({canvas, tier, share = 1, go = null, onProgress = () => {}, onStage = () => {}, onLost = () => {}, onNews = () => {}}) {
  tier ??= guessTier()?.tier ?? 1; onStage('download'); for (const end = performance.now() + 15e4; ;) try { check(); break; } catch (e) { if (e.why !== 'kept' || performance.now() > end) throw e; onProgress('The browser lets the graphics card rest for up to two minutes. It goes on by itself', 0); await wait(3000); } onProgress('Asking for the world', 0);
  let index = null; for (let n = 1; !index; n++) { const r = await fetch(big(WORLD), {cache: WORLD === 'world.json' ? 'no-cache' : 'default'}).catch(() => null); if (r?.ok) index = await r.json().catch(() => null); if (!index && n === TRIES - 2) throw Error(r?.status === 404 ? GONE : 'The campus could not be fetched. Please check the connection and try again.'); if (!index) await wait(400 * 2 ** (n - 1)); }
  const files = new Files(), have = new Set(), t0 = performance.now(), log = [];
  tier = Math.max(0, Math.min(2, tier | 0)); if (!index.tiers[tier]) { const all = Object.keys(index.tiers).map(Number); tier = Math.max(...all.filter(t => t < tier)); if (tier < 0) tier = Math.min(...all); }
  const sets = index.tiers[tier], total = index.engine.size + sets.flatMap(s => index.sets[s].parts).reduce((a, p) => a + p[1], 0);
  let got = 0, step = 0, words = 'Downloading', failed = null, lost = null; const show = () => onProgress(words, Math.min(.999, .62 * got / total + .38 * step / 1000)), tick = n => { got += n; show(); };
  // the end of it, whatever ends it: while it starts boot throws it, later onLost tells it, and only the first counts
  let up = false; const over = e => { if (lost) return; lost = e; files.ring(); if (up) onLost(e); }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); over(trouble('lost', 'context lost' + (e.statusMessage ? ': ' + e.statusMessage : ''))); });
  // A card without memory left goes on without a word and draws what it has; only getError tells, and that makes the page wait for the card. So it is asked now and then while the world is put together, not in every step, and not while one walks
  let gl = null, askedAt = 0; const short = always => { const now = performance.now(); if (lost || !gl || !always && now - askedAt < 700) return; for (let k = 0, e; k < 8 && (e = gl.getError()); k++) if (e === gl.OUT_OF_MEMORY) over(trouble('card', 'OUT_OF_MEMORY')); askedAt = performance.now(); };
  const patient = async (p, count) => { for (;;) try { return await part(p, count); } catch (e) { if (e.gone || e.why) throw e; await wait(8000); } };      // what comes while one is walking has time: a tunnel or a lift must not leave a hole in the campus for good
  const bring = async (name, count, lanes = AT_ONCE, get = part) => { const s = index.sets[name], bin = s.files.reduce((a, f) => { (a[f[1]] ||= []).push(f); return a; }, []); let next = 0; const one = async () => { while (next < s.parts.length && !failed) { const k = next++, b = await get(s.parts[k], count); for (const f of bin[k] || []) files.add(f, b); files.ring(); } }; await Promise.all(Array.from({length: lanes}, one)); have.add(name); };
  let entered = !go, walking = false, touched = 0; if (go) { const busy = () => { touched = performance.now(); }, on = ['keydown', 'input', 'pointerdown', 'pointermove', 'wheel', 'touchmove']; for (const e of on) addEventListener(e, busy, {capture: true, passive: true}); go.then(() => { entered = true; for (const e of on) removeEventListener(e, busy, {capture: true}); files.ring(); }); }
  const ask = canvas.getContext; canvas.getContext = (kind, how) => ask.call(canvas, kind, {...how, powerPreference: 'high-performance'});      // a computer with two graphics cards gives the lesser one otherwise
  for (const s of [...sets, 'more' + tier, 'sound']) for (const f of index.sets[s].files) files.coming.add(f[0]); files.start(); const all = (async () => { for (const s of sets) await bring(s, tick); files.ring(); })().catch(e => { failed = e; files.ring(); });
  let bad = null; all.then(() => failed || bring('more' + tier, () => {}, 3, patient)).catch(e => { bad = e; files.ring(); });      // what stands farther from the gate, already while the player is still choosing his name
  const beside = n => new URL(n, here).href, [packed, {default: create}] = await Promise.all([part([index.engine.wasm, index.engine.size], tick, beside), import(beside(index.engine.js))]).catch(e => { throw /import|module/i.test(e.message) ? Error('The download was interrupted. Please check the connection and try again.') : e; }), wasm = index.engine.packed ? await unpacked(packed) : packed;
  // squares and things in full, each in a file of its own, are brought when the engine asks for them (nearby.cpp); true: it can be read
  const near = index.sets['near' + tier], pieces = new Map(near.files.map(f => [f[0], f])), under = new Set();
  const piece = n => {
    if (files.raw.has(n)) return files.prepare(n); if (under.has(n) || under.size > 7) return false; under.add(n); const f = pieces.get(n);
    part(near.parts[f[1]], () => {}).then(b => { files.add(f, b); files.prepare(n); under.delete(n); files.ring(); }, async e => { if (e.gone) { if (walking) return onNews(GONE, 'old'); failed = e; return files.ring(); } console.warn(e.message); await wait(5000); under.delete(n); }); return false;
  };
  // the inside of a house: asked for when somebody comes near (inside.cpp)
  const rooms = new Map((index.sets.inside?.files || []).map(f => [f[0].replace(/^.*\/|\.pak$/g, ''), f])), needInside = async n => {
    let b = null; const f = rooms.get(n); if (f) try { b = (await part(index.sets.inside.parts[f[1]], () => {})).subarray(f[2], f[2] + f[3]); } catch (e) { if (e.gone) onNews(GONE, 'old'); console.warn(e.message); }
    const p = b ? Module._malloc(b.length) >>> 0 : 0; if (p) Module.HEAPU8.set(b, p); Module.ccall('on_inside', null, ['string', 'number', 'number'], [n, p, p ? b.length : 0]); if (p) Module._free(p); if (b) drop(b); short(true);
  };
  let light = null; const Module = await create({needInside, canvas, wasmBinary: wasm, print: t => console.log(t), printErr(t) { console.warn(t); if (/OUT OF GRAPHICS MEMORY/.test(t)) over(trouble('card', t)); }, onAbort(t) { over(trouble('memory', 'Aborted(' + (t ?? '') + ')')); }, has: n => pieces.has(n) ? piece(n) : files.has(n), file: n => files.file(n), taken: n => files.taken(n),
    // the light of another hour is brought when it is first asked for: true means that the engine has to wait (web_light)
    needLight: k => { const n = k ? index.later[tier][0] : sets[0]; if (have.has(n)) return false; light ||= (async () => { const mb = index.sets[n].parts.reduce((a, p) => a + p[1], 0); let got = 0; const say = m => { got += m; onNews(`The light of that hour is on its way, ${Math.round(got / 1e6)} of ${Math.round(mb / 1e6)} MB`, 'light'); }; try { say(0); await bring(n, say); await files.until('assets/light/*'); Module._web_light(k); onNews(''); setTimeout(short, 1500, true); } catch (e) { console.warn(e); onNews(e.gone ? GONE : 'The light of that hour could not be fetched.', e.gone && 'old'); } light = null; })(); return true; }});
  log.push(['engine', performance.now() - t0]); const box = canvas.getBoundingClientRect(), refused = Module._web_start(Math.max(16, Math.round(box.width || innerWidth)), Math.max(16, Math.round(box.height || innerHeight)), tier);
  if (!refused) gl = canvas.getContext('webgl2'); if (!refused && share < 1) Module._web_share?.(share); if (refused) throw Error(refused === -3 ? OLD : 'The graphics of this browser did not start (code ' + refused + '). Please close other tabs and load the page again, or try another browser.');
  for (let last = -1, was = '', came = ''; ;) {
    if (failed) throw failed; if (files.fault) throw files.fault; if (lost) throw lost;
    if (!entered) {      // in front of the door: not while something is typed, and nothing that would be drawn
      if (last >= 990) { onProgress('Everything is here', .97); await ((Module._web_ahead?.() ?? 100) < 100 ? wait(200) : files.news()); continue; }
      if (performance.now() - touched < 600) { await wait(120); continue; }
    }
    const t = performance.now(); let s; try { s = Module._web_step(); } catch (e) { if (gl?.isContextLost()) over(trouble('lost', 'context lost, ' + e.message)); throw lost || told(e); } const ms = performance.now() - t; if (s < 0) throw lost || (s === -6 ? trouble('card', 'OUT_OF_MEMORY at the start') : Error('The campus arrived damaged (code ' + s + '). Please load the page again.'));
    const w = Module.UTF8ToString(Module._web_words()); if (w !== was) { log.push([w, performance.now() - t0]); was = w; } words = got < total ? 'Downloading, ' + Math.round(got / 1e6) + ' of ' + Math.round(total / 1e6) + ' MB' : w; step = s; show(); const at = s < 990 ? 'world' : s < 998 ? 'programs' : 'picture'; if (at !== came) onStage(came = at); short(s >= 998); if (lost) throw lost; if (s >= 1000) break; if (ms > 1) Module.slowest = Math.max(Module.slowest || 0, ms);
    if (s === last && ms < 1.5) await Promise.race([files.news(), wait(60)]); else await breath(); last = s;
  }
  await all; if (lost) throw lost; walking = up = true; log.push(['in the world', performance.now() - t0]); Module.startLog = log; Module.tier = tier; Module.downloaded = total; Module.fetched = brought; onProgress('Welcome', 1);
  // what stands farther from the gate follows while one is walking already, then the recordings: nobody has to wait for them
  Module.whole = (async () => {
    for (let was = performance.now(), quick = 8; ;) {      // some milliseconds of work between two pictures; where pictures take long there is time for more
      if (bad) throw bad; if (files.fault) throw files.fault; if (lost) return; let s; const t = performance.now(); do { s = Module._web_more(); if (s < -1) throw Error('a part of the world arrived damaged (code ' + s + ')'); } while (s >= 0 && s < 1000 && performance.now() - t < quick);
      if (s >= 1000) break; if (s < 0) await Promise.race([files.news(), wait(500)]); else await wait(16); const now = performance.now(); if (now - askedAt > 5000) short(true); quick = Math.max(8, Math.min(60, (now - was) * .2)); was = now;
    }
    Module.startLog.push(['everything there', performance.now() - t0]); short(true);
  })().catch(e => { if (e.why || starved(e)) return over(told(e)); console.warn('The far parts are missing:', e.message); if (e.gone) onNews(GONE, 'old'); });
  Module.sound = Module.whole.then(() => bring('sound', () => {}, 3, patient)).then(() => files.until('assets/sound*')).then(() => Module._web_sound()).catch(e => console.warn('no sound:', e.message));
  if (await cache()) { const keep = new Set([beside(index.engine.wasm), ...Object.values(index.sets).flatMap(s => s.parts.flatMap(p => lies(p).map(f => f[0])))]); store.keys().then(k => { for (const q of k) if (!keep.has(q.url)) store.delete(q); }).catch(() => {}); }
  return Module;
}
