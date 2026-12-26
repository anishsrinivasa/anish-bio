// A finished head put right by hand out of its file alone: for who comes back without the photo, which nobody has kept. Only what is changed is written anew, every other byte stays.
//   edited(face, look, {hair: 'own', 'none' or a number of HAIR in web/portrait.js, hairC: "2a2422", glasses, beard: false takes them off, tone: -1 to 1, build, height, wide}) -> {face, look}
// Always to be worked out from the head as it came: nothing gets lost by trying, and glasses that were taken off can be put on again.
import { HAIRFORM as F, assemble, kindIn, kindOut, partsOf, toneIn, toneOut } from './file.js';
const lin = v => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, code = l => l < .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055, LIN = Float32Array.from({ length: 256 }, (_, k) => lin(k / 255)), CODE = Uint8Array.from({ length: 4097 }, (_, k) => Math.round(code(k / 4096) * 255)), MOST = .80;
const light = (r, g, b) => .3 * r + .59 * g + .11 * b, three = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
// which form (HAIRFORM) each of the ready heads of hair has; READY is the other way round
export const FORMS = [F.short, F.none, F.none, F.none, F.short, F.short, F.short, F.short, F.curls, F.curls, F.long, F.long, F.medium, F.medium, F.tied, F.tied];
export { READY } from './file.js';
async function picture(jpg, f) {      // f(pixels) changes them
  const im = await createImageBitmap(new Blob([jpg], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' }), c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), p = c.getContext('2d', { willReadFrequently: true }); p.drawImage(im, 0, 0); im.close(); const q = p.getImageData(0, 0, c.width, c.height); f(q.data); p.putImageData(q, 0, 0); return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer());
}
export async function edited(face, look, by) {
  const { body, parts } = partsOf(face), kind = parts.has('KIND') ? kindIn(parts.get('KIND')) : { build: body }, tone = toneIn(parts.get('TONE')), out = { ...look };
  if (by.hair === 'none') { parts.delete('HAIR'); kind.form = F.none; kind.hair = null; out.hair = 3; } else if (typeof by.hair === 'number') { parts.delete('HAIR'); kind.form = FORMS[by.hair] ?? F.short; kind.hair = by.hair; out.hair = by.hair; }
  if (by.glasses === false) { parts.delete('GLAS'); kind.glasses = 0; out.glasses = 0; } if (by.beard === false) { parts.delete('BEAR'); kind.beard = 0; }
  if (by.hairC && by.hairC !== look.hairC) {
    const to = three(by.hairC).map(v => LIN[v]); out.hairC = by.hairC; tone.hair = three(by.hairC);
    // The hair of the photo keeps its lighter and darker strands and gets the other colour. In its part the picture of the colour lies between the packed corners and the coverage, their lengths at 16, 20 and 24
    const b = parts.get('HAIR'); if (b) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength), at = 32 + v.getUint32(16, true), n = v.getUint32(20, true); if (n) { const c = await picture(b.subarray(at, at + n), d => { let mid = 0; for (let i = 0; i < d.length; i += 4) mid += light(LIN[d[i]], LIN[d[i + 1]], LIN[d[i + 2]]); mid = Math.max(mid / (d.length / 4), .002); for (let i = 0; i < d.length; i += 4) { const k = light(LIN[d[i]], LIN[d[i + 1]], LIN[d[i + 2]]) / mid; for (let c = 0; c < 3; c++) d[i + c] = CODE[Math.min(.95, to[c] * k) * 4096 | 0]; } }), q = new Uint8Array(b.length - n + c.length); q.set(b.subarray(0, at)); new DataView(q.buffer).setUint32(20, c.length, true); q.set(c, at); q.set(b.subarray(at + n), at + c.length); parts.set('HAIR', q); } }
  }
  if (by.tone) {      // what is much darker than the skin (brows, lashes, a shaved head) stays as it is
    const g = 2 ** (by.tone * .7), mid = Math.max(light(...tone.skin.map(v => LIN[v])), 1e-3), of = v => { const a = v.map(x => LIN[x] * g), m = Math.min(1, MOST / Math.max(...a)); return a.map(x => code(x * m) * 255); };
    if (parts.has('COLR')) parts.set('COLR', await picture(parts.get('COLR'), d => { for (let i = 0; i < d.length; i += 4) { const r = LIN[d[i]], y = LIN[d[i + 1]], b = LIN[d[i + 2]], t = Math.min(1, Math.max(0, (light(r, y, b) / mid - .12) / .38)), f = Math.min(1 + (g - 1) * t * t * (3 - 2 * t), MOST / Math.max(r, y, b, 1e-4)); d[i] = CODE[r * f * 4096 | 0]; d[i + 1] = CODE[y * f * 4096 | 0]; d[i + 2] = CODE[b * f * 4096 | 0]; } }));
    tone.skin = of(tone.skin); tone.limbs = of(tone.limbs); out.skin = hex(of(three(look.skin)));
  }
  if (by.build !== undefined) kind.build = out.body = by.build; if (by.height !== undefined) kind.height = out.height = by.height; if (by.wide !== undefined) kind.wide = out.wide = by.wide; parts.set('KIND', kindOut(kind)); if (by.tone || by.hairC) parts.set('TONE', toneOut(tone)); return { face: assemble(kind.build ?? body, [...parts]), look: out };
}
