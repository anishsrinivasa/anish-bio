// src/headmath.cpp of the engine as a wasm (tools/person/own/headmath.sh), for the page: reads the file of a player's own head (docs/OWNHEADS.md) and works out what the graphics card gets. Best called in a worker: a near head takes a fifth of a second.
//   const hm = await headMath({ wasm?: url, mean: bytes of side A's face.bin });
//   hm.cook(file, { near, bc, most }) -> Uint8Array (head::Cooked::bytes, see parseCooked) or throws an Error whose .code is one of ERR
//   hm.lite(file) -> Uint8Array: the light copy of a whole head, for crowds, at most 50 KB (src/headlite.cpp); throws if it cannot be made
//   hm.mean -> what all heads share: { corners (36 bytes each), index, ranges[3], shapes[3], pivot, whole, names, from[3] }, copies that may be sent to another thread
//   hm.places(file) -> { at: Float32Array x, y, z of the 10,679 corners of the finest range, shapes: Int16Array with its own lids or null }
import headWasm from './headmath_wasm.js';
export const ERR = ['ok', 'not a head', 'cut short', 'no corners', 'no colour', 'a picture cannot be read', 'too much in it'];
export async function headMath({ wasm, mean }) {
  const M = await headWasm(wasm ? { locateFile: () => wasm } : {}), put = (b, call) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b), p = M._malloc(u.length); M.HEAPU8.set(u, p); try { return call(p, u.length); } finally { M._free(p); } }, len = M._malloc(4);
  const take = what => { const p = M._hw_array(what, len), n = new DataView(M.HEAPU8.buffer).getInt32(len, true); return M.HEAPU8.slice(p, p + n); }, fail = e => { if (e) throw Object.assign(new Error(ERR[e] || 'error ' + e), { code: e }); };
  if (!put(mean, (p, n) => M._hw_mean(p, n))) throw new Error('face.bin cannot be read'); const r = new Uint32Array(take(3).buffer);
  return { mean: { corners: take(1), index: new Uint32Array(take(2).buffer), ranges: [0, 1, 2].map(k => ({ base: r[k * 6], corners: r[k * 6 + 1], first: r[k * 6 + 2], count: r[k * 6 + 3], solid: r[k * 6 + 4], shapes: r[k * 6 + 5] })), shapes: [4, 5, 6].map(k => new Int16Array(take(k).buffer)), pivot: new Float32Array(take(7).buffer), whole: new Uint32Array(take(8).buffer), names: new TextDecoder().decode(take(9)).trim().split('\n'), from: [12, 13, 14].map(k => new Uint32Array(take(k).buffer)) },
    cook(file, { near = true, bc = false, most = 1024 } = {}) { fail(put(file, (p, n) => M._hw_cook(p, n, +near, +bc, most))); return take(0); },
    lite(file) { fail(put(file, (p, n) => M._hw_lite(p, n))); return take(0); },
    places(file) { fail(put(file, (p, n) => M._hw_read(p, n))); const s = take(11); return { at: new Float32Array(take(10).buffer), shapes: s.length ? new Int16Array(s.buffer) : null }; } };
}
