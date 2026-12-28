// Brings the engine and the cooked world (tools/web_bundle.py) to the page and starts it, step by step, so that the page stays alive and can show how far it is.
//   import {boot} from './loader.js';
//   const Module = await boot({canvas, tier, share, go, onProgress(text, fraction), onStage(name), onLost(error), onNews(text)});
// tier: 0 telephones, 1 ordinary computers, 2 strong ones; share: of the lines drawn at most, to begin with (web/tier.js finds both). What boot throws has a message for the player, and in `why` what kind of trouble it is:
//   'lost' the graphics card has let go of everything, 'card' it has no memory left, 'memory' the computer has none, 'kept' the browser keeps the card back for some minutes after it has let go twice, 'off' the browser has stopped using the card;
//   anything else would be the same with less detail. `raw`: the words as the program said them, for "Send what went wrong". onLost brings the same kinds of errors while one walks.
// Downloading begins at once. go: a promise that comes true when the player enters; until then the world is only put together while nobody types or points, and the first picture waits for it. onStage: 'download', 'world', 'programs', 'picture', for whoever writes down how far it came (web/tries.js). onNews(text, kind): while one walks. 'light': the light of another hour is on its way ('' without a kind when it has come); 'old': this version of the page is gone from the server.
// The engine lies beside this file, everything else at the address DATA of config.js. The list of it all (world.json) says for each part [name, bytes], and for some a third thing: a list of [name, bytes] when the part is cut into several files, or the place where it begins when it lies in a larger one.
import {guessTier} from './tier.js';
import {SPACE, WORLD, big, SHORT_DAY} from './config.js';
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

// Files by name. They lie here as they came; when the engine will want one it is unpacked by a worker, and let go of once it has been read.
class Files {
  constructor() { this.raw = new Map(); this.open = new Map(); this.asked = new Set(); this.jobs = new Map(); this.ids = 0; this.workers = []; this.turn = 0; this.fault = null; this.bells = []; this.coming = new Set(); this.users = new Map() /* how many files lie in what was downloaded together */; }
  start(n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1))) { for (let k = 0; k < n; k++) { const w = new Worker(new URL('loader-worker.js', here)); w.onmessage = e => this.done(e.data); w.onerror = e => this.stop(e.message || 'the helper could not be started'); this.workers.push(w); } }
  stop(text) { this.fault = starved({message: text.replace(/^.*?: /, '')}) ? trouble('memory', text) : Object.assign(Error('The campus could not be unpacked. Please load the page again.'), {raw: text}); this.ring(); }
  ring() { const b = this.bells; this.bells = []; for (const r of b) r(); }
  news() { return new Promise(r => this.bells.push(r)); }      // until something has come in or been unpacked
  rest() { this.quiet = true; if (!this.jobs.size) { for (const w of this.workers) w.terminate(); this.workers = []; } }      // everything has come: the helpers go, and one is there again when something is wanted
  add([path, , at, size, kind, , keep, second], bytes) { this.drop(path); this.users.set(bytes.buffer, (this.users.get(bytes.buffer) || 0) + 1); this.raw.set(path, {kind, keep, bytes: bytes.subarray(at, at + size), more: second ? bytes.subarray(second[0], second[0] + second[1]) : null}); this.names = null; this.coming.delete(path); }
  done({id, out, error}) { const path = this.jobs.get(id); this.jobs.delete(id); this.asked.delete(path); if (error) return this.stop(path + ': ' + error); if (this.raw.has(path)) this.open.set(path, out); else spent(out); this.ring(); if (this.quiet && !this.jobs.size && this.workers.length > 1) this.rest(); }
  prepare(path) {      // true: it can be read
    if (this.open.has(path)) return true; const f = this.raw.get(path); if (!f) return false; if (!f.kind) return true; if (this.asked.has(path)) return false; this.asked.add(path); const id = ++this.ids; this.jobs.set(id, path); if (!this.workers.length) this.start(1);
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
  shut(n) { const o = this.open.get(n); if (o) this.open.delete(n), spent(o); }
  drop(n) { this.shut(n); const f = this.raw.get(n); if (!f) return; this.raw.delete(n); this.names = null; const b = f.bytes.buffer, k = this.users.get(b) - 1; if (k > 0) this.users.set(b, k); else { this.users.delete(b); spent(f.bytes); } }
  forget(list) { for (const [n] of list) this.drop(n); }
  taken(n) { const f = this.raw.get(n); if (f && !f.keep) this.drop(n); else if (f && f.keep === 1) this.shut(n); }
}

export async function boot({canvas, tier, share = 1, go = null, onProgress = () => {}, onStage = () => {}, onLost = () => {}, onNews = () => {}}) {
  tier ??= guessTier()?.tier ?? 1; onStage('download'); for (const end = performance.now() + 15e4; ;) try { check(); break; } catch (e) { if (e.why !== 'kept' || performance.now() > end) throw e; onProgress('The browser lets the graphics card rest for up to two minutes. It goes on by itself', 0); await wait(3000); } onProgress('Asking for the world', 0);
  let index = null; for (let n = 1; !index; n++) { const r = await fetch(big(WORLD), {cache: WORLD === 'world.json' ? 'no-cache' : 'default'}).catch(() => null); if (r?.ok) index = await r.json().catch(() => null); if (!index && n === TRIES - 2) throw Error(r?.status === 404 ? GONE : 'The campus could not be fetched. Please check the connection and try again.'); if (!index) await wait(400 * 2 ** (n - 1)); }
  if (navigator.userActivation?.hasBeenActive) try { new AudioContext().close(); } catch { /* no sound here */ }      // the first one wakes the browser's sound up, which takes a moment: behind the loading picture and not while one walks
  const files = new Files(), have = new Set(), t0 = performance.now(), log = [];
  tier = Math.max(0, Math.min(2, tier | 0)); if (!index.tiers[tier]) { const all = Object.keys(index.tiers).map(Number); tier = Math.max(...all.filter(t => t < tier)); if (tier < 0) tier = Math.min(...all); }
  // the light by the clock: before one enters only what the present hour cannot do without (five sixths of the sun's bounce, the lamps in coarse cells); the rest follows while one walks
  const at = +new URLSearchParams(location.search).get('at') || 0, hours = index.hour?.[tier], pace = at ? +new URLSearchParams(location.search).get('pace') || 0 : 1, clock = (wait = 0) => at ? at + pace * (performance.now() - t0) / 1000 + pace * wait : Date.now() / 1000 + wait, campus = wait => { const t = clock(wait), [day, hour] = newYork(t); return [day, SHORT_DAY ? campusHour(t, day) : hour]; }, now = hourNeeds(...campus(pace && SHORT_DAY ? 45 : 0)), first = [];      // the clock runs on while the world is loaded, about an hour in 75 seconds
  if (hours && now.sun) { let sum = 0; for (const [k, w] of now.suns) if (sum < .83) { first.push(k); sum += w; } }      // ?at=SECONDS since 1970: the shared day stands still there, for tests and pictures; ?pace=1 lets it run from there as always, ?pace=10 ten times as fast
  const sets = [...index.tiers[tier], ...hours && now.lamps ? hours.lamps.slice(0, 1) : []], sunPart = k => index.sets[hours.suns].parts[index.sets[hours.suns].files[k][1]], near = index.sets['near' + tier], pieces = new Map(near.files.map(f => [f[0], f])), gate = (index.gate?.[tier] || []).filter(n => pieces.has(n)), under = new Set(), onWay = new Set(gate),
    total = index.engine.size + [...sets.flatMap(s => index.sets[s].parts), ...first.map(sunPart), ...gate.map(n => near.parts[pieces.get(n)[1]])].reduce((a, p) => a + p[1], 0);      // gate: what of the squares and things in full the first picture shows; the cook has listed it
  let got = 0, step = 0, words = 'Downloading', failed = null, lost = null; const show = () => onProgress(words, Math.min(.999, .62 * got / total + .38 * step / 1000)), tick = n => { got += n; show(); };
  // the end of it, whatever ends it: while it starts boot throws it, later onLost tells it, and only the first counts
  let up = false; const over = e => { if (lost) return; lost = e; files.ring(); if (up) onLost(e); }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); over(trouble('lost', 'context lost' + (e.statusMessage ? ': ' + e.statusMessage : ''))); });
  // A card without memory left goes on without a word and draws what it has; only getError tells, and that makes the page wait for the card. So it is asked now and then while the world is put together, not in every step, and not while one walks
  let gl = null, askedAt = 0; const short = always => { const now = performance.now(); if (lost || !gl || !always && now - askedAt < 700) return; for (let k = 0, e; k < 8 && (e = gl.getError()); k++) if (e === gl.OUT_OF_MEMORY) over(trouble('card', 'OUT_OF_MEMORY')); askedAt = performance.now(); };
  const patient = async (p, count) => { for (;;) try { return await part(p, count); } catch (e) { if (e.gone || e.why) throw e; await wait(8000); } };      // what comes while one is walking has time: a tunnel or a lift must not leave a hole in the campus for good
  const bring = async (name, count, lanes = AT_ONCE, get = part) => { const s = index.sets[name], bin = s.files.reduce((a, f) => { (a[f[1]] ||= []).push(f); return a; }, []); let next = 0; const one = async () => { while (next < s.parts.length && !failed) { const k = next++, b = await get(s.parts[k], count); for (const f of bin[k] || []) files.add(f, b); files.ring(); } }; await Promise.all(Array.from({length: lanes}, one)); have.add(name); };
  const brings = new Map(), once = (name, f) => { if (have.has(name)) return Promise.resolve(); let p = brings.get(name); if (!p) { p = f().then(() => { have.add(name); brings.delete(name); }, e => { brings.delete(name); throw e; }); brings.set(name, p); } return p; };
  const sun = (k, count, get = part) => once('sun' + k, async () => { const b = await get(sunPart(k), count); files.add(index.sets[hours.suns].files[k], b); files.ring(); }), lamps = (n, count, get = part) => once(n, () => bring(n, count, 2, get));
  let entered = !go, walking = false, touched = 0; if (go) { const busy = () => { touched = performance.now(); }, on = ['keydown', 'input', 'pointerdown', 'pointermove', 'wheel', 'touchmove']; for (const e of on) addEventListener(e, busy, {capture: true, passive: true}); go.then(() => { entered = true; for (const e of on) removeEventListener(e, busy, {capture: true}); files.ring(); }); }
  const ask = canvas.getContext; canvas.getContext = (kind, how) => ask.call(canvas, kind, {...how, powerPreference: 'high-performance'});      // a computer with two graphics cards gives the lesser one otherwise
  for (const s of [...sets, 'more' + tier, 'sound']) for (const f of index.sets[s].files) files.coming.add(f[0]); for (const k of first) files.coming.add(index.sets[hours.suns].files[k][0]); files.start(); const all = (async () => { for (const s of sets) await bring(s, tick); await Promise.all(first.map(k => sun(k, tick))); let next = 0; const one = async () => { while (next < gate.length && !failed) { const n = gate[next++], f = pieces.get(n), b = await part(near.parts[f[1]], tick); files.add(f, b); onWay.delete(n); files.ring(); } }; await Promise.all(Array.from({length: AT_ONCE}, one)); files.ring(); })().catch(e => { failed = e; files.ring(); });
  // While Module.hush is a promise that has not come true, what is only wanted later (sounds, the light of other hours) stays away: check.js measures then
  const hush = async () => { while (Module.hush) { const h = Module.hush; await h; if (Module.hush === h) Module.hush = null; } };
  let bad = null; all.then(() => failed || bring('more' + tier, () => {}, 3, patient)).catch(e => { bad = e; files.ring(); });      // what stands farther from the gate, already while the player is still choosing his name
  const beside = n => new URL(n, here).href, [packed, {default: create}] = await Promise.all([part([index.engine.wasm, index.engine.size], tick, beside), import(beside(index.engine.js))]).catch(e => { throw /import|module/i.test(e.message) ? Error('The download was interrupted. Please check the connection and try again.') : e; }), wasm = index.engine.packed ? await unpacked(packed) : packed;
  // squares and things in full, each in a file of its own, are brought when the engine asks for them (nearby.cpp); true: it can be read
  const piece = n => {
    if (files.raw.has(n)) return files.prepare(n); if (under.has(n) || onWay.has(n) || under.size > 7) return false; under.add(n); const f = pieces.get(n);
    part(near.parts[f[1]], () => {}).then(b => { files.add(f, b); files.prepare(n); under.delete(n); files.ring(); }, async e => { if (e.gone) { if (walking) return onNews(GONE, 'old'); failed = e; return files.ring(); } console.warn(e.message); await wait(5000); under.delete(n); }); return false;
  };
  // the inside of a house: asked for when somebody comes near (inside.cpp)
  const rooms = new Map((index.sets.inside?.files || []).map(f => [f[0].replace(/^.*\/|\.pak$/g, ''), f])), needInside = async n => {
    let b = null; const f = rooms.get(n); if (f) try { b = (await part(index.sets.inside.parts[f[1]], () => {})).subarray(f[2], f[2] + f[3]); } catch (e) { if (e.gone) onNews(GONE, 'old'); console.warn(e.message); }
    const p = b ? Module._malloc(b.length) >>> 0 : 0; if (p) Module.HEAPU8.set(b, p); Module.ccall('on_inside', null, ['string', 'number', 'number'], [n, p, p ? b.length : 0]); if (p) Module._free(p); if (b) spent(b); short(true);
  };
  let light = null, want = null, loud = false, lit = false; const sky = index.tiers[tier].at(-1), taken = () => { if (!lit) lit = true, setTimeout(() => { if (lit && have.delete(sky)) files.forget(index.sets[sky].files); }); }, Module = await create({at, first: new URLSearchParams(location.search).get('first') === '1', day: SHORT_DAY ? 30 : 24, program: index.engine.js, pace, needInside, canvas, wasmBinary: wasm, print: t => console.log(t), printErr(t) { console.warn(t); if (/OUT OF GRAPHICS MEMORY/.test(t)) over(trouble('card', t)); }, onAbort(t) { over(trouble('memory', 'Aborted(' + (t ?? '') + ')')); }, has: n => pieces.has(n) ? piece(n) : files.has(n), file: n => files.file(n), taken: n => files.taken(n),
    light: n => files.open.has(n) ? 2 : files.raw.has(n) ? files.prepare(n) ? 2 : 1 : 0,
    // the light of the grey looks, and that of another hour, is brought when it is first asked for: true means that the engine has to wait (web_light). quiet: the hour went on by itself, nobody is waiting
    // What the bounce of the sky is read from is let go of once the engine has made its volumes of it, some seven or thirteen megabytes: it reads that again only when somebody has chosen a grey look in between, and then it comes back out of the browser's store
    needLight: () => { lit = false; const n = index.later[tier][0]; return !have.has(n) && later([n], [], false); },
    needHour: (day, hour, quiet) => { if (!hours) return false; const back = !lit && !have.has(sky) ? [sky] : []; const q = hourNeeds(day, hour), s = q.sun ? q.suns.filter(x => x[1] > MUCH).map(x => x[0]).filter(k => !have.has('sun' + k)) : [], l = q.lamps && !hours.lamps.some(n => have.has(n)) ? hours.lamps.slice(0, 1) : []; if (!back.length && (!s.length && !l.length || quiet && !walking)) { taken(); return false; } return later([...back, ...l], s, quiet); }});      // false: the engine reads it now, before anything else can happen here
  // the shared day goes on: what the next two or three minutes need is brought quietly, one after the other, and nobody waits; with a store in the browser what the sun has left behind is let go of here and comes back out of it in half an hour
  let ahead = null; Module.needAhead = (day, list) => {
    if (!hours || ahead) return; const suns = [], q = list.map(h => hourNeeds(day, h)); for (const x of q) if (x.sun) for (const [k, w] of x.suns) if (w > MUCH && !suns.includes(k)) suns.push(k);
    const miss = suns.filter(k => !have.has('sun' + k)), dark = q.some(x => x.lamps) ? hours.lamps.filter(n => !have.has(n)) : [], back = !lit && !have.has(sky) ? [sky] : []; if (!back.length && walking) taken(); /* not while the campus is still being put together: the engine reads the light of the sky last of all, and without it everything under a roof stayed as bright as the open air for the whole visit */ if (!miss.length && !dark.length) return;
    ahead = (async () => { for (const k of miss) { await sun(k, () => {}, patient); await files.until(index.sets[hours.suns].files[k][0]); } for (const n of dark) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); } Module._web_hours(); if (await cache()) for (let k = 0; k < 21; k++) if (have.has('sun' + k) && !suns.includes(k)) { have.delete('sun' + k); files.forget([index.sets[hours.suns].files[k]]); } })().catch(e => { if (e.gone) onNews(GONE, 'old'); console.warn('light of the coming hours:', e.message); }).then(() => { ahead = null; });
  };
  function later(names, suns, quiet) {
    want = [names, suns]; if (!quiet) loud = true; if (light) return true; light = (async () => {      // whoever turns the clock on while something is on its way gets the last of what was asked for
      try { while (want) { const [names, suns] = want; want = null; const parts = [...names.flatMap(n => index.sets[n].parts), ...suns.map(sunPart)], mb = parts.reduce((a, p) => a + p[1], 0); let got = 0; const say = m => { got += m; if (loud) onNews(`The light of that hour is on its way, ${Math.round(got / 1e6)} of ${Math.max(1, Math.round(mb / 1e6))} MB`, 'light'); };
        say(0); await Promise.all([...names.map(n => lamps(n, say)), ...suns.map(k => sun(k, say))]); if (want) continue; await files.until([...names.flatMap(n => index.sets[n].files.map(f => f[0])), ...suns.map(k => index.sets[hours.suns].files[k][0])].join()); setTimeout(short, 1500, true); } Module._web_light(); setTimeout(short, 1500, true); if (loud) onNews(''); }
      catch (e) { console.warn(e); if (loud) onNews(e.gone ? GONE : 'The light of that hour could not be fetched.', e.gone && 'old'); } light = null; want = null; loud = false; })(); return true;
  }
  { const turn = t => { Module.turnAt = t; if (!lost) requestAnimationFrame(turn); }; requestAnimationFrame(turn); }      // the time of the screen's own turn, for the pace (hold::beat); asked for before the engine asks, so it comes first
  log.push(['engine', performance.now() - t0]); const box = canvas.getBoundingClientRect(), refused = Module._web_start(Math.max(16, Math.round(box.width || innerWidth)), Math.max(16, Math.round(box.height || innerHeight)), tier);
  if (!refused) gl = canvas.getContext('webgl2'); if (!refused && share < 1) Module._web_share?.(share); if (refused) throw Error(refused === -3 ? OLD : 'The graphics of this browser did not start (code ' + refused + '). Please close other tabs and load the page again, or try another browser.');
  let looked = performance.now();
  for (let last = -1, was = '', came = ''; ;) {
    if (SHORT_DAY && pace && hours && got >= total && performance.now() - looked > 15e3) { looked = performance.now(); const [day, h] = campus(0); Module.needAhead(day, [h, campus(75)[1], campus(150)[1]]); }      // whoever stands at the door for minutes comes in at another hour
    if (failed) throw failed; if (files.fault) throw files.fault; if (lost) throw lost;
    if (!entered) {      // in front of the door: not while something is typed, and nothing that would be drawn
      if (last >= 990) { onProgress('Everything is here', .97); const calm = performance.now() - touched > 600, busy = (Module._web_ahead?.(calm ? 1 : 0) ?? 100) < 100; short(); if (lost) throw lost; await (busy ? wait(calm ? 20 : 200) : files.news()); continue; }      // programs still being made, and what stands farther off: a bit at a time
      if (performance.now() - touched < 600) { await wait(120); continue; }
    }
    Module.fetching = got < total; const t = performance.now(); let s; try { s = Module._web_step(); } catch (e) { if (gl?.isContextLost()) over(trouble('lost', 'context lost, ' + e.message)); throw lost || told(e); } const ms = performance.now() - t; if (s < 0) throw lost || (s === -6 ? trouble('card', 'OUT_OF_MEMORY at the start') : Error('The campus arrived damaged (code ' + s + '). Please load the page again.'));
    const w = Module.UTF8ToString(Module._web_words()); if (w !== was) { log.push([w, performance.now() - t0]); was = w; } words = got < total ? 'Downloading, ' + Math.round(got / 1e6) + ' of ' + Math.round(total / 1e6) + ' MB' : w; step = s; show(); const at = s < 990 ? 'world' : s < 998 ? 'programs' : 'picture'; if (at !== came) onStage(came = at); short(s >= 998); if (lost) throw lost; if (s >= 1000) break; if (ms > 1) Module.slowest = Math.max(Module.slowest || 0, ms);
    if (s === last && ms < 1.5) await Promise.race([files.news(), wait(60)]); else await breath(); last = s;
  }
  await all; if (lost) throw lost; walking = up = true; log.push(['in the world', performance.now() - t0]); Module.startLog = log; Module.tier = tier; Module.downloaded = total; Module.fetched = brought; onProgress('Welcome', 1);
  // the rest of the light of this hour at once; that of the others when everything else is there
  const thisHour = hours ? (async () => { for (const [k, w] of now.sun ? now.suns : []) if (w > MUCH && !first.includes(k)) { await sun(k, () => {}, patient); Module._web_hours(); } if (now.lamps) for (const n of hours.lamps) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); Module._web_hours(); } })().catch(e => console.warn('light of this hour:', e.message)) : null;
  // what stands farther from the gate follows while one is walking already, then the recordings: nobody has to wait for them
  Module.whole = (async () => {
    for (let was = performance.now(), quick = 5, before = 0; ;) {      // some milliseconds of work between two pictures; where pictures take long there is time for more
      if (bad) throw bad; if (files.fault) throw files.fault; if (lost) return; let s; const t = performance.now(); do { s = Module._web_more(); if (s < -1) throw Error('a part of the world arrived damaged (code ' + s + ')'); } while (s >= 0 && s < 1000 && performance.now() - t < quick);
      if (s >= 1000) break; if (s < 0) await Promise.race([files.news(), wait(500)]); else await wait(16); const now = performance.now(); if (now - askedAt > 5000) short(true); quick = Math.max(5, Math.min(60, Math.min(now - was, before) * .2)); before = now - was; /* the shorter of two: one picture that was late is no reason for the next to be */ was = now;
    }
    Module.startLog.push(['everything there', performance.now() - t0]); short(true);
  })().catch(e => { if (e.why || starved(e)) return over(told(e)); console.warn('The far parts are missing:', e.message); if (e.gone) onNews(GONE, 'old'); });
  Module.sound = Module.whole.then(hush).then(() => bring('sound', () => {}, 3, patient)).then(() => files.until('assets/sound*')).then(hush).then(async () => { while (Module._web_sound()) { await wait(16); await hush(); } }).catch(e => console.warn('no sound:', e.message)).then(() => files.rest());
  if (hours) Module.light24 = Promise.all([thisHour, Module.sound]).then(async () => { const kept = await cache(); const today = SHORT_DAY ? dayNeeds(...campus(0)) : now.way; for (const [i, k] of today.entries()) { await hush(); if (kept && !have.has('sun' + k)) await patient(sunPart(k), () => {}); /* into the browser's store: needAhead takes from there what the clock comes to */ else await sun(k, () => {}, patient); if (i === Math.min(SHORT_DAY ? 3 : 6, today.length - 1)) for (const n of hours.lamps) { await lamps(n, () => {}, patient); await files.until(index.sets[n].files.map(f => f[0]).join()); await hush(); Module._web_hours(); } } Module._web_hours(); }).catch(e => console.warn('light of other hours:', e.message));
  if (await cache()) { const keep = new Set([beside(index.engine.wasm), ...Object.values(index.sets).flatMap(s => s.parts.flatMap(p => lies(p).map(f => f[0])))]); store.keys().then(k => { for (const q of k) if (!keep.has(q.url)) store.delete(q); }).catch(() => {}); }
  return Module;
}
