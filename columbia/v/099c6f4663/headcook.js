// Players' own heads between the page, the worker and the engine. headCook(Module) gives the engine (src/ownhead.cpp) its worker; cooker() is the same worker for the page itself; parseCooked() reads what comes out of it.
import { file as here } from './config.js';
export const MEAN = 'ownhead/face.bin';      // side A's mean head, put there by tools/web_build.sh
let shared = null;
export function cooker() {      // -> { cook(file, { place, turn, near, bc, most }) -> Promise of an ArrayBuffer (turn, near, error, Cooked), share() -> Promise of the mean head, lite(file) -> Promise of the light copy of a whole head for whoever is some metres off, Uint8Array }
  if (shared) return shared; const w = new Worker(new URL('./headworker.js', import.meta.url), { type: 'module' }), wait = new Map(); let id = 0; w.postMessage({ mean: here(MEAN) });
  w.onmessage = ({ data: m }) => { if (m.id === -1) { console.warn('heads:', m.error); return; } const q = wait.get(m.id); wait.delete(m.id); if (!q) return; if (m.error) q[1](new Error(m.error)); else q[0](m.buffer || m.mean); }; w.onerror = e => { console.warn('heads:', e.message); for (const q of wait.values()) q[1](new Error('the worker for heads stopped')); wait.clear(); shared = null; };
  const ask = (m, give) => new Promise((yes, no) => { wait.set(++id, [yes, no]); w.postMessage({ ...m, id }, give); }); let mean = null;
  return shared = { cook: (file, how = {}) => { const f = file instanceof ArrayBuffer ? file.slice(0) : new Uint8Array(file).slice().buffer; return ask({ place: 0, turn: 0, near: true, bc: false, most: 1024, ...how, file: f }, [f]); }, lite: file => { const f = new Uint8Array(file).slice().buffer; return ask({ lite: true, file: f }, [f]).then(b => new Uint8Array(b)); }, share: () => mean ||= ask({ share: true }).catch(e => { mean = null; throw e; }) };
}
export const headBytes = b => { const u = b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b) : null; return u && u[0] === 72 && u[1] === 69 && u[2] === 65 && u[3] === 68 && u[4] === 2 ? { head: u } : null; };      // a file "HEAD" 2, and not a "FACE" 1
export function headCook(Module) {
  Module.headCook = (place, turn, near, bc, most, ptr, len) => { cooker() /* the worker and the mean head come with the first head that is met */.cook(Module.HEAPU8.slice(ptr, ptr + len), { turn, near: !!near, bc: !!bc, most }).catch(() => { const b = new ArrayBuffer(12); new Int32Array(b).set([turn, near ? 1 : 0, 5]); return b; }).then(b => { const p = Module._malloc(b.byteLength); if (!p) return; Module.HEAPU8.set(new Uint8Array(b), p); Module._head_cooked(place, p, b.byteLength); Module._free(p); }); };
}
// head::Cooked::bytes() (src/headmath.cpp) -> its sections; skin: 24 bytes a corner, corners (hair, beard, glasses): 36 bytes each, at[range][0..4]: where in index hair, beard, frame and lenses begin, and the end
export function parseCooked(buffer) {
  const h = new Int32Array(buffer, 0, 3); if (h[2]) throw Object.assign(new Error('this head cannot be read'), { code: h[2] }); const v = new DataView(buffer); let o = 16; if (v.getUint32(12, true) !== 0x4b4f4f43) throw new Error('not a head');
  const next = (T, size) => { const n = v.getUint32(o, true), a = new T(buffer, o + 4, n * size / T.BYTES_PER_ELEMENT); o += 4 + n * size + 3 & ~3; return a; }, n = next(Int32Array, 4), f = next(Float32Array, 4), at = next(Uint32Array, 4), three = k => [...f.subarray(k * 3, k * 3 + 3)];
  const out = { near: !!n[0], body: n[1], ready: n[2], form: n[3], beard: n[4], flags: n[5], layers: n[6], pivot: [three(0), three(1)], tone: { skin: three(2), hair: three(3), brow: three(4), iris: [three(5), three(6)], arms: three(7) }, frame: three(8), lid: [f[27], f[28]], metal: f[29], lens: [...f.subarray(30, 34)], at: [[...at.subarray(0, 5)], [...at.subarray(5, 10)]] };
  out.skin = next(Uint8Array, 24); out.shapes = next(Int16Array, 2); out.corners = next(Uint8Array, 36); out.index = next(Uint32Array, 4); ['colour', 'fold', 'hair'].forEach((k, j) => { const [size, bc, many] = n.subarray(7 + j * 3, 10 + j * 3); out[k] = { size, bc: !!bc, levels: Array.from({ length: many }, () => next(Uint8Array, 1)) }; }); return out;
}
