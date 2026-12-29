// Works out players' own heads beside the page (web/headcook.js starts it): the file of a head in, what the graphics card gets out. The first message says where the mean head is: { mean: url }.
// { id, place, turn, near, bc, most, file: ArrayBuffer } -> { id, place, buffer }: i32 turn, i32 near, i32 error (0: none), then head::Cooked::bytes(). { id, lite: true, file } -> { id, buffer }: the light copy of a whole head, for the door. { id, share: true } -> { id, mean }: what all heads share, for the door (web/ownhead/look.js)
import { headMath } from './ownhead/headmath.js';
let ready = null;
const load = url => ready = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); }).then(mean => headMath({ mean }));
self.onmessage = async ({ data: m }) => {
  if (m.mean) { load(m.mean).catch(e => { ready = null; self.postMessage({ id: -1, error: String(e.message || e) }); }); return; } let code = 1, out = null;
  try { const hm = await ready; if (!hm) throw new Error('no mean head'); if (m.share) { self.postMessage({ id: m.id, mean: hm.mean }); return; } if (m.lite) { const b = hm.lite(new Uint8Array(m.file)).slice().buffer; self.postMessage({ id: m.id, buffer: b }, [b]); return; } out = hm.cook(new Uint8Array(m.file), m); code = 0; } catch (e) { code = e.code || 5; if (m.share || m.lite) { self.postMessage({ id: m.id, error: String(e.message || e) }); return; } }
  const b = new ArrayBuffer(12 + (out ? out.length : 0)); new Int32Array(b, 0, 3).set([m.turn | 0, m.near ? 1 : 0, code]); if (out) new Uint8Array(b, 12).set(out); self.postMessage({ id: m.id, place: m.place, buffer: b }, [b]);
};
