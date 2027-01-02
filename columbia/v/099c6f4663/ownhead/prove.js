// The maker proves its own file before anybody sees the head: it is read once more as the server (server/src/head.js) and the engine read it. Better a coarser head, or a plain word at the door, than a refusal after "Enter".
//   wrongWith(bytes) -> Promise of null, or of what is wrong with them      proven(write) -> Promise of the bytes; write(coarse) makes the file, coarse true: with fewer strands and a smaller picture of the skin
import { CORNERS, pointsOf, readHead } from './file.js';
export const MOST = 512 * 1024, WORDS = 'Your character could not be finished from this photo. Please try another photo, or pick one of the three.';
const MUST = ['MOVE', 'COLR', 'FOLD', 'TONE'], MIDDLE = [0, 0, 1.6], FAR = .6, off = (p, far) => { for (let i = 0; i < p.length; i++) if (!(Math.abs(p[i] - MIDDLE[i % 3]) <= far)) return true; return false; };
const jpeg = b => b.length > 4 && b[0] === 255 && b[1] === 216 && b[b.length - 2] === 255 && b[b.length - 1] === 217;
export async function wrongWith(bytes) {
  if (!(bytes?.length <= MOST)) return `too large: ${bytes?.length} bytes`; let h; try { h = await readHead(bytes); } catch (e) { return String(e?.message || e); }
  const less = MUST.find(k => !h[k]); if (less) return less + ' is missing'; if (h.MOVE.length !== CORNERS * 3 || h.MOVE.some(v => Math.abs(v) > 1600)) return 'MOVE goes too far'; for (const k of ['COLR', 'FOLD', 'THIN']) if (h[k] && !jpeg(h[k])) return k + ' is no whole picture'; if (off(h.TONE.eyes, .3)) return 'the eyes lie beside the head';
  for (const { step, by } of h.LIDS || []) if (by.some(v => Math.abs(v * step) > 3000)) return 'LIDS go too far'; if (h.KIND) { const k = h.KIND; if (k.height < .8 || k.height > 1.2 || k.wide < .8 || k.wide > 1.3 || k.build > 7 || k.beard > 4 || k.form > 8 || k.hair > 63) return 'KIND says what there is not'; }
  for (const k of ['HAIR', 'BEAR', 'GLAS']) { const t = h[k]; if (!t) continue; if (t.kind > 4 || t.flags > 7) return k + ' is of no kind'; if (off(t.grown ? pointsOf(t.grown) : [], FAR) || t.ranges?.some(r => off(r.p, FAR))) return k + ' lies beside the head'; if (t.ranges?.some(r => r.p.length > 3 * r.tri.length)) return k + ' has corners that nothing uses'; for (const c of [t.colour, t.cover]) if (c && !jpeg(c)) return k + ' has no whole picture'; } return null;
}
export async function proven(write) {
  for (const coarse of [false, true]) { let b = null, why; try { b = await write(coarse); why = await wrongWith(b); } catch (e) { why = String(e?.stack || e); } if (!why) return b; console.warn(`the file of the head${coarse ? ', made coarser' : ''}: ${why}`); } throw Object.assign(new Error(WORDS), { code: 'unsound' });
}
