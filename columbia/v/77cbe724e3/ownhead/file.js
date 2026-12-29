// The file of a player's own head, "HEAD" 2: docs/OWNHEADS.md, and where that leaves something open src/headmath.cpp. Written on the player's device, checked by the server (server/src/head.js uses the same functions), read by every page that meets the player. Needs nothing of the page: works in Node too.
//   writeHead({MOVE, LIDS, TONE, COLR, FOLD, THIN, OPEN, HAIR, BEAR, GLAS, KIND}, {body}) -> Promise of the bytes; readHead(bytes) -> Promise of {body, and the same parts}; a part that is missing is undefined.
//   MOVE  Int16Array, CORNERS x 3, steps of STEP metres from the mean head (toSteps makes them of metres)
//   LIDS  [{shape: its number in face.bin, step: in .01 mm, at: Uint16Array of n corners, by: Int8Array n x 3}]
//   TONE  {skin, hair, brow, rim, iris, limbs: each [r, g, b] in sRGB, 0 to 255; eyes: 6 numbers, the pivots of the left and the right one}
//   COLR, FOLD, THIN  the bytes of a finished JPEG
//   OPEN  Uint8Array, CORNERS x 2: how open, then how thick, less the mean head's
//   HAIR, BEAR, GLAS  {flags: a sum of FLAG, kind, metal: 0 to 255, frame: [r, g, b], lens: [r, g, b, density], ranges: up to three of {p, n, way: Float32Array k x 3, uv: Float32Array k x 2, skull: Uint16Array k, piece: Uint8Array k (PIECE), open: Uint8Array k, tint: Uint8Array k x 3 (128 = 1), tri: Uint16Array m x 3}, colour, cover: the bytes of two JPEGs or undefined}. way, skull, piece, open and tint may be left out or empty
//   KIND  {hair: the nearest ready one (HAIR in web/portrait.js) or null, build, beard: a number of BEARD, height, wide, form: a number of HAIRFORM, glasses: 0 or 1}
export const CORNERS = 10679, STEP = 5e-5, MOST_PARTS = 16, MOST_STEPS = 1600, SHAPES = 5, FLAG = { cloth: 1, alone: 2 /* no cap or hood of the body goes over it */, stiff: 4 }, PIECE = { shell: 0, lock: 1, solid: 2, lens: 3 }, HAIRFORM = { none: 0, short: 1, medium: 2, long: 3, curls: 4, tied: 5, scarf: 6, turban: 7, cap: 8 }, BEARD = { none: 0, stubble: 1, moustache: 2, short: 3, full: 4 };
export const READY = [3, 5, 12, 10, 8, 14, 11, 3, 5];      // the ready hair (HAIR in web/portrait.js) that comes nearest to each form of HAIRFORM
export const TRIANGLES = { HAIR: [22000, 2000, 500], BEAR: [22000, 2000, 500], GLAS: [1500, 200, 40] };      // the most in each range
const MIDDLE = [0, 0, 1.6], LIDS_MOST = 1 << 18, MOVE_SIZE = CORNERS * 6, OPEN_SIZE = CORNERS * 2, TONE_SIZE = 44, KIND_SIZE = 8, FORM = 32, OF_CORNER = 21, OF_INDEX = 2, NAMES = ['MOVE', 'TONE', 'COLR', 'FOLD', 'THIN', 'OPEN', 'LIDS', 'HAIR', 'BEAR', 'GLAS', 'KIND'];
const bad = why => { throw new Error('not a head: ' + why); }, view = b => new DataView(b.buffer, b.byteOffset, b.byteLength), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), byte = x => clamp(Math.round(x), 0, 255);

// ---- zlib
// In small bites, and what comes out is counted: a file that wants to become a gigabyte is given up at `most`.
async function through(stream, b, most) {
  const w = stream.writable.getWriter(), r = stream.readable.getReader(), got = []; let n = 0;
  (async () => { for (let i = 0; i < b.length; i += 16384) await w.write(b.subarray(i, i + 16384)); await w.close(); })().catch(() => {});      // the reader hears of it too
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > most) { r.cancel().catch(() => {}); bad('too much in it'); } got.push(value); }
  const out = new Uint8Array(n); n = 0; for (const g of got) { out.set(g, n); n += g.length; } return out;
}
export const pack = b => through(new CompressionStream('deflate'), b, Infinity);
export const unpack = (b, most) => through(new DecompressionStream('deflate'), b, most).catch(e => { throw /^not a head/.test(e.message) ? e : new Error('not a head: ' + e.message); });

// ---- planes: number `o` of each `stride` of a typed array, as its difference to the one before, wrapping round; all n low bytes, then the n high ones
function out16(to, at, n, v, stride, o) { for (let i = 0, k = o, was = 0; i < n; i++, k += stride) { const x = v[k], d = x - was; was = x; to[at + i] = d; to[at + n + i] = d >> 8; } }
function in16(b, at, n, v, stride, o) { for (let i = 0, k = o, x = 0; i < n; i++, k += stride) v[k] = x = (b[at + i] | b[at + n + i] << 8) + x & 65535; }

// ---- MOVE
export const toSteps = metres => Int16Array.from(metres, v => Math.round(clamp(v / STEP, -MOST_STEPS, MOST_STEPS)));
export function movesOut(v) { if (v.length !== CORNERS * 3) bad('moves'); v = Int16Array.from(v, x => clamp(x, -MOST_STEPS, MOST_STEPS)) /* nobody reads farther ones */; const b = new Uint8Array(MOVE_SIZE); for (let c = 0; c < 3; c++) out16(b, c * 2 * CORNERS, CORNERS, v, 3, c); return b; }
export function movesIn(b) { if (b.length !== MOVE_SIZE) bad('moves'); const v = new Int16Array(CORNERS * 3); for (let c = 0; c < 3; c++) in16(b, c * 2 * CORNERS, CORNERS, v, 3, c); return v; }

// ---- LIDS
export function lidsOut(shapes) {
  const b = new Uint8Array(shapes.reduce((n, s) => n + 4 + s.at.length * 5, 1)), v = view(b); if (shapes.length > SHAPES || b.length > LIDS_MOST) bad('lids'); b[0] = shapes.length; let o = 1;
  for (const { shape, step, at, by } of shapes) { if (!(shape < SHAPES && step > 0 && step < 256 && by.length === at.length * 3) || at.some(c => !(c < CORNERS))) bad('lids'); b[o] = shape; b[o + 1] = step; v.setUint16(o + 2, at.length, true); o += 4; for (let i = 0; i < at.length; i++, o += 2) v.setUint16(o, at[i], true); b.set(by, o); o += by.length; } return b;
}
export function lidsIn(b) {
  if (!b.length || b[0] > SHAPES) bad('lids'); const shapes = []; let o = 1;
  for (let k = b[0]; k; k--) {
    if (o + 4 > b.length) bad('lids'); const shape = b[o], step = b[o + 1], n = b[o + 2] | b[o + 3] << 8; o += 4; if (shape >= SHAPES || shapes.some(s => s.shape === shape) || o + n * 5 > b.length) bad('lids'); const at = new Uint16Array(n);
    for (let i = 0; i < n; i++, o += 2) if ((at[i] = b[o] | b[o + 1] << 8) >= CORNERS) bad('lids'); shapes.push({ shape, step, at, by: Int8Array.from(new Int8Array(b.buffer, b.byteOffset + o, n * 3)) }); o += n * 3;
  } if (o !== b.length) bad('lids'); return shapes;
}
// Moves in metres of any corners -> one entry of LIDS, in the finest steps that reach
export function lid(shape, at, metres) { let most = 0; for (const x of metres) most = Math.max(most, Math.abs(x)); const step = clamp(Math.ceil(most / 127e-5 - 1e-6), 1, 255); return { shape, step, at: Uint16Array.from(at), by: Int8Array.from(metres, x => clamp(Math.round(x / step / 1e-5), -127, 127)) }; }

// ---- TONE and KIND
const TONES = ['skin', 'hair', 'brow', 'rim', 'iris', 'limbs'];
export function toneOut(t) {
  const b = new Uint8Array(TONE_SIZE), v = view(b); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b[i * 3 + j] = byte((t[TONES[i]] || t.skin)[j]);
  for (let i = 0; i < 6; i++) { if (!Number.isFinite(t.eyes[i])) bad('eyes'); v.setFloat32(20 + i * 4, t.eyes[i], true); } return b;
}
export function toneIn(b) { if (b.length !== TONE_SIZE) bad('tone'); const v = view(b), t = {}; TONES.forEach((k, i) => t[k] = [...b.subarray(i * 3, i * 3 + 3)]); t.eyes = Float32Array.from({ length: 6 }, (_, i) => v.getFloat32(20 + i * 4, true)); if (!t.eyes.every(Number.isFinite)) bad('eyes'); return t; }
export const kindOut = ({ hair = null, build = 0, beard = 0, height = 1, wide = 1, form = 0, glasses = 0 }) => new Uint8Array([1, hair ?? 255, build, beard, byte(height * 100), byte(wide * 100), form, glasses ? 1 : 0]);
export function kindIn(b) { if (b.length !== KIND_SIZE || b[0] !== 1) bad('kind'); return { hair: b[1] === 255 ? null : b[1], build: b[2], beard: b[3], height: b[4] / 100, wide: b[5] / 100, form: b[6], glasses: b[7] }; }

// ---- HAIR, BEAR, GLAS
const allowed = (name, corners, triangles) => { for (let k = 0; k < 3; k++) if (triangles[k] > TRIANGLES[name][k] || corners[k] > 65535) bad('too many corners'); };
const sizeOf = (corners, triangles) => corners.reduce((n, k) => n + k * OF_CORNER, 24) + triangles.reduce((n, k) => n + k * 3 * OF_INDEX, 0);
// octahedron: the lower half is folded over the four sides of the upper one
function slopesOut(to, at, n, v) {
  for (let i = 0, j = 0; i < n; i++, j += 3) { let x = v[j], y = v[j + 1]; const z = v[j + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!(l > 0 && l < Infinity)) continue; x /= l; y /= l; if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); } to[at + i] = Math.round(x * 127); to[at + n + i] = Math.round(y * 127); }
}
function slopesIn(b, at, n) {
  const v = new Float32Array(n * 3); for (let i = 0, j = 0; i < n; i++, j += 3) { let x = (b[at + i] << 24 >> 24) / 127, y = (b[at + n + i] << 24 >> 24) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); } const l = 1 / Math.sqrt(x * x + y * y + z * z); v[j] = x * l; v[j + 1] = y * l; v[j + 2] = z * l; } return v;
}
// Where nobody says which way a strand runs: down along the surface
export function falling(n) { const v = new Float32Array(n.length); for (let j = 0; j < n.length; j += 3) { const x = n[j], y = n[j + 1], z = n[j + 2], a = x * z, b = y * z, c = z * z - 1, l = Math.hypot(a, b, c); if (l > 1e-3) { v[j] = a / l; v[j + 1] = b / l; v[j + 2] = c / l; } else v[j] = 1; } return v; }
// A whole lock hangs on the corner of the skull at its root, which is what "it grows from" means, and costs a tenth of a corner for each. What hangs together by its triangles is one lock; the way of the strand tells its two ends apart
export function onRoots(r) {
  const n = r.piece.length, of = Uint32Array.from({ length: n }, (_, i) => i), top = i => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; }, skull = Uint16Array.from(r.skull), first = new Int32Array(n).fill(-1), last = new Int32Array(n); if (r.way?.length !== n * 3) return r;
  for (let t = 0; t < r.tri.length; t += 3) { const a = top(r.tri[t]); of[top(r.tri[t + 1])] = a; of[top(r.tri[t + 2])] = a; } for (let i = 0; i < n; i++) { const k = top(i); if (first[k] < 0) first[k] = i; last[k] = i; }
  for (let i = 0; i < n; i++) if (r.piece[i] === PIECE.lock) { const k = top(i), a = first[k], b = last[k]; let d = 0; for (let c = 0; c < 3; c++) d += (r.p[b * 3 + c] - r.p[a * 3 + c]) * (r.way[a * 3 + c] + r.way[b * 3 + c]); skull[i] = r.skull[d < 0 ? b : a]; } return { ...r, skull };
}
// All corners and triangles of the three ranges, not packed yet. Places in the picture are kept to 1/4096 (a quarter of a point of the largest picture) unless told otherwise: finer ones are only noise that cannot be packed.
export function formOut(name, ranges, { uvBits = 12 } = {}) {
  const all = [0, 1, 2].map(k => ranges[k] || {}), corners = all.map(r => (r.p?.length || 0) / 3), triangles = all.map(r => (r.tri?.length || 0) / 3); allowed(name, corners, triangles); if ([...corners, ...triangles].some(n => n % 1)) bad('corners');
  const raw = new Uint8Array(sizeOf(corners, triangles)), v = view(raw), fine = 1 << uvBits; let o = 24;
  all.forEach((r, k) => {
    const n = corners[k], m = triangles[k] * 3; v.setUint32(k * 8, n, true); v.setUint32(k * 8 + 4, m, true); if (!n && !m) return; const { p, uv } = r, or = (v, usual) => v?.length ? v : usual(), skull = or(r.skull, () => new Uint16Array(n)), piece = or(r.piece, () => new Uint8Array(n)), open = or(r.open, () => new Uint8Array(n).fill(255)), tint = or(r.tint, () => new Uint8Array(n * 3).fill(128)), way = or(r.way, () => falling(r.n || p));
    if (r.n?.length !== n * 3 || way.length !== n * 3 || uv?.length !== n * 2 || skull.length !== n || piece.length !== n || open.length !== n || tint.length !== n * 3) bad('corners');
    const at = new Int16Array(n * 3), uv16 = new Uint16Array(n * 2), tri = new Uint16Array(m);
    for (let i = 0; i < n * 3; i++) { const q = Math.round((p[i] - MIDDLE[i % 3]) / STEP); if (!(q >= -32767 && q <= 32767)) bad('places'); at[i] = q; } for (let i = 0; i < n * 2; i++) uv16[i] = Math.round(Math.round(clamp(uv[i], 0, 1) * fine) / fine * 65535);
    for (let i = 0; i < n; i++) if (!(skull[i] < CORNERS && piece[i] < 4)) bad('corners'); for (let i = 0; i < m; i++) { if (!(r.tri[i] < n)) bad('triangles'); tri[i] = r.tri[i]; }
    for (let c = 0; c < 3; c++, o += n * 2) out16(raw, o, n, at, 3, c); slopesOut(raw, o, n, r.n); o += n * 2; slopesOut(raw, o, n, way); o += n * 2; for (let c = 0; c < 2; c++, o += n * 2) out16(raw, o, n, uv16, 2, c); out16(raw, o, n, skull, 1, 0); o += n * 2; raw.set(piece, o); o += n; raw.set(open, o); o += n;
    for (let c = 0; c < 3; c++, o += n) for (let i = 0, was = 0; i < n; i++) { raw[o + i] = tint[i * 3 + c] - was; was = tint[i * 3 + c]; }
    out16(raw, o, m, tri, 1, 0); o += m * 2;
  }); return raw;
}
// `bare`: only p, skull, piece and tri, which is all that the server looks at.
export function formIn(name, raw, bare = false) {
  if (raw.length < 24) bad(name); const v = view(raw), corners = [], triangles = []; for (let k = 0; k < 3; k++) { corners.push(v.getUint32(k * 8, true)); triangles.push(v.getUint32(k * 8 + 4, true) / 3); } allowed(name, corners, triangles); if (triangles.some(m => m % 1)) bad('triangles');
  if (raw.length !== sizeOf(corners, triangles)) bad('corners'); const ranges = []; let o = 24;
  for (let k = 0; k < 3; k++) {
    const n = corners[k], m = triangles[k] * 3, at = new Int16Array(n * 3), p = new Float32Array(n * 3), skull = new Uint16Array(n), tri = new Uint16Array(m), r = { p, skull, tri }; for (let c = 0; c < 3; c++, o += n * 2) in16(raw, o, n, at, 3, c);
    for (let j = 0; j < p.length; j += 3) { p[j] = at[j] * STEP; p[j + 1] = at[j + 1] * STEP; p[j + 2] = at[j + 2] * STEP + 1.6; }
    if (!bare) { r.n = slopesIn(raw, o, n); r.way = slopesIn(raw, o + n * 2, n); const uv = new Uint16Array(n * 2), f = r.uv = new Float32Array(n * 2); for (let c = 0; c < 2; c++) in16(raw, o + n * (4 + 2 * c), n, uv, 2, c); for (let i = 0; i < f.length; i++) f[i] = uv[i] / 65535; } o += n * 8;
    in16(raw, o, n, skull, 1, 0); o += n * 2; r.piece = raw.slice(o, o += n); if (bare) o += n; else r.open = raw.slice(o, o += n); if (!bare) { const t = r.tint = new Uint8Array(n * 3); for (let c = 0; c < 3; c++) for (let i = 0, x = 0; i < n; i++) t[i * 3 + c] = x = x + raw[o + c * n + i]; } o += n * 3;
    in16(raw, o, m, tri, 1, 0); o += m * 2; for (let i = 0; i < n; i++) if (skull[i] >= CORNERS || r.piece[i] > 3) bad('corners'); for (let i = 0; i < m; i++) if (tri[i] >= n) bad('triangles'); ranges.push(r);
  } return ranges;
}
// The first 32 bytes of such a part. Nothing is unpacked before it is known that no more than is allowed can come of it: `size` is what the corners must have when unpacked.
export function formHead(name, b) {
  if (b.length < FORM || !(b[0] === 1 || b[0] === 2 && name !== 'GLAS')) bad(name); const v = view(b), [size, a, c, d] = [12, 16, 20, 24].map(o => v.getUint32(o, true)); if (FORM + a + c + d !== b.length || size > 4 << 20) bad(name); let o = FORM; const cut = n => n ? b.subarray(o, o += n) : undefined;
  return { form: b[0], flags: b[1], kind: b[2], metal: b[3], frame: [b[4], b[5], b[6]], lens: [b[8], b[9], b[10], b[7]], size, packed: cut(a) || bad(name), colour: cut(c), cover: cut(d) };
}
// Strands (form 2): u16 how many, u16 how many points in all; for each its kind, points, width in .2 mm, bend in .1 mm, length of a bend in .5 mm; then x, y, z of all points (steps of STEP, differences, the first of each to the first of the one before; low bytes, then high ones); then red, green, blue
export function grownIn(name, raw) { const n = raw[0] | raw[1] << 8, T = raw[2] | raw[3] << 8; if (n > 4000 || T > 40000 || raw.length !== 4 + n * 5 + T * 9) bad(name); let all = 0; for (let k = 0; k < n; k++) { const m = raw[4 + n + k]; if (raw[4 + k] > 6 || m < 2 || m > 64) bad(name); all += m; } if (all !== T) bad(name); return raw; }
export function pointsOf(raw) { const n = raw[0] | raw[1] << 8, T = raw[2] | raw[3] << 8, many = raw.subarray(4 + n, 4 + 2 * n), p = new Float32Array(T * 3); for (let c = 0, o = 4 + n * 5; c < 3; c++, o += T * 2) { let first = 0, at = 0; for (const m of many) for (let i = 0, x = first; i < m; i++, at++) { x = (x + (raw[o + at] | raw[o + T + at] << 8)) << 16 >> 16; if (!i) first = x; p[at * 3 + c] = x * STEP + MIDDLE[c]; } } return p; }
// The colours of all their points, three bytes each, and back into the same strands
const colours = (raw, f) => { const n = raw[0] | raw[1] << 8, T = raw[2] | raw[3] << 8; for (let c = 0, o = 4 + n * 5 + T * 6; c < 3; c++, o += T) { let first = 0, at = 0; for (let k = 0; k < n; k++) for (let i = 0, x = first, m = raw[4 + n + k]; i < m; i++, at++) { x = f(o + at, at * 3 + c, x); if (!i) first = x; } } };
export function coloursIn(raw) { const c = new Uint8Array((raw[2] | raw[3] << 8) * 3); colours(raw, (o, i, x) => c[i] = x + raw[o]); return c; }
export function coloursOut(raw, c) { colours(raw, (o, i, x) => { raw[o] = c[i] - x; return c[i]; }); }
// Every second strand of them, each half as broad again: for a file that has become too large (prove.js)
export function thinner(raw) {
  const n = raw[0] | raw[1] << 8, T = raw[2] | raw[3] << 8, places = pointsOf(raw), tones = coloursIn(raw), keep = [], from = []; for (let k = 0, at = 0; k < n; at += raw[4 + n + k++]) if (!(k & 1)) { keep.push(k); from.push(at); }
  const m = keep.length, U = keep.reduce((s, k) => s + raw[4 + n + k], 0), b = new Uint8Array(4 + m * 5 + U * 9), c = new Uint8Array(U * 3); b.set([m, m >> 8, U, U >> 8]); keep.forEach((k, i) => { for (let q = 0; q < 5; q++) b[4 + q * m + i] = q === 2 ? Math.min(255, Math.round(raw[4 + q * n + k] * 1.5)) : raw[4 + q * n + k]; });
  for (let x = 0, o = 4 + m * 5; x < 3; x++, o += U * 2) { let first = 0, at = 0; keep.forEach((k, i) => { for (let j = 0, was = first; j < raw[4 + n + k]; j++, at++) { const v = Math.round((places[(from[i] + j) * 3 + x] - MIDDLE[x]) / STEP), d = v - was; if (!j) first = v; was = v; b[o + at] = d; b[o + U + at] = d >> 8; } }); }
  let at = 0; keep.forEach((k, i) => { for (let j = 0; j < raw[4 + n + k]; j++, at++) for (let x = 0; x < 3; x++) c[at * 3 + x] = tones[(from[i] + j) * 3 + x]; }); coloursOut(b, c); return b;
}
async function pieceOut(name, h) {
  const raw = h.grown || formOut(name, h.ranges, h), packed = await pack(raw), list = [packed, h.colour || [], h.cover || []], b = new Uint8Array(list.reduce((n, x) => n + x.length, FORM)), v = view(b), [r, g, u, density] = h.lens || [0, 0, 0, 0];
  b.set([h.grown ? 2 : 1, h.flags || 0, h.kind || 0, byte(h.metal || 0), ...(h.frame || [255, 255, 255]).map(byte), byte(density), byte(r), byte(g), byte(u)]); v.setUint32(12, raw.length, true); let o = FORM; list.forEach((x, i) => { v.setUint32(16 + i * 4, x.length, true); b.set(x, o); o += x.length; }); return b;
}
async function pieceIn(name, b) { const { packed, size, ...h } = formHead(name, b), raw = await unpack(packed, size); if (raw.length !== size) bad(name); if (h.form === 2) return { ...h, grown: grownIn(name, raw) }; return { ...h, ranges: formIn(name, raw) }; }

// ---- the whole
// ready parts [name, bytes] one behind the other, each at a multiple of 4, with their list before them
export function assemble(body, list) {
  let o = 8 + list.length * 12; const even = n => n + 3 & ~3, b = new Uint8Array(list.reduce((n, [, p]) => even(n) + p.length, o)), v = view(b), letters = (s, at) => { for (let i = 0; i < 4; i++) b[at + i] = s.charCodeAt(i); }; letters('HEAD', 0); b[4] = 2; b[5] = body; v.setUint16(6, list.length, true);
  list.forEach(([name, p], i) => { const at = 8 + i * 12; o = even(o); letters(name, at); v.setUint32(at + 4, o, true); v.setUint32(at + 8, p.length, true); b.set(p, o); o += p.length; }); return b;
}
export async function writeHead(parts, { body }) {
  const list = []; for (const name of NAMES) { const p = parts[name]; if (!p) continue; const b = name === 'MOVE' ? await pack(movesOut(p)) : name === 'OPEN' ? await pack(p.length === OPEN_SIZE ? p : bad(name)) : name === 'LIDS' ? await pack(lidsOut(p)) : name === 'TONE' ? toneOut(p) : name === 'KIND' ? kindOut(p) : name in TRIANGLES ? await pieceOut(name, p) : p; if (!b.length) bad(name + ' is empty'); list.push([name, b]); } return assemble(body, list);
}
export const isHead = b => b.length > 8 && b[0] === 72 && b[1] === 69 && b[2] === 65 && b[3] === 68 && b[4] === 2;
// {body, parts: Map of name -> bytes, not copied}: all of it inside of the file, nothing twice, nothing over another
export function partsOf(b) {
  if (!isHead(b)) bad('its beginning'); const v = view(b), n = v.getUint16(6, true), parts = new Map(), spans = []; if (n < 1 || n > MOST_PARTS || 8 + n * 12 > b.length) bad('its list');
  for (let i = 0, at = 8; i < n; i++, at += 12) { const name = String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]), o = v.getUint32(at + 4, true), l = v.getUint32(at + 8, true); if (!l || o < 8 + n * 12 || o + l > b.length || parts.has(name)) bad('its list'); parts.set(name, b.subarray(o, o + l)); spans.push([o, l]); }
  spans.sort((p, q) => p[0] - q[0]).forEach(([o], i) => { if (i && spans[i - 1][0] + spans[i - 1][1] > o) bad('its list'); }); return { body: b[5], parts };
}
const openIn = b => b.length === OPEN_SIZE ? b : bad('openness');
export async function readHead(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), { body, parts } = partsOf(b), h = { body };
  for (const [name, p] of parts) if (NAMES.includes(name)) h[name] = name === 'MOVE' ? movesIn(await unpack(p, MOVE_SIZE)) : name === 'OPEN' ? openIn(await unpack(p, OPEN_SIZE)) : name === 'LIDS' ? lidsIn(await unpack(p, LIDS_MOST)) : name === 'TONE' ? toneIn(p) : name === 'KIND' ? kindIn(p) : name in TRIANGLES ? await pieceIn(name, p) : p;
  return h;
}
export const SIZES = { MOVE: MOVE_SIZE, OPEN: OPEN_SIZE, LIDS: LIDS_MOST };
