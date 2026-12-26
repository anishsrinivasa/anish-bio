// The page's own small picture of a player: the same meshes and pictures as in the engine (web/bodies, made by tools/person/web_bodies.py), one WebGL2 context for all of them, copied into whichever canvas asks.
import { file as here } from './config.js';
export const WINDOW = [.29, .18, .64], SIZE = 512, SHAPE = 48;      // FACE_U, FACE_V, FACE_S in src/person.h: the part of a head's picture that a face fills
export const FACE = [[.611, .352, .231], [.156, .087, .055], [.440, .264, .192], [.429, .262, .191], [.107, .060, .038], [.105, .056, .036], [.366, .220, .153], [.381, .231, .165]];      // the skin in the middle of each head's picture, as in src/look.cpp
export const toLinear = s => s < .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4, toCode = l => l <= 0 ? 0 : l >= 1 ? 1 : l < .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055;
export const fromHex = h => [0, 2, 4].map(k => toLinear(parseInt(h.slice(k, k + 2), 16) / 255)), toHex = c => c.map(v => Math.round(toCode(v) * 255).toString(16).padStart(2, '0')).join('');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---- files
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make().catch(e => { kept.delete(key); throw e; })); return kept.get(key); };
async function get(p) { const r = await fetch(here(p)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; }
export const json = p => once(p, async () => (await get(p)).json());
export const body = n => once('body' + n, async () => {
  const b = await (await get(`bodies/${n}.bin`)).arrayBuffer(), l = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); let o = 4 + l;
  for (const p of head.parts) { p.corners = new Uint8Array(b, o + p.at, p.v * 16); p.index = new Uint16Array(b, o + p.at + p.v * 16, p.i); } return head;
});
export const image = p => once(p, async () => { const f = await (await get(p)).blob(); return createImageBitmap(f, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); });

// ---- who wears what: wears() in src/person.cpp and lookDraw() in src/look.cpp
export function dressed(look) {
  const b = Math.min(7, Math.max(0, look.body | 0)), w = new Set(look.wear || []), d = { body: b, hair: look.hair ? 1 : 0, height: clamp(look.height || 1, .84, 1.15), wide: clamp(look.wide || 1, .88, 1.12), outfit: look.outfit ?? 1, low: b ? clamp(look.low | 0, 0, 6) : 0, cap: Math.min(look.cap | 0, b ? 2 : 1) };
  d.hood = w.has('hood'); d.bag = w.has('bag'); d.coat = !!b && w.has('coat'); d.jacket = !!b && !d.coat && w.has('jacket'); d.scarf = !!b && w.has('scarf'); d.tote = !!b && w.has('tote'); d.sling = !!b && !d.bag && w.has('sling'); d.muffs = !!b && !d.cap && w.has('muffs');
  if (d.coat) d.outfit = 1; if (d.jacket) { d.outfit = 0; if (d.low < 5) d.low = 0; } if (d.coat || d.jacket || d.scarf) d.hood = false; if (d.outfit === 0) d.scarf = false; if (d.cap && b === 1) d.hair = 0;
  const pick = (k, lo, hi, usual) => Number.isInteger(look[k]) && look[k] >= lo && look[k] <= hi ? look[k] : usual; d.style = 0; d.over = pick('over', 3, 5, 5); d.vest = false;
  if (b) { const warm = d.outfit === 0, cool = d.outfit === 1; if (cool && typeof look.style === 'number') d.hood = false; d.style = d.outfit === 2 || d.coat || d.jacket ? 0 : warm ? pick('style', 0, 2, 0) : pick('style', 0, 5, d.hood ? 2 : 0); d.hood = cool && d.style === 2 && !d.scarf && !d.coat; d.vest = warm && !d.jacket && w.has('vest'); if (d.vest) d.style = 0; }
  const c = (k, other) => /^[0-9a-f]{6}$/i.test(look[k] || '') ? fromHex(look[k]) : other, cloth = v => { const l = v[0] * .3 + v[1] * .59 + v[2] * .11, k = l > .6 ? .6 / l : 1; return v.map(q => Math.max(.004, q * k)); };
  const skin = c('skin', null), plain = b ? [.78, .745, .725] : [.8, .8, .8], legs = cloth(c('legs', [.06, .10, .22]));
  d.denim = !!b && (d.low === 0 || d.low === 5) && !!pick('denim', 0, 1, legs[2] > legs[0] * 1.6 && legs[2] > .02 ? 1 : 0);
  d.tint = [skin ? skin.map((v, k) => clamp(v / FACE[b][k], .08, 9)) : plain, c('hairC', [.039, .028, .021]).map(v => v * 1.15), cloth(c('top', [.42, .40, .37])), !b ? [legs[0] / .088, legs[1] / .106, legs[2] / .150] : d.denim ? legs.map(v => v * 1.29) : legs, cloth(c('shoes', [.5, .49, .46])), cloth(c('bagC', [.02, .02, .025])), cloth(c('capC', [.17, .03, .05])), [1, 1, 1], cloth(c('skirt', [.015, .015, .018]))];
  return d;
}
function wears(n, d, capped) {
  const season = n.includes('_summer') ? 0 : n.includes('_autumn') ? 1 : n.includes('_winter') ? 2 : -1, is = w => n.startsWith(w), low = { legs: 1, legsshort: 2, legswide: 32, legsfit: 64, bare: 6, tights: 24, skirt: 12, skirtlong: 16, shoes: 127 }[n], longHair = d.body === 2 && !d.hair;
  if (n === 'top_under') return d.jacket; if (n === 'top_summer' && d.jacket) return false;      // the same shirt, made to lie under a jacket (web_bodies.py)
  if (n === 'top_autumn' && d.coat || (n === 'top_summer' || n === 'hands_summer') && d.vest) return false; if (season >= 0 && season !== (d.jacket && (is('bag') || is('sling')) ? 1 : d.outfit)) return false; if (low && !(low >> d.low & 1)) return false;
  if (is('hair')) { if (+n[4] !== d.hair) return false; return n.endsWith('cap') ? !!d.cap : n.endsWith('top') ? !d.cap : !d.cap || !capped; }
  if (n === 'topvest' || n === 'handsvest') return d.outfit === 0 && !d.jacket && d.vest;
  if (n === 'collarwinter') return d.outfit === 2 && !d.scarf; if (is('jcollar')) return d.jacket && !d.scarf && (d.over === 5 ? n === 'jcollarup' : n === 'jcollarfold' && !longHair);
  if (is('collar')) return d.outfit === 1 && !d.jacket && !d.scarf && (n === 'collarup' ? !d.coat && d.style === 5 : !longHair && (d.coat || d.style === 3 || d.style === 4));
  return n === 'muffs' ? d.muffs : n === 'peak' ? d.cap === 2 : n === 'cap' ? d.cap === 1 : n === 'tote' ? d.tote : n === 'jacket' ? d.jacket : is('bag') ? d.bag : is('topb') ? d.hood : is('sling') ? d.sling : is('coat') ? d.coat : is('scarf') ? d.scarf : true;
}

// which picture of its cut a piece of the cast's clothes has, and what is sewn or printed on it: 1 stitches and metal, 2 letters (person.vert, loadPeople() in src/person.cpp)
function cut(p, d) {
  const n = p.name, is = w => n.startsWith(w); if (!d.body || is('topb') || n === 'top_winter' || !/[a-z]0$/.test(p.pic)) return [p.pic, 0]; const of = k => p.pic.slice(0, -1) + k;
  if (is('jacket') || is('jcollar')) return [of(d.over), 1]; if (is('legs')) return [of(d.denim ? 0 : 1), 1]; if (is('top') || n === 'coatup' || is('collar') && n !== 'collarwinter') { const s = d.outfit === 2 || d.coat ? 0 : d.outfit === 0 ? Math.min(d.style, 2) : d.style; return [of(s), s === 3 ? 1 : 2]; } return [p.pic, 0];
}

// ---- drawing
const VERT = `#version 300 es
layout(location = 0) in vec3 aP; layout(location = 1) in vec4 aN; layout(location = 2) in vec2 aUV; uniform mat4 uM; uniform vec3 uSize; uniform vec2 uTurn; out vec3 vP, vN, vR; out vec2 vUV; out float vOpen;
vec3 turn(vec3 v) { return vec3(v.x * uTurn.x - v.y * uTurn.y, v.x * uTurn.y + v.y * uTurn.x, v.z); }
void main() { vR = aP * 1e-4; vP = turn(aP * uSize); vN = turn(aN.xyz / uSize); vUV = aUV; vOpen = aN.w < 0. ? aN.w + 256. / 127. : aN.w; vOpen *= 127. / 255.; gl_Position = uM * vec4(vP, 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 vP, vN, vR; uniform vec2 uJaw; in vec2 vUV; in float vOpen; uniform sampler2D uC, uN, uFace; uniform vec3 uTint, uHair, uEye; uniform vec4 uAt; uniform int uKind, uSewn, uHead; out vec4 o;      // uAt: the window of a face in the picture, w 1 when there is one
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float gleam = 1.;      // cloth and hair throw back less than their smooth meshes would: colours lay under a grey haze
vec3 light(vec3 N, vec3 V, vec3 L, vec3 c, vec3 alb, float rough, float f0, vec3 wrap) {
  float nl = dot(N, L); vec3 dif = max((nl + wrap) / (1. + wrap), 0.), H = normalize(L + V); float a = rough * rough, a2 = a * a, nh = max(dot(N, H), 0.), nv = max(dot(N, V), .05), l = max(nl, 0.), d = nh * nh * (a2 - 1.) + 1., k = (a + 1.) * (a + 1.) / 8.;
  float s = a2 / (3.1416 * d * d) * .25 / ((nv * (1. - k) + k) * (l * (1. - k) + k)) * (f0 + (1. - f0) * pow(1. - max(dot(H, V), 0.), 5.)); return c * (alb * dif / 3.1416 + min(s, 6.) * l * gleam); }
void main() {
  vec4 c = texture(uC, vUV), t = texture(uN, vUV); bool hair = uKind == 2, skin = uKind == 9 || uKind == 1; vec3 N = normalize(vN), V = normalize(uEye - vP), alb = c.rgb * uTint; if (!gl_FrontFacing && !hair) N = -N;
  ivec2 px2 = ivec2(gl_FragCoord.xy) & 1; float th = (float(px2.x ^ px2.y) * 2. + float(px2.y) + .5) / 4.;      // four thresholds for four neighbours: twice as many pixels are drawn as shown, so hair that is half there comes out half there
  if (hair) { bool brow = uTint.g < -.5; if (brow) alb = uHair * vec3(1.04, 1., .92) * (.34 + .28 * noise(vUV * 700.)) / (1. + 3.5 * uHair.g); else { float st = noise(vec2(vUV.x * 900., vUV.y * 26.)); alb *= (.62 + .55 * st) * (.72 + .5 * noise(vec2(vUV.x * 90. + 3., vUV.y * 9.))); alb *= pow(max(c.g, .02) * 6.2, -.40 * smoothstep(.12, .45, uTint.g)); } float e = brow ? vUV.y < .5 ? .86 : vUV.y > .80 || vUV.x > .87 ? .55 : 1. : smoothstep(-.02, .30, abs(dot(N, V)) + .06); if (c.a * e < (brow ? th : mix(.20, .60, th))) discard; }
  if (uSewn > 0) { float m = clamp((c.r - c.b) * 1.47, 0., 1.), pale = dot(uTint, vec3(.3, .59, .11)); alb = mix(c.rrr * uTint, uSewn == 1 ? vec3(.36, .25, .14) * (.35 + .65 * smoothstep(.0, .2, pale)) : pale > .16 ? vec3(.035, .045, .09) : vec3(.44, .43, .40), m); }      // print, stitches, buttons: as in person.frag
  float rough = t.b, own = skin ? smoothstep(.70, .97, t.b) : 0.; alb = mix(alb, uHair * (uHead > 0 ? .09 + .15 * noise(vUV * 900.) : .16 + .30 * noise(vUV * 900.)), own * .97);
  vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUV), uy = dFdy(vUV); vec3 a = cross(py, N), b = cross(N, px), T = a * ux.x + b * uy.x, B = -(a * ux.y + b * uy.y); float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)), bump = skin ? .52 : 1.; 
  if (uAt.w > .5) {
    if (skin) { vec2 q = (vUV - uAt.xy) / uAt.z, m = abs(q * 2. - 1.); m *= m; float k = smoothstep(.98, .84, sqrt(sqrt(dot(m, m)))); alb = mix(alb, textureGrad(uFace, q, ux / uAt.z, uy / uAt.z).rgb, k); }
    else if (uKind == 3) { float r = min(distance(vUV, vec2(.3535, .1484)), distance(vUV, vec2(.1465, .3535))), l = dot(c.rgb, vec3(.3, .59, .11)); alb = mix(alb, textureLod(uFace, vec2(.02), 0.).rgb * min(l * 33., 2.5), smoothstep(.0519, .0472, r) * smoothstep(.0143, .0177, r)); }
  }
  if (skin) {      // as in shaders/person.frag: blood under thin skin, no green and no mauve in it, and what the curve of a camera takes out of light colours given back
    float l = dot(alb, vec3(.3, .59, .11)), red = .2 * (noise(vUV * 90.) * .6 + noise(vUV * 230.) * .4 - .5); if (uHead > 0) { vec2 u = vec2(vUV.x, abs(vUV.y - .498)), a = (u - vec2(.595, .100)) / vec2(.085, .066), b = (u - vec2(.585, 0.)) / vec2(.030), d = (u - vec2(.477, .32)) / vec2(.07, .05), e = (u - vec2(.710, 0.)) / vec2(.036, .038); float lip = exp(-pow(dot(e, e), 2.)); red += .10 + .24 * exp(-dot(a, a)) + .22 * exp(-dot(b, b)) + .42 * exp(-dot(d, d)) + .60 * lip; alb *= mix(vec3(1.), vec3(.93, .79, .80), lip); }
    alb *= exp(-red * (smoothstep(.015, .20, l) * .75 + .25) * vec3(-.02, .17, .13)); float g = alb.g / max(alb.r, 1e-4), v = alb.b / max(alb.g, 1e-4), is = smoothstep(1.02, .90, v) * smoothstep(1.05, .95, g); if (g > .60) alb.g *= mix(1., (.60 + (g - .60) * .35) / g, is); if (v > .70) alb.b *= mix(1., (.70 + (v - .70) * .35) / v, is);
    l = dot(alb, vec3(.3, .59, .11)); alb = max(l + (alb - l) * 1.05, alb * .3); if (uHead > 0) alb = mix(alb, dot(alb, vec3(.3, .59, .11)) * vec3(1.50, .82, .55), .8 * smoothstep(.36, .30, vUV.x)); if (uHead > 0) alb = mix(alb, uHair * vec3(.52, .46, .39) + alb * .18, .85 * smoothstep(.276, .226, vUV.x)); }
  if (skin && !gl_FrontFacing) { alb *= .04; rough = 1.; }      // the inside of a head, between the lips
  vec2 q = (t.rg * 2. - 1.) * bump; N = normalize(N * sqrt(max(.05, 1. - dot(q, q))) + (T * q.x + B * q.y) * s); if (skin) rough = min(1., rough + .15); if (hair) rough = .35 + .6 * t.b; if (uKind == 3) rough = .16;
  gleam = hair ? .55 : skin || uKind == 3 ? .8 : .35; float open = uKind == 3 ? c.a * .85 : mix(1., pow(vOpen, 1.7), .85), f0 = uKind == 3 ? .03 : .035; vec3 wrap = skin ? vec3(.34, .17, .11) : vec3(.05);
  if (skin) { float in_ = max(1. - length(vec2((vR.x - uJaw.x) / .092, vR.y / .064)), 0.) * .078, z = uJaw.y - vR.z, dn = max(z, 0.) + .008; open *= mix(1., dn / sqrt(dn * dn + in_ * in_), .72 * smoothstep(-.006, .008, z) * smoothstep(.25, .13, z)); }      // the jaw before the sky over the throat
  vec3 up = mix(vec3(.30, .27, .25), vec3(.62, .70, .84), N.z * .5 + .5) * open * .95, col = alb * up; float fr = pow(1. - max(dot(N, V), 0.), 5.); vec3 R = reflect(-V, N); col += up * (f0 + .5 * fr * (1. - rough)) * (hair ? .14 : uKind == 3 ? .8 * smoothstep(.12, .34, R.z) * smoothstep(.72, .50, R.z) : skin ? .34 : .16);
  col += light(N, V, normalize(vec3(.62, .60, .52)), vec3(3.5, 3.25, 2.9), alb, rough, f0, wrap) * open; col += light(N, V, normalize(vec3(.70, -.72, .16)), vec3(.85, .95, 1.15), alb, rough, f0, wrap) * open; col += light(N, V, normalize(vec3(-.75, -.42, .50)), vec3(2.0, 2.1, 2.3), alb, rough, f0, vec3(0.)) * open;
  col *= 1.02; col = col * (1. + col * .10) / (1. + col * .52); col = mix(col, col * smoothstep(-.10, .30, col), .35); o = vec4(mix(1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, col * 12.92, vec3(lessThan(col, vec3(.0031308)))), 1.); }`;
let G = null, users = 0, rest = 0;
const use = () => { users++; clearTimeout(rest); }, unuse = () => { if (!--users) rest = setTimeout(letGo, 3e4); };      // half a minute after the last picture the memory of the card is given back: the walk itself wants it
export function letGo() { clearTimeout(rest); if (!users && G) { G.gl.getExtension('WEBGL_lose_context')?.loseContext(); G.canvas.width = G.canvas.height = 1; G = null; } }
function stage() {
  if (G && !G.gl.isContextLost()) return G; const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) throw new Error('This browser cannot draw in three dimensions (WebGL 2).');
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); gl.useProgram(p);
  const u = {}; for (const n of ['uM', 'uSize', 'uTurn', 'uC', 'uN', 'uFace', 'uTint', 'uHair', 'uEye', 'uAt', 'uKind', 'uSewn', 'uHead', 'uJaw']) u[n] = gl.getUniformLocation(p, n); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uN, 1); gl.uniform1i(u.uFace, 2); return G = { canvas, gl, u, tex: new Map() };
}
function texture(from, srgb) {
  const { gl } = G, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); const f = srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8;
  if (from.data) gl.texImage2D(gl.TEXTURE_2D, 0, f, from.width, from.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(from.data.buffer, from.data.byteOffset, from.data.length)); else gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, from);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
}
const shared = async (name, srgb) => { const im = await image(`bodies/${name}.webp`); stage(); if (!G.tex.has(name)) G.tex.set(name, texture(im, srgb)); return G.tex.get(name); };

// the corners of a head, moved by the map of a face, with new normals
export function moved(part, shape) {
  const out = new Uint8Array(part.corners), v = new Int16Array(out.buffer), uv = new Uint16Array(out.buffer), nb = new Int8Array(out.buffer), n = part.v; if (!shape) return out; const at = (x, y, c) => shape[(clamp(y, 0, SHAPE - 1) * SHAPE + clamp(x, 0, SHAPE - 1)) * 3 + c];
  const normals = () => { const s = new Map(), id = new Int32Array(n), N = []; for (let i = 0; i < n; i++) { const k = Math.round(part.p0[i * 3] / 1) + ',' + Math.round(part.p0[i * 3 + 1]) + ',' + Math.round(part.p0[i * 3 + 2]); if (!s.has(k)) { s.set(k, s.size); N.push(0, 0, 0); } id[i] = s.get(k); }
    for (let t = 0; t < part.i; t += 3) { const [a, b, c] = [0, 1, 2].map(k => part.index[t + k]), e = k => v[b * 8 + k] - v[a * 8 + k], f = k => v[c * 8 + k] - v[a * 8 + k], x = e(1) * f(2) - e(2) * f(1), y = e(2) * f(0) - e(0) * f(2), z = e(0) * f(1) - e(1) * f(0); for (const q of [a, b, c]) { N[id[q] * 3] += x; N[id[q] * 3 + 1] += y; N[id[q] * 3 + 2] += z; } }
    return i => { const k = id[i] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; return [N[k] / l, N[k + 1] / l, N[k + 2] / l]; }; };
  part.p0 ||= Float32Array.from({ length: n * 3 }, (_, i) => v[(i / 3 | 0) * 8 + i % 3]); const before = part.n0 ||= normals();
  for (let i = 0; i < n; i++) { const x = (uv[i * 8 + 6] / 65535 - WINDOW[0]) / WINDOW[2] * SHAPE - .5, y = (uv[i * 8 + 7] / 65535 - WINDOW[1]) / WINDOW[2] * SHAPE - .5, i0 = Math.floor(x), j0 = Math.floor(y), a = x - i0, b = y - j0; if (x < -.5 || y < -.5 || x > SHAPE - .5 || y > SHAPE - .5) continue;
    for (let c = 0; c < 3; c++) v[i * 8 + c] += Math.round((at(i0, j0, c) * (1 - a) * (1 - b) + at(i0 + 1, j0, c) * a * (1 - b) + at(i0, j0 + 1, c) * (1 - a) * b + at(i0 + 1, j0 + 1, c) * a * b) * 300 / 127); }
  const after = normals(); for (let i = 0; i < n; i++) { const p = before(i), q = after(i), o = i * 16 + 8, w = [0, 1, 2].map(c => nb[o + c] / 127 + q[c] - p[c]), l = Math.hypot(...w) || 1; for (let c = 0; c < 3; c++) nb[o + c] = Math.round(w[c] / l * 127); } return out;
}
async function prepare(look, face) {      // everything on the card that this picture needs; face: {rgba, shape} or null
  const d = dressed(look), b = await body(d.body); stage(); const capped = b.parts.some(p => p.name === `hair${d.hair}cap`), parts = b.parts.filter(p => wears(p.name, d, capped)), own = [];
  const jobs = await Promise.all(parts.map(async p => { const [pic, sewn] = cut(p, d); return { p, sewn, c: await shared(pic + '_c', true), n: await shared(pic + '_n', false) }; })), { gl } = stage();
  for (const j of jobs) { const { p } = j; j.vao = gl.createVertexArray(); gl.bindVertexArray(j.vao); const v = gl.createBuffer(), i = gl.createBuffer(); own.push(v, i); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, p.name === 'head' && face ? moved(p, face.shape) : p.corners, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.index, gl.STATIC_DRAW);
    for (const [k, n, t, nm, o] of [[0, 3, gl.SHORT, false, 0], [1, 4, gl.BYTE, true, 8], [2, 2, gl.UNSIGNED_SHORT, true, 12]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, t, nm, 16, o); } } gl.bindVertexArray(null);
  const f = face ? texture({ data: face.rgba, width: SIZE, height: SIZE }, true) : null, eyes = b.eyes[0]; return { d, jobs, f, eyes, free() { for (const o of own) gl.deleteBuffer(o); for (const j of jobs) gl.deleteVertexArray(j.vao); if (f) gl.deleteTexture(f); } };
}
const FINE = (w, h) => w * h > 9e5 ? 1 : 2;
function paint(s, w, h, yaw, tilt, whole) {      // yaw: how far the person is turned, radians; FINE times as large as it is asked for
  { const k = FINE(w, h); w *= k; h *= k; }
  const { gl, u, canvas } = stage(); if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); } gl.viewport(0, canvas.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - h, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
  const { d } = s, H = d.height, tall = whole ? 1.98 * H : .46 * H, mid = whole ? .90 * H : (s.eyes[2] - .075) * H, near = whole ? 4.4 : 1.35, a = w / h, half = Math.max(tall / 2, (whole ? .42 : .20) * H / a), f = near / half, eye = [near * Math.cos(tilt), 0, mid + near * Math.sin(tilt)], c = Math.cos(tilt), n = Math.sin(tilt), z0 = near - 1, z1 = near + 1.2;
  // the camera stands on +x and looks back at the person: right of the picture is +y
  const R = [[0, 1, 0], [-n, 0, c], [c, 0, n]], V = R.map(r => [...r, -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2])]), P = [V[0].map(v => v * f / a), V[1].map(v => v * f), V[2].map((v, k) => v * (z1 + z0) / (z0 - z1) + (k === 3 ? 2 * z1 * z0 / (z0 - z1) : 0)), V[2].map(v => -v)], M = new Float32Array(16); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) M[k * 4 + r] = P[r][k];
  gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3f(u.uSize, d.wide * H * 1e-4, d.wide * H * 1e-4, H * 1e-4); gl.uniform2f(u.uTurn, Math.cos(yaw), Math.sin(yaw)); gl.uniform3f(u.uEye, ...eye); gl.uniform3f(u.uHair, ...d.tint[1]); gl.uniform2f(u.uJaw, s.eyes[0] - .072, s.eyes[2] - .096);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.f); for (const j of s.jobs) { const { p } = j, brow = p.name.startsWith('brows'); if (brow && s.f && p.name === 'brows') continue; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, j.c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, j.n); gl.uniform3f(u.uTint, ...(brow ? [-1, -1, -1] : d.tint[p.tint] || [1, 1, 1]));
    gl.uniform1i(u.uKind, p.kind); gl.uniform1i(u.uSewn, j.sewn); gl.uniform1i(u.uHead, p.name === 'head' ? 1 : 0); gl.uniform4f(u.uAt, ...WINDOW, s.f && (p.name === 'head' || p.kind === 3) ? 1 : 0); gl.bindVertexArray(j.vao); gl.drawElements(gl.TRIANGLES, p.i, gl.UNSIGNED_SHORT, 0); } gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); return canvas;
}
const faceOf = async face => !face ? null : face.rgba ? face : decodeFace(face);
// Draws the player into the canvas until stop() is called; turns slowly, or towards the pointer. face: bytes of docs/ONLINE.md, or what decodeFace() gives, or null. how.body: from head to foot, else head and shoulders
export async function portrait(canvas, look, face = null, how = {}) {
  use(); let s; try { s = await prepare(look, await faceOf(face)); } catch (e) { unuse(); throw e; } let on = true, yaw = .35, tilt = 0, to = null, t0 = performance.now(), last = 0; const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point = e => { const r = canvas.getBoundingClientRect(); to = [clamp((e.clientX - r.left - r.width / 2) / r.width, -1.2, 1.2), clamp((e.clientY - r.top - r.height / 2) / r.height, -1, 1), performance.now()]; }; addEventListener('pointermove', point, { passive: true });
  const step = now => {
    if (!on) return; requestAnimationFrame(step); if (now - last < 30 || !canvas.isConnected && last) return; const dt = Math.min(.1, (now - last) / 1000); last = now; const k = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth ? Math.round(canvas.clientWidth * k) : canvas.width, h = canvas.clientHeight ? Math.round(canvas.clientHeight * k) : canvas.height; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const idle = !to || now - to[2] > 4000, y = idle ? calm ? .3 : .55 * Math.sin((now - t0) / 2600 + .7) : to[0] * .85, x = idle ? .02 : to[1] * .22; yaw += (y - yaw) * Math.min(1, dt * 4); tilt += (x - tilt) * Math.min(1, dt * 4);
    try { const c = paint(s, w, h, yaw, tilt, how.body); g.clearRect(0, 0, w, h); g.drawImage(c, 0, 0, w * FINE(w, h), h * FINE(w, h), 0, 0, w, h); } catch (e) { on = false; console.warn(e); }
  }; requestAnimationFrame(step);
  let done = false; return { stop() { if (done) return; done = true; on = false; if (G) s.free(); unuse(); removeEventListener('pointermove', point); }, async set(look, face) { const n = await prepare(look, await faceOf(face)); if (done) return n.free(); s.free(); s = n; } };
}
// one still picture, as a canvas
export async function still(look, face = null, { width = 480, height = 600, yaw = .3, tilt = 0, body = false } = {}) {
  use(); try { const s = await prepare(look, await faceOf(face)), c = document.createElement('canvas'); c.width = width; c.height = height; const from = paint(s, width, height, yaw, tilt, body); { const k = FINE(width, height); c.getContext('2d').drawImage(from, 0, 0, width * k, height * k, 0, 0, width, height); } s.free(); return c; } finally { unuse(); }
}
// the file of a face (docs/ONLINE.md) -> {body, rgba: 512 x 512 x 4, shape: 48 x 48 x 3}, as the engine takes them
export async function decodeFace(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'FACE' && b[4] === 1 ? v.getUint32(8, true) : 0; if (!n || b.length < 12 + n + SHAPE * SHAPE * 3) throw new Error('not a face');
  const im = await createImageBitmap(new Blob([b.subarray(12, 12 + n)], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, SIZE, SIZE); im.close?.();
  const d = g.getImageData(0, 0, SIZE, SIZE).data; return { body: b[5], rgba: new Uint8Array(d.buffer, d.byteOffset, d.length), shape: new Int8Array(b.slice(12 + n, 12 + n + SHAPE * SHAPE * 3).buffer) };
}
