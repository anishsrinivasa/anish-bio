// Brings the engine and the cooked world (tools/web_bundle.py) to the page and starts it, step by step, so that the page stays alive and can show how far it is.
//   import {boot} from './loader.js';
//   const Module = await boot({canvas, tier, share, go, quiet, onProgress(text, fraction), onStage(name), onLost(error), onNews(text)});
// tier: 0 telephones, 1 ordinary computers, 2 strong ones; share: of the lines drawn at most, to begin with (web/tier.js finds both). What boot throws has a message for the player, and in `why` what kind of trouble it is:
//   'lost' the graphics card has let go of everything, 'card' it has no memory left, 'memory' the computer has none, 'kept' the browser keeps the card back for some minutes after it has let go twice, 'off' the browser has stopped using the card;
//   anything else would be the same with less detail. `raw`: the words as the program said them, for "Send what went wrong". onLost brings the same kinds of errors while one walks.
// Downloading begins at once. go: a promise that comes true when the player enters; until then the world is only put together while nobody types or points, and the first picture waits for it. onStage: 'download', 'world', 'programs', 'picture', for whoever writes down how far it came (web/tries.js). onNews(text, kind): while one walks. 'light': the light of another hour is on its way ('' without a kind when it has come); 'old': this version of the page is gone from the server.
// The engine lies beside this file, everything else at the address DATA of config.js. The list of it all (world.json) says for each part [name, bytes], and for some a third thing: a list of [name, bytes] when the part is cut into several files, or the place where it begins when it lies in a larger one.
import {guessTier, memoryOf} from './tier.js';
import {SPACE, WORLD, big, SHORT_DAY} from './config.js';
const here = new URL('.', import.meta.url), CACHE = SPACE.slice(0, -1), FEW = 5, MANY = 48, UNDERWAY = 8e6, TRIES = 6, STALL = 25000;
const wait = ms => new Promise(r => setTimeout(r, ms));
// lets the browser draw and listen; unlike a timer it is not held back in a window behind others
const breath = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

const OLD = 'Your device can’t support this game. Please try a newer phone or computer.';
const trouble = (why, raw = '') => Object.assign(Error({ lost: 'The graphics card stopped responding.', card: 'There is not enough free graphics memory for the campus.', memory: raw === 'Aborted()' /* the engine does not say why: mostly memory, but a file of another version looks the same */ ? 'The campus could not be loaded. Please reload the page. If that does not help, close other windows to free memory.' : 'There is not enough free memory for the campus.', kept: 'The browser has paused graphics for a few minutes after two failures. Please try again shortly.', off: 'The browser cannot use the graphics card. Please restart the browser. If that does not help, check that graphics acceleration is on in its settings.' }[why]), { why, raw: raw || why });
// What the engine and the browser throw when memory runs out: the engine stops at once when the browser gives it no more
const starved = e => /allocat|out of memory|enlarge memory|\bOOM\b|^Aborted\(|invalid array length|array size|not enough storage/i.test(e?.message || '');
export const told = e => e.why || e.raw ? e : starved(e) ? trouble('memory', e.message) : e.name === 'Error' ? e : Object.assign(Error('Something went wrong while loading the campus. Please try again.'), {raw: e.name + ': ' + e.message});      // the last: what no player can make anything of
// Some GLs take packed (ETC2) pictures without a word and put the smaller steps of a layered picture in the wrong place: the simulated iPhone's Safari draws the campus black and grey with them, and no error tells. So one block is sent the way the engine sends its sheets, into the second step of size, and read back; where it does not come back the page says the card has no ETC2, and the engine sends its pictures unpacked (four to eight times the memory, right colours)
function etcWrong(gl) {
  if (!gl.getExtension('WEBGL_compressed_texture_etc')) return false; const F = 0x9278 /* RGBA8 ETC2 EAC */, block = (r, g, b) => new Uint8Array([255, 0x1D, 0x92, 0x49, 0x24, 0x92, 0x49, 0x24, r << 3, g << 3, b << 3, 2, 0, 0, 0, 0]), sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const t = gl.createTexture(), p = gl.createProgram(), f = gl.createFramebuffer(), o = gl.createTexture(), px = new Uint8Array(4), four = new Uint8Array(64); for (let k = 0; k < 4; k++) four.set(block(31, 0, 0), k * 16);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 2, F, 8, 8, 2); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 8, 8, 1, F, four); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 1, 0, 0, 1, 4, 4, 1, F, block(0, 31, 0));
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp sampler2DArray;uniform sampler2DArray t;out vec4 o;void main(){o=texelFetch(t,ivec3(1,1,1),1);}')); gl.linkProgram(p); gl.useProgram(p);
  gl.bindTexture(gl.TEXTURE_2D, o); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o, 0); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(o); gl.deleteTexture(t); gl.deleteProgram(p);
  return !(px[0] < 16 && px[1] > 239 && px[2] < 16);      // green came back: right
}
function etcHide() { const P = WebGL2RenderingContext.prototype, e = P.getExtension, l = P.getSupportedExtensions, no = /^WEBGL_compressed_texture_etc$/; P.getExtension = function (n) { return no.test(n) ? null : e.call(this, n); }; P.getSupportedExtensions = function () { return (l.call(this) || []).filter(n => !no.test(n)); }; }
function check() {      // what it throws boot marks as `unfit`: the page says it at once, not only when somebody wants in
  const old = () => { const gl = document.createElement('canvas').getContext('webgl'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return gl; };
  const c = document.createElement('canvas'); let no = ''; c.addEventListener('webglcontextcreationerror', e => { no = e.statusMessage || ''; }); const gl = c.getContext('webgl2');
  if (!gl) throw typeof WebGL2RenderingContext === 'undefined' ? Error('This browser does not support WebGL 2. Please use a current version of Chrome, Edge, Firefox or Safari.') : /was blocked/i.test(no) ? trouble('kept', no) : old() ? Object.assign(Error(OLD), {raw: no || 'no WebGL 2'}) : trouble('off', no || 'no context');
  try { if (etcWrong(gl)) { etcHide(); console.info('This card draws packed (ETC2) pictures wrongly: they are sent unpacked.'); } } catch (e) {}      // a check that fails by itself changes nothing
  const good = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), size = gl.getParameter(gl.MAX_TEXTURE_SIZE); gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (!good) throw Error(OLD); if (size < 4096) throw Error(OLD);
  if (typeof DecompressionStream === 'undefined' || typeof OffscreenCanvas === 'undefined') throw Error('This browser is out of date. Please update it.');
}

let brought = 0;      // bytes that came over the net
// How much is on its way at a time: what this line brings in two seconds, by the best second there has been (what it brought lately would say less and less where less was asked for), 4 MB at least and UNDERWAY at most and until it is known
const flow = {at: 0, sum: 0, best: 0, most: UNDERWAY}, came = n => { const now = performance.now(); if (now - flow.at > 2000) flow.at = now, flow.sum = 0; flow.sum += n; const s = (now - flow.at) / 1000; if (s >= 1) flow.best = Math.max(flow.best, flow.sum / s), flow.most = Math.max(4e6, Math.min(UNDERWAY, flow.best * 2)), flow.at = now, flow.sum = 0; };
let store;      // what was downloaded before; names say what is in a file, so an entry never goes stale
async function cache() { if (store === undefined) { try { store = await caches.open(CACHE); } catch { store = null; } } return store; }
const GONE = 'The campus has been updated. Please reload the page.';
const gone = () => { store?.delete(beside('held')).catch(() => {}); return Object.assign(Error(GONE), {gone: true}); };      // perhaps the store has lost what its note says it has (known()): the next start looks for itself
async function piece(url, size, tick, held, key = url) {      // one file, or a stretch of one; key: under what address it is kept; held: a promise while something else goes before: what is not half here yet is broken off then and asked for again afterwards. Only to stop reading would not do: all files come over one connection, and what nobody takes out of it blocks it for the others too (measured: 196 s instead of 16)
  const c = await cache(), kept = c && await c.match(key).catch(() => null);
  if (kept) try { const b = new Uint8Array(await kept.arrayBuffer()); if (b.length === size) { tick(size); return b; } c.delete(key).catch(() => {}); } catch (e) { console.warn(url, e.message); c.delete(key).catch(() => {}); }      // what the disk cannot give back is fetched again, whatever the browser's words for it are: some sound like a lack of memory. If it is one, the same file has no room when it comes over the line either, and then it is told
  for (let n = 1; ; n++) {
    let got = 0; const stop = new AbortController(); let bell = 0; const awake = () => { clearTimeout(bell); bell = setTimeout(() => stop.abort(), STALL); }; try {      // a line that went dead without a word is given up after a while
      awake(); const r = await fetch(url, {cache: c ? 'no-store' : 'default', signal: stop.signal, priority: 'low'}); if (r.status === 404) throw gone(); if (!r.ok) throw Error('answer ' + r.status);
      const b = new Uint8Array(size), rd = r.body.getReader(); for (;;) { if (held?.() && got < size / 2) throw Object.assign(Error('later'), {later: held()}); const {done, value} = await rd.read(); awake(); if (done) break; if (got + value.length > size) throw Error('too long'); b.set(value, got); got += value.length; came(value.length); tick(value.length); }
      if (got !== size) throw Error('incomplete'); brought += size; if (c) c.put(key, new Response(b, {headers: {'content-type': 'application/octet-stream'}})).catch(() => {}); return b;
    } catch (e) { tick(-got); if (e.later) { stop.abort(); await e.later; n--; continue; } if (e.gone) throw e; if (starved(e)) throw told(e); if (n === TRIES) { console.warn(url, e.message); throw Error('The download was interrupted. Please check your connection and try again.'); } } finally { clearTimeout(bell); }
    await wait(400 * 2 ** (n - 1));
  }
}
// The same in a helper of its own (loader-line.js), for what comes while somebody walks: there each copy in the page's thread is a late picture. Without the helper it is done here
let carrier; const carried = new Map(); let carries = 0;
function line2() {
  if (carrier === undefined) try { carrier = new Worker(new URL('loader-line.js', here)); carrier.onmessage = e => carried.get(e.data.id)?.(e.data); carrier.onerror = e => { console.warn('loader-line:', e.message); carrier = null; for (const f of [...carried.values()]) f({fault: true}); }; } catch { carrier = null; }
  return carrier;
}
const carry = (m, give, each) => new Promise(yes => { const id = ++carries; carried.set(id, d => { if (d.got !== undefined) return each?.(d.got, id); carried.delete(id); yes(d); }); carrier.postMessage({...m, id}, give); });
async function far(url, size, tick, held, key = url) {
  for (;;) {
    if (!line2()) return piece(url, size, tick, held, key); let got = 0; const d = await carry({url, size, cache: CACHE, key}, [], (n, id) => { got += n; tick(n); if (held?.() && got < size / 2) carrier.postMessage({id, stop: 1}); });
    if (d.b) { if (d.net) brought += size; return d.b; } tick(-got); if (d.gone) throw gone(); if (d.stopped) { await held?.(); continue; } if (d.fault) continue; if (starved({message: d.error})) throw told(Error(d.error)); throw Error('The download was interrupted. Please check your connection and try again.');
  }
}
const lies = ([name, size, how, own], at = big) => Array.isArray(how) ? how.map(([n, s]) => [at(n), s]) : how >= 0 ? [[at(name) + `?from=${how}&size=${size}`, size, own && at(own)]] : [[at(name), size]];      // where a part of world.json lies: [address, bytes] of each of its files
// What the engine has asked for in vain, kind by kind in its own order: see `piece` in boot
export class Rows {
  constructor(bring) { this.bring = bring; this.rows = new Map(); this.pass = 0; this.open = false; this.next = 0; }
  static kind(n) { return /\/square(far|fine)/.test(n) ? 'far' : /\/square\d/.test(n) ? 'square' : /\/pack\d/.test(n) ? 'pack' : 'other'; }
  ask(n, then) {      // the first question after a pause begins a new pass, and what a row held before is forgotten: the engine knows better now what it wants
    if (!this.open) { this.open = true; this.pass++; queueMicrotask(() => { this.open = false; then(); }); }
    const k = Rows.kind(n); let r = this.rows.get(k); if (!r) this.rows.set(k, r = {pass: 0, names: new Set(), at: 0}); if (r.pass !== this.pass && k !== 'far') r.names.clear(); /* a square farther off is not asked for again in the next steps (distant.cpp) */ r.pass = this.pass; r.at = performance.now(); r.names.add(n);
  }
  fill(has, room) {
    const all = [...this.rows.values()]; for (let idle = 0; idle < all.length && room();) {
      const r = all[this.next++ % all.length]; if (performance.now() - r.at > 3000) r.names.clear();      // asked for long ago and not since: somebody has walked on
      let got = false; for (const n of r.names) { r.names.delete(n); if (!has(n)) { this.bring(n); got = true; break; } } idle = got ? 0 : idle + 1;
    }
  }
}

// Whichever fits when its turn comes: in front of the door here, and once somebody walks in the helper
const BEYOND = [0,1,2,3,4,5,6,7,8,9,14,16,24,26,65,66,68,69,70,92,93,94,95,96,120,121,122,146,147,172,173,174,175,176,177,178,179,180,195,196,197,198,199,200,201,202,203,204,205,206,208,209,214,215,216,217,219,221,222,223,224,225,226,227,228,229,230,231,232,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,272,273,274,275,276,277,278,279,280,281,282,298,299,300,301,302,303,304,305,306,307,308,316,324,325,326,327,328,329,330,331,332,333,334,342,351,352,353,354,355,356,357,358,359,377,378,380,381,382,383,384,385,399,406,407,408,409,410,411,412,413,425,426,432,433,437,438,439,440,455,458,459,460,463,476,484,485,510,511,512,536,537,538];
const fits = (...a) => (fits.walks ? far : piece)(...a);

// What is wanted before one enters stands in one line, each part with its turn (the lower the sooner), so that nothing halts between two sets. Most of its files are small, and one that has to wait for an answer keeps no other waiting:
// so many as MANY are asked for at a time while fewer than UNDERWAY bytes of them are still to come, but always FEW, or large files would leave a quick line idle
const MUST = 5, LIST = 21, REST = 21.5, LATER = 22, LAST = 22.5, NEARBY = 64;      // turns in the line. MUST: the engine misses it while the door is shut; LIST: the cook's list of the first picture; REST: other pieces near by; LATER: from this turn on it is for after the door; LAST: and gives way to what is missing close by; NEARBY: so many pieces that the engine asks for are on their way at a time
const tag = p => p[2] >= 0 ? p[0] + '@' + p[2] : p[0];      // several parts may lie in one file
export class Line {
  constructor() { this.q = []; this.n = 0; this.bytes = 0; this.few = FEW; this.asked = new Map(); this.live = new Set(); this.gate = null; this.hushed = this.yields = false; }      // yields: while something close by is on its way (near in boot) what is for later goes one by one: it slows down but never stops, or whoever walks on and on had no far city
  take(size, turn, name, job) { return new Promise((yes, no) => { this.q.push({size, turn, name, job, yes, no}); this.go(); }); }
  go() {
    while (this.q.length && (this.gate && this.q.some(e => e.turn < 0) || this.n < this.few || this.n < MANY && this.bytes < flow.most)) {
      let k = 0; for (let i = 1; i < this.q.length; i++) if (this.q[i].turn < this.q[k].turn) k = i; if (this.q[k].turn >= LATER && (this.hushed || this.yields && this.q[k].turn >= LAST && this.n)) return; const [e] = this.q.splice(k, 1); let left = e.size; this.n++; this.bytes += left; this.live.add(e);
      e.job(n => { left -= n; this.bytes -= n; }, () => e.turn < 0 ? null : this.gate).then(e.yes, e.no).finally(() => { this.n--; this.bytes -= left; this.live.delete(e); this.clear(); this.go(); });
    }
  }
  sooner(name, turn) { for (const e of this.q) if (e.name === name) e.turn = turn; }
  now(name) {      // somebody waits for this: it goes at once, and what is under way stands still until it is there
    const all = [...this.q, ...this.live].filter(e => e.name === name); if (!all.length) return; for (const e of all) e.turn = -1; if (!this.gate) { let open; this.gate = new Promise(r => open = r); this.gate.open = open; } this.go();
  }
  clear() { if (this.gate && ![...this.q, ...this.live].some(e => e.turn < 0)) { const g = this.gate; this.gate = null; g.open(); } }
  part(p, tick, turn, at, how = piece) {      // what has been asked for already (ahead) is not asked for again, but gets the turn that it is wanted in
    const was = this.asked.get(tag(p)); if (was) { this.asked.delete(tag(p)); this.sooner(tag(p), turn); tick(was.got); was.tick = tick; return was.all; }
    return part(p, tick, at, Object.assign((url, size, count, _, key) => this.take(size, turn, tag(p), (moved, held) => how(url, size, n => { moved(n); count(n); }, held, key)), {far: how === far}));
  }
  before(p, turn, at) { const e = {got: 0, tick: null}; e.all = this.part(p, n => { e.got += n; e.tick?.(n); }, turn, at); e.all.catch(() => {}); this.asked.set(tag(p), e); }
  settle() { this.q = this.q.filter(e => !this.asked.has(e.name)); this.asked.clear(); }      // what was asked for ahead and is not wanted after all
  stop() { this.q = []; this.clear(); }
}
async function part(p, tick, at, fetched = piece) {
  const got = await Promise.all(lies(p, at).map(([url, size, key]) => fetched(url, size, tick, null, key))); if (got.length === 1) return got[0];
  if (fetched.far && line2()) { const d = await carry({join: got, size: p[1]}, got.map(g => g.buffer)); if (d.b) return d.b; throw told(Error(d.error || 'out of memory')); }
  const b = new Uint8Array(p[1]); let o = 0; for (const g of got) { b.set(g, o); o += g.length; spent(g); } return b;
}
async function unpacked(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }

const spent = b => { try { b.buffer.transfer(0); } catch {} };      // its room is given back now and not when a collector of garbage comes by; where a browser does not know this, it is

// What the light of an hour is put together from (src/bounce.h: sunShares, sunCourse in src/moment.h): the sun's bounce from the places round where it stands, of 7 over the day in 3 seasons, each with its share, and the lamps when they burn. day: 1 is 1 January; hour as clocks in New York show it
const TURN = [-.92, -.62, -.31, 0, .31, .62, .92], RAD = Math.PI / 180, LAT = 40.8078 * RAD;
export function hourNeeds(day, hour) {
  const ut = hour + (day >= 67 && day < 305 ? 4 : 5), n = day - 1 + ut / 24, g = (357.05 + .9856 * n) * RAD, L = (279.89 + .985647 * n) * RAD, lam = L + (1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, eps = 23.436 * RAD, dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), near = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  const ha = near((ut - 12) / 12 * Math.PI + near(L - ra) - 73.9626 * RAD), up = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(ha)) / RAD, last = Math.acos(Math.max(-1, Math.min(1, -Math.tan(LAT) * Math.tan(dec)))), d = Math.max(0, Math.min(1.9999, dec / (23.4 * RAD) + 1)), t = ha / last;
  let j = 0; while (j < 5 && t > TURN[j + 1]) j++; const i = d | 0, a = d - i, b = Math.max(0, Math.min(1, (t - TURN[j]) / (TURN[j + 1] - TURN[j]))), suns = [];
  for (let k = 0; k < 4; k++) { const w = (k >> 1 ? a : 1 - a) * (k & 1 ? b : 1 - b); if (w > .0005) suns.push([(i + (k >> 1)) * 7 + j + (k & 1), w]); }
  const way = [...Array(21).keys()].map(k => [Math.abs((k / 7 | 0) - d) * 3 + Math.abs(k % 7 - j - b), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]);      // all of them, the nearest hours of this season first
  return {suns: suns.sort((x, y) => y[1] - x[1]), sun: up > -10, lamps: up < 3.5, way};      // below that nothing of the sun is left in the sky; lamps go on a little after sunset, earlier under cloud
}
function newYork(sec) {      // day of the year and hour there
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'}).formatToParts(new Date(sec * 1000)).map(q => [q.type, +q.value]));
  return [Math.min(365, Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 864e5) + 1), p.hour + p.minute / 60];
}

// The hour of the day that all share: src/campusday.cpp (hourOf, courseOf, hourAt), for the page has to know which light to bring before the engine runs. A day goes round in 1800 seconds, 720 of them dark
export function campusHour(sec, day) {
  const noon = day >= 67 && day < 305 ? 13 : 12, n = day - 1 + (noon + (noon === 13 ? 4 : 5)) / 24, g = (357.05 + .9856 * n) * RAD, L = (279.89 + .985647 * n) * RAD, lam = L + (1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, eps = 23.436 * RAD, dec = Math.asin(Math.sin(eps) * Math.sin(lam)), near = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), eot = near(L - Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)));
  const mid = noon - near((noon + (noon === 13 ? 4 : 5) - 12) / 12 * Math.PI + eot - 73.9626 * RAD) * 12 / Math.PI, half = el => Math.acos(Math.max(-1, Math.min(1, (Math.sin(el * RAD) - Math.sin(LAT) * Math.sin(dec)) / (Math.cos(LAT) * Math.cos(dec))))) * 12 / Math.PI, a = mid - half(-6), b = mid - half(6), c = mid + half(6), d = mid + half(-6), dawn = 720 * a / (a + 24 - d);
  const P = [0, dawn, dawn + 210, 870 + dawn, 1080 + dawn, 1800], H = [0, a, b, c, d, 24], s = [0, 1, 2, 3, 4].map(k => (H[k + 1] - H[k]) / (P[k + 1] - P[k])), v = [0, 1, 2, 3, 4, 5].map(k => { if (k % 5 === 0) return (s[0] + s[4]) / 2; const w0 = P[k + 1] - P[k], w1 = P[k] - P[k - 1], x = 2 * w0 + w1, y = w0 + 2 * w1; return (x + y) / (x / s[k - 1] + y / s[k]); });
  const p = (sec % 1800 + 1800) % 1800; let k = 0; while (k < 4 && p >= P[k + 1]) k++; const w = P[k + 1] - P[k], u = (p - P[k]) / w; return H[k] + u * u * (3 - 2 * u) * (H[k + 1] - H[k]) + u * (1 - u) * (1 - u) * v[k] * w - u * u * (1 - u) * v[k + 1] * w;
}
const MUCH = .02;      // a place of the sun with less than this share of the light is not worth fetching: the others stand in for it
export function dayNeeds(day, from = 0) { const out = []; for (let k = 0; k < 96; k++) { const q = hourNeeds(day, (from + k / 4) % 24); if (q.sun) for (const [n, w] of q.suns) if (w > MUCH && !out.includes(n)) out.push(n); } return out; }      // of the 21 those that the sun of this date comes by, in the order in which it does

const high = n => n.slice(0, -5) + 'h' + n.slice(-4);      // the picture of heights that goes with colours
// How many unpack beside the page: all the cores but one, three at most; on a computer (many) that has eight cores and more, half of them, five at most. A telephone has eight cores as well, but neither the memory nor the cooling
export function helpersFor(many, cores = navigator.hardwareConcurrency || 2, memory = memoryOf()) { return many && cores >= 8 && memory > 4 ? Math.min(5, cores >> 1) : Math.max(1, Math.min(3, cores - 1)); }
// Files by name. They lie here as they came; when the engine will want one it is unpacked by a worker, and let go of once it has been read.
class Files {
  constructor() { this.raw = new Map(); this.open = new Map(); this.asked = new Set(); this.jobs = new Map(); this.ids = 0; this.workers = []; this.fault = null; this.bells = []; this.waiting = [] /* what no helper has begun with */; this.recipes = null; this.module = null; this.coming = new Set(); this.half = new Map() /* large files come in several parts: those of which some are here */; this.users = new Map() /* how many files lie in what was downloaded together */; }
  start(n = helpersFor(this.many)) { for (let k = 0; k < n; k++) { const w = new Worker(new URL('loader-worker.js', here)); w.load = 0; w.onmessage = e => { w.load -= e.data.id === w.grain ? 2 : 1; if (e.data.id === w.grain) w.grain = 0; this.done(e.data); this.hand(); }; if (this.module) w.postMessage({press: this.module}); w.onerror = e => { if (e.message) return this.stop(e.message); this.fault ||= Error('The download was interrupted. Please check your connection and reload the page.'); this.ring(); };      // no words: it never came
    this.workers.push(w); } }
  // Pictures are unpacked as soon as they are there, in the order in which the engine will read them, and not only when it is seven steps before them: the helpers stood idle while the files came, and then everything was wanted at once. Only what a helper without work can take, so that a part of the world never stands behind a row of pictures, and only so many bytes of finished ones lie about
  early(names, most) {
    const at = n => { if (n.endsWith('.blk')) return 8; const c = n.endsWith('_c.jpg') ? 0 : 1, who = n.includes('/person/cast/') ? 1 : n.includes('/person/') ? 0 : -1; return who >= 0 ? who + 2 * c : /\/textures\/\d/.test(n) ? 4 + c : n.includes('/textures/leaf') ? 6 : 7; };
    this.row = names.map((n, k) => [at(n), k, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); this.most = most; this.lie = new Map(); this.held = 0; this.ahead();
  }
  ahead() {
    if (!this.row || !this.recipes) return; this.hand(); /* what has been asked for, and the sheets, go before: they are sure to be wanted, and left to the end everything waited for them */ for (let k = 0; k < this.row.length && this.held < this.most && !this.waiting.some(j => !j.late) && this.workers.some(w => !w.load);) {
      const n = this.row[k]; if (this.open.has(n) || this.asked.has(n) || !this.raw.has(n) && !this.coming.has(n)) { this.row.splice(k, 1); continue; } if (!this.raw.has(n) || this.raw.get(n).more === undefined && !this.raw.get(n).cut) { k++; continue; }
      if (!this.prepare(n) && !this.asked.has(n)) { k++; continue; } this.row.splice(k, 1); this.lie.set(n, 4e6); this.held += 4e6; }      // so much until it is known
  }
  known(n, size) { if (!this.lie?.has(n)) return; this.held += size - this.lie.get(n); size ? this.lie.set(n, size) : this.lie.delete(n); }
  // The engine says which pictures become layers of what kind (web_press): a helper then finishes them (loader-worker.js), and makes the sheets of fine grain whenever it has nothing else to do
  tool(module) { this.module = module; if (!module) return this.stop('the helper: no module'); for (const w of this.workers) w.postMessage({press: module}); }      // what the helpers unpack and press with, as soon as it is there: before the engine, for the first blocks of the world may be waiting for it
  pressing(text, ready) {      // ready: where the finished sheets lie in the store, on computers
    const [head, ...lines] = text.trim().split('\n'), [size, bc, etc, grains] = head.split(' ').map(Number), all = new Map(), some = []; for (const l of lines) { const [kind, gloss, size, name] = l.split(' '), how = [+kind, +gloss, +size, bc, etc]; if (name.includes('*')) some.push([...name.split('*'), how]); else all.set(name, how); }
    this.recipes = n => all.get(n) || some.find(([a, b]) => n.startsWith(a) && n.endsWith(b) && !n.slice(a.length, n.length - b.length).includes('/') /* a star passes no folder: the heads of passers-by lie in one below */)?.[2] || null;
    for (const k of [2, 6, 4, ...Array(grains).keys()].filter((k, i, a) => k < grains && a.indexOf(k) === i)) { /* the longest first */ this.coming.add(`gen/${k}_c`).add(`gen/${k}_n`); const id = ++this.ids; this.jobs.set(id, 'gen/' + k); this.waiting.push({late: true, m: {id, kind: 9, bytes: new Uint8Array([k]), how: [0, 0, size, bc, etc], memo: ready && [CACHE, `${ready}${size}-${bc}-${etc}-${k}`]}, give: []}); } this.hand();
  }
  hand() {      // two things for each helper, for a picture is unpacked beside it as well, or one sheet
    for (;;) { let k = this.waiting.findIndex(j => !j.late); const sheet = k < 0; if (sheet) k = 0; const w = this.workers.reduce((a, b) => !a || b.load < a.load ? b : a, null); if (!this.waiting.length || !w || w.load > (sheet ? 0 : 1) || sheet && this.workers.length > 1 && this.row?.length && this.workers.filter(w => w.grain).length > this.workers.length - 2) return; /* sheets take seconds: one helper stays free of them for the blocks of the world and for pictures, as long as there are any to unpack */ const [j] = this.waiting.splice(k, 1); w.load += sheet ? 2 : 1; if (sheet) w.grain = j.m.id; w.postMessage(j.m, j.give); }
  }
  sheet(path, out, slopes) { for (const [n, b] of [['_c', out], ['_n', slopes]]) { this.coming.delete(path + n); if (b) this.open.set(path + n, b); } this.ring(); if (this.quiet && !this.jobs.size) this.rest(); }      // without one the engine makes it itself
  stop(text) { this.fault = starved({message: text.replace(/^.*?: /, '')}) ? trouble('memory', text) : Object.assign(Error('Your device can’t support this game. If it is a recent one, please reload the page.'), {raw: text}); this.ring(); }
  ring() { this.ahead(); const b = this.bells; this.bells = []; for (const r of b) r(); }
  news() { return new Promise(r => this.bells.push(r)); }      // until something has come in or been unpacked
  rest() { this.quiet = true; if (!this.jobs.size) { for (const w of this.workers) { w.onmessage = () => w.terminate(); w.postMessage({end: true}); } this.workers = []; } }      // everything has come: the helpers go, and one is there again when something is wanted
  uses(b) { this.users.set(b.buffer, (this.users.get(b.buffer) || 0) + 1); }
  add([path, , at, size, kind, , keep, second, cut], bytes, part) {      // part: which of those of its set
    if (cut) { let h = this.half.get(path); if (!h) this.half.set(path, h = cut.map(() => null)); cut.forEach(([p, at, size], k) => { if (p === part && !h[k]) h[k] = bytes.subarray(at, at + size), this.uses(bytes); }); if (h.includes(null)) return; this.half.delete(path); this.drop(path); this.raw.set(path, {kind, keep, cut: h}); this.names = null; this.coming.delete(path); return; }
    this.drop(path); this.uses(bytes); this.raw.set(path, {kind, keep, bytes: bytes.subarray(at, at + size), more: second ? bytes.subarray(second[0], second[0] + second[1]) : null}); this.names = null; this.coming.delete(path); }
  done({id, out, slopes, error}) { const path = this.jobs.get(id); this.jobs.delete(id); this.asked.delete(path); if (path?.startsWith('gen/')) return this.sheet(path, out, slopes); if (error) return this.stop(path + ': ' + error); if (this.raw.has(path)) this.open.set(path, out), this.known(path, out.byteLength || 1); else spent(out); if (this.recipes?.(path)?.[0] === 0) this.drop(high(path)); this.ring(); if (this.quiet && !this.jobs.size && this.workers.length > 1) this.rest(); }
  prepare(path) {      // true: it can be read
    if (this.open.has(path)) return true; const f = this.raw.get(path); if (!f) return false; if (!f.kind) return true; if (this.asked.has(path)) return false; const how = f.kind > 1 && this.recipes?.(path) || null; if (!how && f.kind > 1 && path.endsWith('_h.jpg') && this.recipes?.(path.slice(0, -5) + 'c.jpg')) return true; /* goes with its colours */ if (how?.[0] === 0 && this.coming.has(high(path))) return false; this.asked.add(path); const id = ++this.ids; this.jobs.set(id, path); if (!this.workers.length) this.start(1);
    if (f.cut) { const alone = !f.keep && f.cut.every(b => this.users.get(b.buffer) === 1), bytes = alone ? f.cut : f.cut.map(b => b.slice()); this.waiting.push({m: {id, kind: f.kind, bytes}, give: bytes.map(b => b.buffer)}); this.hand(); return false; }
    const alone = !f.keep && !f.more && this.users.get(f.bytes.buffer) === 1, bytes = alone ? f.bytes : f.bytes.slice(), more = f.more && f.more.slice(), h = how?.[0] === 0 && this.raw.get(high(path))?.bytes.slice(), all = [bytes, more, h].filter(Boolean); this.waiting.push({m: {id, kind: f.kind, bytes, more, high: h || null, how}, give: all.map(b => b.buffer)}); this.hand(); return false;
  }
  has(list) {      // are all of them here, and unpacked? What is on its way is waited for, for what is not in the bundle nobody waits
    let all = true; for (const n of list.split(',')) {
      if (n.endsWith('*')) { const p = n.slice(0, -1); for (const q of this.coming) if (q.startsWith(p)) all = false; this.names ||= [...this.raw.keys()]; for (const q of this.names) if (q.startsWith(p)) all = this.prepare(q) && all; }
      else if (this.raw.has(n)) all = this.prepare(n) && all; else if (this.coming.has(n)) all = false;
    } return all;
  }
  async until(list) { while (!this.has(list)) { if (this.fault) throw this.fault; await this.news(); } }
  file(n) { const o = this.open.get(n); if (o) return o; const f = this.raw.get(n); return f && !f.kind ? f.bytes : null; }
  shut(n) { this.known(n, 0); const o = this.open.get(n); if (o) this.open.delete(n), spent(o); }
  drop(n) { this.shut(n); const f = this.raw.get(n); if (!f) return; this.raw.delete(n); this.names = null; for (const q of f.cut || [f.bytes]) { const b = q.buffer, k = this.users.get(b) - 1; if (k > 0) this.users.set(b, k); else { this.users.delete(b); spent(q); } } }
  forget(list) { for (const [n] of list) this.drop(n); }
  taken(n) { const f = this.raw.get(n); if (!f) this.shut(n); else if (!f.keep) this.drop(n); else if (f && f.keep === 1) this.shut(n); }
}

// A block that is packed in another way has another name, though it is the same block. `was` of a set tells where its files lay before (tools/web_bundle.py, WAS): what the store still holds of that is taken from there, and nobody fetches the same world twice
const beside = n => new URL(n, here).href, sum = index => index.sets.first?.parts[0]?.[0] + Object.values(index.sets).reduce((a, s) => a + s.parts.length, 0);
async function known(index) {
  const sets = Object.values(index.sets).filter(s => s.was); if (!sets.length || !await cache()) return index; const note = beside('held'); let have, told = null;
  try {      // to read all names in the store takes a second and more: what it found is noted there, and holds for as long as the list of the world is the same
    told = await store.match(note).then(r => r?.json()); if (told?.of !== WORLD || told.sum !== sum(index)) { const all = new Set((await store.keys()).map(q => q.url)); told = {of: WORLD, sum: sum(index), names: sets.flatMap(s => s.was.parts.flatMap(p => lies(p).map(([url, , own]) => own || url))).filter(n => all.has(n))}; if (told.names.length) for (const s of sets) for (const p of s.parts) for (const [url, , own] of lies(p)) if (all.has(own || url)) told.names.push(own || url); store.put(note, new Response(JSON.stringify(told))).catch(() => {}); }
    if (!told.names.length) return index; have = new Set(told.names);
  } catch { return index; }
  for (const s of sets) {
    const here = parts => parts.map(p => lies(p).every(([url, , own]) => have.has(own || url))), old = here(s.was.parts), now = here(s.parts), use = new Map(); for (const f of s.was.files) if (partsOf(f).every(k => old[k])) use.set(f[0], f);
    if (use.size) { const parts = [], at = new Map(), put = (p, side) => { const id = side + p[0]; if (!at.has(id)) at.set(id, parts.push(p) - 1); return at.get(id); };
      s.files = s.files.map(f => { const o = partsOf(f).every(k => now[k]) ? null : use.get(f[0]), from = o ? s.was.parts : s.parts, g = [...o || f]; g[1] = put(from[g[1]], o ? 1 : 0); if (g[8]) g[8] = g[8].map(([k, at, size]) => [put(from[k], o ? 1 : 0), at, size]); return g; }); s.parts = parts; }
    delete s.was; }
  return index;
}
// The list of it all, and what a device needs in any case: begun while start.js still finds out how much this one can be asked to draw, half a second at a first visit. tiers: those that it may come to
const list = async () => { const r = await fetch(big(WORLD), {cache: WORLD === 'world.json' ? 'no-cache' : 'default'}).catch(() => null); const index = r?.ok ? await r.json().catch(() => null) : null; return {status: r?.status, index: index && await known(index)}; };
let early = null, booted = false;
export function ahead(tiers) {
  if (booted) return; const line = new Line(); early ||= {line, list: list().then(l => {
    const T = tiers.map(t => l.index?.tiers[t]).filter(Boolean); if (!T.length) return l; line.before([l.index.engine.wasm, l.index.engine.size], 0, beside); if (l.index.engine.press) line.before(l.index.engine.press, 0, beside); let turn = 1;
    for (const s of T[0]) if (T.every(t => t.includes(s))) { for (const p of l.index.sets[s].parts) line.before(p, turn); turn++; } return l; })};
}

const partsOf = f => f[8] ? f[8].map(q => q[0]) : [f[1]], bins = s => s.files.reduce((a, f) => { for (const k of partsOf(f)) (a[k] ||= []).push(f); return a; }, []);      // in which parts of its set a file lies; which files have something in each part
// What the first picture shows goes by the season: for each file one sign for each of the dates in index.days. A day between two of them needs what either needs
export function gateOf(index, tier, day) { const D = index.days || [0]; let j = 0; while (j + 1 < D.length && D[j + 1] <= day) j++; return (index.gate?.[tier] || []).filter(q => typeof q === 'string' || q[1].slice(j, j + 2).includes('1')).map(q => typeof q === 'string' ? q : q[0]); }

export async function boot({canvas, tier, share = 1, hand = 0 /* 1 a telephone, 2 a quick one, 3 a strong computer, 4 a quick telephone without the crowd (quality.cpp: inHand) */, go = null, quiet = () => false, onProgress: tell = () => {}, onStage = () => {}, onLost = () => {}, onNews = () => {}}) {
  let most = 0; const onProgress = (words, part) => tell(words, most = Math.max(most, part || 0));      // never back: a download that begins anew takes its bytes out of the sum again
  const asked = performance.now(); tier ??= guessTier()?.tier ?? 1; onStage('download'); for (const end = performance.now() + 15e4; ;) try { check(); break; } catch (e) { if (e.why !== 'kept' || performance.now() > end) throw Object.assign(e, {unfit: true}); onProgress('Waiting up to two minutes for the graphics card', 0); await wait(3000); } onProgress('Connecting', 0);
  booted = true; const begun = early, line = begun?.line || new Line(); early = null; let index = null; for (let n = 1; !index; n++) { const r = await (n === 1 && begun?.list || list()); index = r.index; if (!index && n === TRIES - 2) throw Error(r.status === 404 ? GONE : 'The campus could not be downloaded. Please check your connection and try again.'); if (!index) await wait(400 * 2 ** (n - 1)); }
  if (navigator.userActivation?.hasBeenActive) try { new AudioContext().close(); } catch { /* no sound here */ }      // the first one wakes the browser's sound up, which takes a moment: behind the loading picture and not while one walks
  const files = new Files(), have = new Set(), t0 = performance.now(), log = [], tenth = x => Math.round(x * 10) / 10, stages = {index: tenth((t0 - asked) / 1000), net: null, world: null, programs: null, enter: null, seen: null, grass: null, skyline: null, all: null, long: null, fetched: null, kept: null}, reached = k => { stages[k] ??= tenth((performance.now() - asked) / 1000); };      // seconds since boot was called, null: not known (docs/START_STAGES.md)
  tier = Math.max(0, Math.min(2, tier | 0)); if (!index.tiers[tier]) { const all = Object.keys(index.tiers).map(Number); tier = Math.max(...all.filter(t => t < tier)); if (tier < 0) tier = Math.min(...all); }
  // the light by the clock: before one enters only what the present hour cannot do without (five sixths of the sun's bounce, the lamps in coarse cells); the rest follows while one walks
  const at = +new URLSearchParams(location.search).get('at') || 0, hours = index.hour?.[tier], pace = at ? +new URLSearchParams(location.search).get('pace') || 0 : 1, clock = (wait = 0) => at ? at + pace * (performance.now() - t0) / 1000 + pace * wait : Date.now() / 1000 + wait, campus = wait => { const t = clock(wait), [day, hour] = newYork(t); return [day, SHORT_DAY ? campusHour(t, day) : hour]; }, now = hourNeeds(...campus(pace && SHORT_DAY ? 45 : 0)), first = [];      // the clock runs on while the world is loaded, about an hour in 75 seconds
  if (hours && now.sun) { let sum = 0; for (const [k, w] of now.suns) if (sum < .83) { first.push(k); sum += w; } }      // ?at=SECONDS since 1970: the shared day stands still there, for tests and pictures; ?pace=1 lets it run from there as always, ?pace=10 ten times as fast
  const sets = [...index.tiers[tier], ...hours && now.lamps ? hours.lamps.slice(0, 1) : []], sunPart = k => index.sets[hours.suns].parts[index.sets[hours.suns].files[k][1]], near = index.sets['near' + tier], pieces = new Map(near.files.map(f => [f[0], f])), spared = new Map((index.gate?.[tier] || []).filter(q => q[3] !== undefined).map(q => [q[0], q[3]])) /* what nobody sees from where one comes in: the door does not wait for it, and it comes first of all that comes afterwards */, round = gateOf(index, tier, campus(0)[0]).filter(n => pieces.has(n)), gate = round.filter(n => !spared.has(n)), hidden = round.filter(n => spared.has(n)).sort((a, b) => spared.get(b) - spared.get(a)), under = new Set(), onWay = new Set(round),
    total = index.engine.size + (index.engine.press?.[1] || 0) + [...sets.flatMap(s => index.sets[s].parts), ...first.map(sunPart), ...gate.flatMap(n => partsOf(pieces.get(n)).map(k => near.parts[k]))].reduce((a, p) => a + p[1], 0);      // gate: what of the squares and things in full the first picture shows; the cook has listed it
  let got = 0, step = 0, words = 'Downloading', failed = null, lost = null; const show = () => onProgress(words, Math.min(.999, .62 * got / total + .38 * step / 1000)), tick = n => { got += n; still(); show(); };
  let entered = !go, held = false, walking = false, touched = 0, finger = false;      // held: in front of the door there is nothing more to put in for the first picture
  // Until the first picture is complete nothing begins that is for afterwards, or the line is shared with it; unless what comes, comes out of the store. That is asked again and again: whoever enters in the first second has brought next to nothing yet
  const still = () => { if (walking) return; const was = line.hushed; line.hushed = (entered || !held) && brought > .1 * got; if (was && !line.hushed) line.go(); };
  // the end of it, whatever ends it: while it starts boot throws it, later onLost tells it, and only the first counts
  let up = false; const over = e => { if (lost) return; lost = e; files.ring(); if (up) onLost(e); }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); over(trouble('lost', 'context lost' + (e.statusMessage ? ': ' + e.statusMessage : ''))); });
  // A card without memory left goes on without a word and draws what it has; only getError tells, and that makes the page wait for the card. So it is asked now and then while the world is put together, not in every step, and not while one walks
  // And the question waits for everything that the card's process has been given, programs that it makes for seconds among it: so a mark is set first, and the question put only once the card says that it has come so far
  let gl = null, askedAt = 0, mark = null; const short = always => { const now = performance.now(); if (lost || !gl || !always && now - askedAt < 700) return; if (!always && gl.fenceSync) { if (!mark) { mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return; } if (now - askedAt < 20000 && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) return; } if (mark) gl.deleteSync(mark), mark = null; for (let k = 0, e; k < 8 && (e = gl.getError()); k++) if (e === gl.OUT_OF_MEMORY) over(trouble('card', 'OUT_OF_MEMORY')); askedAt = performance.now(); };
  const aside = Object.assign((url, size, count) => far(url, size, count), {far: true}), quietly = (p, count) => part(p, count, undefined, aside), queued = (turn, how) => (p, count) => line.part(p, count, turn, undefined, how), patient = async (p, count, get = quietly) => { for (let k = 0; line.yields && get === quietly && k < 40; k++) await wait(250); for (;;) try { return await get(p, count); } catch (e) { if (e.gone || e.why) throw e; await wait(8000); } };      // what comes while one is walking has time: a tunnel or a lift must not leave a hole in the campus for good
  const bring = async (name, count, lanes, get = part) => { const s = index.sets[name], bin = bins(s); let next = 0; const one = async () => { while (next < s.parts.length && !failed) { const k = next++, b = await get(s.parts[k], count); for (const f of bin[k] || []) files.add(f, b, k); files.ring(); } }; await Promise.all(Array.from({length: Math.min(lanes, s.parts.length)}, one)); have.add(name); };
  const brings = new Map(), once = (name, f) => { if (have.has(name)) return Promise.resolve(); let p = brings.get(name); if (!p) { p = f().then(() => { have.add(name); brings.delete(name); }, e => { brings.delete(name); throw e; }); brings.set(name, p); } return p; };
  const sun = (k, count, get = part) => once('sun' + k, async () => { const b = await get(sunPart(k), count); files.add(index.sets[hours.suns].files[k], b); files.ring(); }), lamps = (n, count, get = part) => once(n, () => bring(n, count, 2, get));
  if (go) { const busy = e => { touched = performance.now(); if (e.type === 'pointerdown') finger = true; else if (e.type === 'pointerup' || e.type === 'pointercancel') finger = false; }, on = ['keydown', 'input', 'pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'wheel', 'touchmove']; for (const e of on) addEventListener(e, busy, {capture: true, passive: true}); go.then(() => { entered = true; reached('enter'); line.hushed = brought > .1 * got; /* somebody waits now, and not everything lies in the store */ for (const e of on) removeEventListener(e, busy, {capture: true}); files.ring(); }); }
  const ask = canvas.getContext; canvas.getContext = (kind, how) => ask.call(canvas, kind, {...how, powerPreference: 'high-performance'});      // a computer with two graphics cards gives the lesser one otherwise
  for (const s of [...sets, 'more' + tier, 'sound']) for (const f of index.sets[s].files) files.coming.add(f[0]); for (const k of first) files.coming.add(index.sets[hours.suns].files[k][0]); files.many = tier > 0; files.start(); const helps = index.engine.press ? line.part(index.engine.press, tick, 0, beside).then(unpacked).then(b => WebAssembly.compile(b)).catch(e => { console.warn('helpers:', e.message); return null; }) : null; if (helps) helps.then(m => { if (m || !failed && sets.some(s => index.sets[s].files.some(f => f[4] === 10 || f[4] === 11))) files.tool(m); }); const engine = line.part([index.engine.wasm, index.engine.size], tick, 0, beside); engine.catch(() => {});
  const all = Promise.all([...sets.map((s, k) => bring(s, tick, Infinity, queued(1 + k))), ...first.map(k => sun(k, tick, queued(20)))]).then(() => { log.push(['last byte', performance.now() - t0]); reached('net'); files.ring(); }, e => { failed = e; line.stop(); files.ring(); });
  // The list of the first picture is only a guess of the cook's for one hour of one day: it is brought ahead, but it is the engine that says what the door waits for (piece). What fails here is asked for once more there
  // The squares farther off that show from the gate, in every season and on every tier the same: the worlds cooked up to 28 December do not have them on their list, and the door waited for 166 files one after the other
  const beyond = (index.days || index.gate?.far ? [] : BEYOND).map(k => `cooked/squarefar${String(k).padStart(3, '0')}.blk`).filter(n => pieces.has(n) && !onWay.has(n)); for (const n of beyond) onWay.add(n);
  for (const n of [...beyond, ...gate, ...hidden]) { const f = pieces.get(n), turn = spared.has(n) ? LATER : LIST; Promise.all(partsOf(f).map(async k => files.add(f, await queued(turn, fits)(near.parts[k], turn < LATER ? tick : () => {}), k))).then(() => { onWay.delete(n); files.ring(); }, e => { onWay.delete(n); if (e.gone && !walking) failed = e; files.ring(); }); }
  // and behind the pictures, on computers, what the engine takes next, where it was packed the tight way: it stood there and waited for the grass
  const next10 = tier ? ['grass', 'walkring', 'horizon', 'copies0', 'copies1', 'copies2', 'copies3'].map(n => `cooked/${n}.blk`).filter(n => index.sets['more' + tier].files.some(f => f[0] === n && f[4] >= 10)) : [];
  files.early(sets.flatMap(s => index.sets[s].files).filter(f => (f[4] === 2 || f[4] === 4) && !f[8] && !f[0].endsWith('_h.jpg')).map(f => f[0]).concat(next10), tier ? 12e7 : 3e7);
  line.settle();
  // While Module.hush is a promise that has not come true, what is only wanted later (sounds, the light of other hours) stays away: check.js measures then
  const hush = async () => { while (Module.hush) { const h = Module.hush; await h; if (Module.hush === h) Module.hush = null; } };
  let bad = null; all.then(() => { if (failed) return; line.few = 3; const more = index.sets['more' + tier], ring = more.files.find(f => f[0].endsWith('/walkring.blk')), upTo = ring ? Math.max(...partsOf(ring)) : -1; /* the ground round the first one shows from the gate: it waits for nothing */ return bring('more' + tier, () => {}, Infinity, (p, count) => patient(p, count, queued(more.parts.indexOf(p) <= upTo ? LATER : LAST, far))); }).catch(e => { bad = e; files.ring(); });      // what stands farther from the gate, already while the player is still choosing his name
  const [packed, {default: create}] = await Promise.all([engine, import(beside(index.engine.js))]).catch(e => { throw /import|module/i.test(e.message) ? Error('The download was interrupted. Please check your connection and try again.') : e; }), wasm = index.engine.packed ? await unpacked(packed) : packed;
  // squares and things in full, each in a file of its own, are brought when the engine asks for them (nearby.cpp); true: it can be read
  // The engine asks for all that it misses in every step, the most needed first of each kind: the squares, then the packs of things, and the squares farther off. So each kind has a row of its own and they take turns, or hundreds of squares keep every place, and the one pack that the door waits for never gets one (measured: 29 s for 225 KB).
  // The rows are looked at when the engine's step is through, and again whenever something has come. Before one is in, as many are under way as the line takes, and what comes after the door begins nothing new; while one walks five, so that nothing else has to wait (it was to be eight, but five it has always been, and with eight more pictures came late)
  const rows = new Rows(n => { const b = partsOf(pieces.get(n)).reduce((a, k) => a + near.parts[k][1], 0); under.add(n); weight += b; fetchPiece(n).finally(() => { weight -= b; fill(); }); return b; }), fill = () => rows.fill(n => files.raw.has(n) || under.has(n) || onWay.has(n), () => under.size < (walking ? 5 : NEARBY) && (weight < flow.most || under.size < FEW)); let weight = 0;
  const musts = new Set();      // what the door has waited for, for tests: engine.musts
  // What the door waits for overtakes what was asked for earlier, also where it has stood in the line for something less since before the door; the maps of a wet day are waited for as well, and are known long before
  const presses = n => !walking && (Module.door || Rows.kind(n) === 'other');
  const piece = n => { if (Module.door) musts.add(n); if (files.raw.has(n)) return files.prepare(n); if (onWay.has(n) || under.has(n)) { if (presses(n)) for (const k of partsOf(pieces.get(n))) line.sooner(tag(near.parts[k]), MUST); } else rows.ask(n, fill); return false; }, fetchPiece = n => { const f = pieces.get(n);
    return Promise.all(partsOf(f).map(async k => files.add(f, await (walking ? quietly : queued(presses(n) ? MUST : REST, fits))(near.parts[k], () => {}), k))).then(() => { files.prepare(n); under.delete(n); files.ring(); }, async e => { if (e.gone) { if (walking) return onNews(GONE, 'old'); failed = e; return files.ring(); } console.warn(e.message); await wait(5000); under.delete(n); });
  };
  // heads of passers-by (face.cpp), all files of one in one part: 'head ama' is there when all of them are unpacked
  const heads = index.sets['heads' + tier], headsOn = new Set(), head = n => {
    const k = heads ? heads.parts.findIndex((p, k) => heads.files.find(f => f[1] === k)?.[0].endsWith('/' + n + '.first')) : -1; if (k < 0) return false; const mine = heads.files.filter(f => f[1] === k); if (files.raw.has(mine[0][0])) return mine.map(f => files.prepare(f[0])).every(x => x);
    if (!headsOn.has(n)) { headsOn.add(n); patient(heads.parts[k], () => {}).then(b => { for (const f of mine) files.add(f, b); files.ring(); }, e => { if (e.gone) onNews(GONE, 'old'); console.warn('head', n, e.message); }); } return false;
  };
  // the inside of a house: asked for when somebody comes near (inside.cpp)
  const rooms = new Map((index.sets.inside?.files || []).map(f => [f[0].replace(/^.*\/|\.pak$/g, ''), f])), needInside = async n => {
    let b = null; const f = rooms.get(n); if (f) try { b = (await part(index.sets.inside.parts[f[1]], () => {})).subarray(f[2], f[2] + f[3]); } catch (e) { if (e.gone) onNews(GONE, 'old'); console.warn(e.message); }
    const p = b ? Module._malloc(b.length) >>> 0 : 0; if (p) Module.HEAPU8.set(b, p); Module.ccall('on_inside', null, ['string', 'number', 'number'], [n, p, p ? b.length : 0]); if (p) Module._free(p); if (b) spent(b); short(true);
  };
  let light = null, want = null, loud = false, lit = false, grey = false /* a grey look has been chosen since the light of the hours was read last */; const sky = index.tiers[tier].at(-1), overcast = index.later[tier]?.[0], taken = () => { grey = false; if (!lit) lit = true, setTimeout(() => { if (lit) for (const s of [sky, overcast]) if (s && have.delete(s)) files.forget(index.sets[s].files); /* both: how open every place is lies in either of them under one name */ }); },
    // What the helpers unpack is not there at once a second time: whoever turns from a grey look back to the clock, or the other way, waits for it as for what comes over the line
    cold = names => names.filter(n => !files.prepare(n)).length > 0, filesOf = s => index.sets[s].files.map(f => f[0]), sunFile = k => index.sets[hours.suns].files[k][0],
  Module = await create({at, hand, first: { 0: false, 1: true }[new URLSearchParams(location.search).get('first')], dev: new URLSearchParams(location.search).get('dev') === '1' /* the page "Developer" in the settings */, day: SHORT_DAY ? 30 : 24, program: index.engine.js, pace, needInside, soon: n => { const s = index.sets['more' + tier], f = s.files.find(f => f[0] === n); if (f) for (const k of partsOf(f)) line.now(tag(s.parts[k])); }, canvas, wasmBinary: wasm, print: t => console.log(t), printErr(t) { console.warn(t); if (/OUT OF GRAPHICS MEMORY/.test(t)) over(trouble('card', t)); }, onAbort(t) { over(trouble('memory', 'Aborted(' + (t ?? '') + ')')); }, has: n => n.startsWith('head ') ? head(n.slice(5)) : pieces.has(n) ? piece(n) : files.has(n), file: n => files.file(n), taken: n => { files.taken(n); if (n === 'cooked/grass.blk') reached('grass'); else if (n === 'cooked/horizon.blk') reached('skyline'); },
    spare: n => spared.has(n),
    near: n => { line.yields = n > 0; if (!line.yields) line.go(); },
    light: n => files.open.has(n) ? 2 : files.raw.has(n) ? files.prepare(n) ? 2 : 1 : 0,
    // the light of the grey looks, and that of another hour, is brought when it is first asked for: true means that the engine has to wait (web_light). quiet: the hour went on by itself, nobody is waiting
    // What the bounce of the sky is read from is let go of once the engine has made its volumes of it, some seven or thirteen megabytes: it reads that again only when somebody has chosen a grey look in between, and then it comes back out of the browser's store
    needLight: () => { lit = false; grey = true; return (!have.has(overcast) || cold(filesOf(overcast))) && later([overcast], [], false); },
    needHour: (day, hour, quiet) => { if (!hours) return false; const back = !lit && !have.has(sky) ? [sky] : []; const q = hourNeeds(day, hour), all = q.sun ? q.suns.filter(x => x[1] > MUCH).map(x => x[0]) : [], s = all.filter(k => !have.has('sun' + k)), burn = q.lamps ? hours.lamps.filter(n => have.has(n)) : [], l = q.lamps && !burn.length ? hours.lamps.slice(0, 1) : [];
      if (grey && (back.length || s.length || l.length || cold([...filesOf(sky), ...all.map(sunFile), ...burn.flatMap(filesOf)]))) return later([sky, ...l, ...burn], all, quiet);
      if (!back.length && (!s.length && !l.length || quiet && !walking)) { taken(); return false; } return later([...back, ...l], s, quiet); }});      // false: the engine reads it now, before anything else can happen here
  // the shared day goes on: what the next two or three minutes need is brought quietly, one after the other, and nobody waits; with a store in the browser what the sun has left behind is let go of here and comes back out of it in half an hour
  let ahead = null; Module.needAhead = (day, list) => {
    if (!hours || ahead) return; const suns = [], q = list.map(h => hourNeeds(day, h)); for (const x of q) if (x.sun) for (const [k, w] of x.suns) if (w > MUCH && !suns.includes(k)) suns.push(k);
    const miss = suns.filter(k => !have.has('sun' + k)), dark = q.some(x => x.lamps) ? hours.lamps.filter(n => !have.has(n)) : [], back = !lit && !have.has(sky) ? [sky] : []; if (!back.length && walking) taken(); /* not while the campus is still being put together: the engine reads the light of the sky last of all, and without it everything under a roof stayed as bright as the open air for the whole visit */ if (!miss.length && !dark.length) return;
    ahead = (async () => { for (const k of miss) { await sun(k, () => {}, patient); await files.until(index.sets[hours.suns].files[k][0]); } for (const n of dark) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); } Module._web_hours(); if (await cache()) for (let k = 0; k < 21; k++) if (have.has('sun' + k) && !suns.includes(k)) { have.delete('sun' + k); files.forget([index.sets[hours.suns].files[k]]); } })().catch(e => { if (e.gone) onNews(GONE, 'old'); console.warn('light of the coming hours:', e.message); }).then(() => { ahead = null; });
  };
  function later(names, suns, quiet) {
    want = [names, suns]; if (!quiet) loud = true; if (light) return true; light = (async () => {      // whoever turns the clock on while something is on its way gets the last of what was asked for
      try { while (want) { const [names, suns] = want; want = null; const parts = [...names.flatMap(n => index.sets[n].parts), ...suns.map(sunPart)], mb = parts.reduce((a, p) => a + p[1], 0); let got = 0; const say = m => { got += m; if (loud) onNews(`Loading the light for this time: ${Math.round(got / 1e6)} of ${Math.max(1, Math.round(mb / 1e6))} MB`, 'light'); };
        say(0); await Promise.all([...names.map(n => lamps(n, say)), ...suns.map(k => sun(k, say))]); if (want) continue; await files.until([...names.flatMap(n => index.sets[n].files.map(f => f[0])), ...suns.map(k => index.sets[hours.suns].files[k][0])].join()); setTimeout(short, 1500, true); } Module._web_light(); setTimeout(short, 1500, true); if (loud) onNews(''); }
      catch (e) { console.warn(e); if (loud) onNews(e.gone ? GONE : 'The light for this time could not be loaded.', e.gone && 'old'); } light = null; want = null; loud = false; })(); return true;
  }
  { const turn = t => { Module.turnAt = t; if (!lost) requestAnimationFrame(turn); }; requestAnimationFrame(turn); }      // the time of the screen's own turn, for the pace (hold::beat); asked for before the engine asks, so it comes first
  log.push(['engine', performance.now() - t0]); const box = canvas.getBoundingClientRect(), refused = Module._web_start(Math.max(16, Math.round(box.width || innerWidth)), Math.max(16, Math.round(box.height || innerHeight)), tier);
  if (!refused) gl = canvas.getContext('webgl2'); if (!refused && share < 1) Module._web_share?.(share); { const z = new URLSearchParams(location.search).get('roomz'); if (!refused && z) Module._web_rooms_first?.(+z || 0); }      // ?roomz=0: rooms without their depth laid down first, the same picture, to time both
  if (refused) throw Error(refused === -3 ? OLD : 'The graphics of this browser did not start (code ' + refused + '). Please close other tabs and reload the page, or try another browser.');
  const ready = beside(`ready-${index.engine.press?.[0]}/`);      // goes by the module that makes them
  const module = await helps; if (module && Module._web_press) files.pressing(Module.UTF8ToString(Module._web_press()), tier ? ready : null);
  let looked = performance.now();
  for (let last = -1, was = '', came = '', lastAsked = -1; ;) {
    if (SHORT_DAY && pace && hours && got >= total && performance.now() - looked > 15e3) { looked = performance.now(); const [day, h] = campus(0); Module.needAhead(day, [h, campus(75)[1], campus(150)[1]]); }      // whoever stands at the door for minutes comes in at another hour
    if (failed) throw failed; if (files.fault) throw files.fault; if (lost) throw lost;
    if (!entered) {      // in front of the door: not while something is typed, and nothing that would be drawn
      if (last >= 990 && document.hidden) { await wait(500); continue; } if (Module.held && !held) { held = true; still(); }
      const calm = performance.now() - touched > (held || last < 990 ? 600 : 2000) && !finger && !quiet();      // from 990 on some steps are long, one of them half a second here: not between two words
      if (last >= 990 && (held || !calm)) { if (held) onProgress('Everything is here', .97); const busy = (Module._web_ahead?.(calm ? 1 : 0) ?? 100) < 100; if (!Module.making) short(); if (lost) throw lost; await (busy || !held ? wait(calm ? 20 : 200) : files.news()); continue; }      // held: all that the first picture shows is in, only the picture itself waits for the player (web_step). Then, and while a head is being made: programs still being made, and what stands farther off, a bit at a time
      if (performance.now() - touched < 600) { await wait(120); continue; }
    }
    Module.entered = entered; Module.fetching = got < total; Module.kept ||= () => brought < total * .1; const t = performance.now(); let s; try { s = Module._web_step(); } catch (e) { if (gl?.isContextLost()) over(trouble('lost', 'context lost, ' + e.message)); throw lost || told(e); } const ms = performance.now() - t; if (s < 0) throw lost || (s === -6 ? trouble('card', 'OUT_OF_MEMORY at the start') : Error('The campus arrived damaged (code ' + s + '). Please reload the page.'));
    const w = Module.UTF8ToString(Module._web_words()); if (w !== was) { log.push([w, performance.now() - t0]); was = w; } words = got < total ? 'Downloading, ' + Math.round(got / 1e6) + ' of ' + Math.round(total / 1e6) + ' MB' : w; step = s * (.4 + .6 * (Module.made ?? 1)); show(); if (s >= 990) reached('world'); if (s >= 998) reached('programs'); const at = s < 990 ? 'world' : s < 998 ? 'programs' : 'picture'; if (at !== came) onStage(came = at); if (!Module.making && (s >= 990 || w !== 'Preparing the light')) short(Module.making === undefined && s >= 998 && s !== lastAsked); lastAsked = s; if (lost) throw lost; if (s >= 1000) break; if (ms > 1) Module.slowest = Math.max(Module.slowest || 0, ms);
    if (s === last && ms < 1.5) await Promise.race([files.news(), wait(w === 'Preparing the light' ? 16 : /^(Prep|Open).*\d/.test(w) ? 4 : 60)]); else await (entered || last < 990 ? breath() : wait(Math.min(40, 2 * ms))); last = s;      // while the form is open the engine takes a third of the page's time at most, or the preview of a new head stands still
  }
  await all; if (lost) throw lost; walking = up = fits.walks = true; files.row = null; line.hushed = false; line.go(); log.push(['in the world', performance.now() - t0]); reached('seen'); stages.long = Math.round(Module.slowest || 0); stages.fetched = tenth(brought / 1e6); stages.kept = tenth(Math.max(0, total - brought) / 1e6); Module.stages = stages; Module.startLog = log; Module.musts = [...musts]; Module.tier = tier; Module.downloaded = total; Module.fetched = brought; onProgress('Welcome', 1);
  // the rest of the light of this hour at once; that of the others when everything else is there
  const thisHour = hours ? (async () => { for (const [k, w] of now.sun ? now.suns : []) if (w > MUCH && !first.includes(k)) { await sun(k, () => {}, patient); Module._web_hours(); } if (now.lamps) for (const n of hours.lamps) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); Module._web_hours(); } })().catch(e => console.warn('light of this hour:', e.message)) : null;
  // what stands farther from the gate follows while one is walking already, then the recordings: nobody has to wait for them
  Module.whole = (async () => {
    // How long do pictures take here? The shortest of the last four: one that was late, or that a piece near by held up, does not count. Above SLOW the engine's purse, some milliseconds a picture, would keep the far city away for minutes: then a share of each picture's time goes into it, once a picture
    const SLOW = 50, SHARE = .22, gaps = []; let last = 0, shown = () => {}; const eye = t => { if (last) { gaps.push(t - last); if (gaps.length > 4) gaps.shift(); } last = t; shown(); if (!lost && !bad && !Module.stages.all) requestAnimationFrame(eye); }; requestAnimationFrame(eye); const usual = () => gaps.length < 4 ? 0 : Math.min(...gaps);
    const next = index.sets['more' + tier].files.map(f => f[0]).filter(n => !n.endsWith('/map.bin')), begin = () => { let n = 0; for (const f of next) if (files.raw.has(f)) { files.prepare(f); if (++n === 4) break; } };      // and the helpers unpack the next few parts ahead, for a picture that waits for one is lost
    for (let was = performance.now(), quick = 5, before = 0; ;) {      // some milliseconds of work between two pictures; where pictures take long there is time for more
      if (bad) throw bad; if (files.fault) throw files.fault; if (lost) return; const long = usual(), slow = long > SLOW; if (!slow && Module._web_room?.() === 0) { await wait(16); was = performance.now(); continue; } if (slow) begin(), quick = Math.min(125, long * SHARE); let s; const t = performance.now(); do { s = Module._web_more(); if (s < -1) throw Error('a part of the world arrived damaged (code ' + s + ')'); } while (s >= 0 && s < 1000 && performance.now() - t < quick);
      if (s >= 1000) break; if (s < 0) await Promise.race([files.news(), wait(500)]); else if (slow) await new Promise(r => { shown = r; setTimeout(r, 4 * long); }); /* told by the next picture itself: a timer came too late for every other one; a page that is not looked at shows none */ else await wait(16); const now = performance.now(); if (now - askedAt > 5000) short(true); quick = Math.max(5, Math.min(60, Math.min(now - was, before) * .2)); before = now - was; /* the shorter of two: one picture that was late is no reason for the next to be */ was = now;
    }
    Module.startLog.push(['everything there', performance.now() - t0]); reached('all'); short(true);
  })().catch(e => { if (e.why || starved(e)) return over(told(e)); console.warn('The far parts are missing:', e.message); if (e.gone) onNews(GONE, 'old'); });
  Module.sound = Module.whole.then(hush).then(() => bring('sound', () => {}, 3, patient)).then(() => files.until('assets/sound*')).then(hush).then(async () => { while (Module._web_sound()) { await wait(16); await hush(); } }).catch(e => console.warn('no sound:', e.message)).then(() => files.rest());
  // faces of the crowd close by, when all the rest is there: a card or a line too weak for them does without
  Module.heads = Module.sound.then(hush).then(async () => { if (!heads) return; for (let s; (s = Module._web_heads()) >= 0;) { if (lost) return; await (s ? wait(16) : Promise.race([files.news(), wait(500)])); await hush(); } short(true); }).catch(e => console.warn('no heads:', e.message)).then(() => files.rest());
  if (hours) Module.light24 = Promise.all([thisHour, Module.heads]).then(async () => { const kept = await cache(); const today = SHORT_DAY ? dayNeeds(...campus(0)) : now.way; for (const [i, k] of today.entries()) { await hush(); if (kept && !have.has('sun' + k)) await patient(sunPart(k), () => {}); /* into the browser's store: needAhead takes from there what the clock comes to */ else await sun(k, () => {}, patient); if (i === Math.min(SHORT_DAY ? 3 : 6, today.length - 1)) for (const n of hours.lamps) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); await hush(); Module._web_hours(); } } Module._web_hours(); }).catch(e => console.warn('light of other hours:', e.message));
  if (await cache()) { const keep = new Set([beside('held'), beside(index.engine.wasm), ...index.engine.press ? [beside(index.engine.press[0])] : [], ...Object.values(index.sets).flatMap(s => s.parts.flatMap(p => lies(p).map(f => f[2] || f[0])))]); store.keys().then(k => { for (const q of k) if (!keep.has(q.url) && !(tier && q.url.startsWith(ready))) store.delete(q); }).catch(() => {}); }
  return Module;
}
