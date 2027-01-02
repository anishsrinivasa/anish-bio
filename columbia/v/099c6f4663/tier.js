// How much this device can be asked to draw, for web_start and web_tier of the engine (src/quality.h): 0 a telephone or a weak laptop, 1 an ordinary computer or tablet, 2 a computer with a strong graphics card.
//   guessTier(gl)       by the name of the graphics card, the memory and the kind of device; null: nothing can be done here
//   trial()             half a second of drawing, timed: {fill, tri, band}, or null where that cannot be told
//   decide(guess, speed, screen)      both together: {tier, share, more}. more: a quick telephone, which gets more pixels, or a strong computer, which begins with Standard and grows (quality.cpp: inHand). share: of the lines the engine would draw at most; it starts with so many and takes more by itself when there is room (src/hold.cpp)
// Only a beginning: the engine draws fewer pixels by itself when pictures come late, and the menu offers all three.
const STRONG = /RTX|GTX\s*(9[78]0|1[0-9]{3})|TITAN|Quadro (P[2-9]|T|RTX)|Radeon (Pro|RX\s*([5-9]\d{3}|[67]\d{2}|5[6-9]\d|Vega))|Arc(\(TM\))? [AB]\d|Apple M\d+ (Pro|Max|Ultra)|Apple M[3-9]/i;
// Of the strong ones those that are not: two to four GB of their own, of which High alone wants some 2.5, and less quick than an Apple M1, which begins at Standard as well. The trial still lifts one that is quick enough
const LITTLE = /GTX\s*(9[0-6]0|10[0-5]0|16[35]0)|Quadro (P\d{3}|T\d{3})\b|Radeon (Pro (4\d{2}|5[0-6]\d|WX\s*\d{4})X?|RX\s*5[56]\dX?)\b/i;
const WEAK = /SwiftShader|llvmpipe|Basic Render|Software|HD Graphics (?!7)|GMA|Mali-(4|T|G[35]\d\b)|Adreno \(TM\) [3-6]\d{2}|PowerVR|Radeon (HD|R[2-7])|GeForce (GT |[2-8]\d{2}M?\b|9[1-4]0MX?\b)/i;
// Telephones that can hold an ordinary computer's world at 60, as a guess to begin with: Snapdragon 8 from its first generation on, the large chips of MediaTek and the newer ones of Samsung. Not Adreno 710, 720 and 810, which carry the same first digit and are a quarter as quick; Apple never says which chip it is
const HAND = /Adreno \(TM\) (7[3-9]\d|8[2-9]\d)|Immortalis|Mali-G(720|725|925)|Xclipse 9[4-9]\d/i;
// Strong computers by their name: those of MIGHTY as a first guess, which the trial has to confirm; those of TOP are so far above what Standard asks that a slow trial only says that they run on a battery, at half their clock or less, so they are believed. HIDDEN: Safari on any Mac, where only the trial can tell
const MIGHTY = /Apple M(\d+ (Pro|Max|Ultra)|[3-9]|\d\d)|RTX\s*[345]0\d0|Radeon RX\s*(6[6-9]\d0|7\d{3}|90\d0)|Arc(\(TM\))? [AB]\d/i, TOP = /Apple M(\d+ (Max|Ultra)|([3-9]|\d\d) Pro)|RTX\s*(30[789]0|[45]0[6-9]0)|Radeon RX\s*(6[89]\d0|7[789]\d0|90\d0)/i, HIDDEN = /^Apple GPU$/;
const SOFT = /SwiftShader|llvmpipe|Basic Render|Software/i;      // the processor draws: nothing to measure
export const NAMES = ['Light', 'Standard', 'High'];
// A tablet begins with the least, whatever its card is called: no real one has been weighed yet, and the trial still lifts a quick one to Standard
export function deviceTier(renderer, { phone = false, tablet = false, memory = 8, float = true } = {}) {
  if (phone) return +(float && memory >= 8 && HAND.test(renderer));
  if (tablet || !float || memory <= 2 || WEAK.test(renderer)) return 0;
  return STRONG.test(renderer) && !LITTLE.test(renderer) && memory > 4 ? 2 : 1;
}
const context = () => document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance', antialias: false, alpha: false, depth: false });
const letGo = gl => gl.getExtension('WEBGL_lose_context')?.loseContext();
// gl: any WebGL2 context, or none: then one is made and given back
// What the browser says about the device; no graphics needed. Tablets like to pass for a computer: Apple's for a Mac, Android's for Linux, but a Mac has no touch screen and a computer's first pointer is not a finger
export function device() {
  const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1, phone = navigator.userAgentData?.mobile ?? /iPhone|iPod|Android.*Mobile/.test(ua);
  return { phone, tablet: !phone && (/iPad|Android/.test(ua) || touch && (/Macintosh/.test(ua) || /X11; Linux/.test(ua) && matchMedia('(pointer:coarse)').matches)) };
}
export const memoryOf = (d = device()) => navigator.deviceMemory ?? (d.phone || d.tablet ? 4 : 8);      // GB. Safari and Firefox never tell: a telephone or a tablet is then taken for four, a computer for eight as before
export function guessTier(gl) {
  const mine = !gl; gl ||= context(); if (!gl) return null; // no WebGL 2: nothing can be done here
  const info = gl.getExtension('WEBGL_debug_renderer_info'), renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), float = !!gl.getExtension('EXT_color_buffer_float'), half = !!gl.getExtension('EXT_color_buffer_half_float');
  const { phone, tablet } = device(), memory = memoryOf({ phone, tablet });
  if (mine) letGo(gl);
  // the most a quick card may be given: what a telephone or a small memory cannot hold does not get better by drawing it quickly
  const most = phone || !float || memory <= 2 ? 0 : tablet || memory <= 4 ? 1 : 2;      // telephones, 1 January 2027: as a Galaxy S25 Ultra on a Mac slowed to half, Standard came down to 30 pictures a second and asked for 2.3 GB; the small world with more pixels held 60. Once Standard holds it too: 1 where a telephone tells of 8 GB. Apple's tell nothing, and Safari ends a page that holds too much
  return !float && !half ? null : { tier: deviceTier(renderer, { phone, tablet, memory, float }), quick: phone && float && HAND.test(renderer) /* whatever it tells of its memory: over plain http nothing */, most, renderer, phone, tablet, soft: SOFT.test(renderer), strong: most < 2 || WEAK.test(renderer) || LITTLE.test(renderer) ? -1 : TOP.test(renderer) ? 2 : +MIGHTY.test(renderer), hidden: most > 1 && HIDDEN.test(renderer) };      // strong: -1 never, 0 if the trial says so, 1 until it says no, 2 whatever it says
}

// ---- the trial: what the engine asks of a card, in three small loads. Everything is blended onto what is there already, or a card that sees that it is covered later would not draw it at all.
const HEAD = '#version 300 es\nprecision highp float;\n', FULL = HEAD + 'out vec2 uv; flat out float turn; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; uv = p * .5 + .5; turn = fract(float(gl_InstanceID) * .618034); gl_Position = vec4(p, 0, 1); }';
// a surface as in shaders/: layers of a material with patterns made of numbers, a soft shadow, two lights
const SURFACE = HEAD + `uniform sampler2D a; in vec2 uv; flat in float turn; out vec4 o;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main() {
  vec2 p = uv * 6. + turn; vec3 c = vec3(0), N = vec3(0, 0, 1), V = normalize(vec3(uv - .5, 1)), sum = vec3(0); float r = .3, s = 0.;
  for (int k = 0; k < 4; k++) { vec4 q = texture(a, p), w = texture(a, p * 1.7 + q.xy * .02); c += q.rgb * w.a; N.xy += w.xy - .5; r += q.a * .1; p = p * 1.9 + n(p * 3.) * .01; }
  for (int k = 0; k < 8; k++) s += step(texture(a, uv * 2. + vec2(k & 3, k >> 2) * .004 + turn).r, .5);
  N = normalize(N); for (int k = 0; k < 2; k++) { vec3 L = normalize(vec3(k, 1 - k, 1.5)), H = normalize(L + V); float nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), .001), q = r * r * r * r, d = nh * nh * (q - 1.) + 1., g = r * r * .5; sum += nl * (c / 3.14 + q / (3.14 * d * d) * .25 / mix(nv, 1., g) / mix(nl, 1., g) * (.04 + .96 * pow(1. - max(dot(V, H), 0.), 5.))); }
  o = vec4(sum * s * .01, .01); }`;
// small triangles, one or two pixels each, turned twice as the engine's are
const SMALL = HEAD + 'layout(location = 0) in vec2 at; uniform mat4 m, v; out vec3 nrm, pos; out vec2 uv; void main() { vec2 q = at * 2. - 1.; vec3 e = normalize(vec3(q, 1.2 - abs(q.x) - abs(q.y))); vec4 w = m * vec4(at + sin(at.yx * 9.) * .01, 0, 1); w.xy += vec2(gl_InstanceID % 4, gl_InstanceID / 4 % 2) * vec2(.5, 1); nrm = mat3(m) * e; pos = w.xyz; uv = at; gl_Position = v * w; }';
const PLAIN = HEAD + 'in vec3 nrm, pos; in vec2 uv; out vec4 o; void main() { o = vec4(abs(normalize(nrm)) * .01 + pos * .001, uv.x * .01); }';
// putting big pictures of numbers together, as the last steps of a frame do
const PICTURES = HEAD + 'uniform sampler2D a, b; in vec2 uv; flat in float turn; out vec4 o; void main() { vec2 p = uv + vec2(turn, turn * 3.); o = (texture(a, p) + texture(b, p.yx * .97) + texture(a, p + .37) + texture(b, p + .61)) * .01; }';

const now = () => performance.now(), breath = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
function beat() { let least = 1e9; const end = now() + 12; for (let was = now(), n = 0; n < 4;) { const t = now(); if (t !== was) { least = Math.min(least, t - was); was = t; n++; } if (t > end) break; } return least; }      // how finely this browser lets a page tell the time
// -> {fill: million pixels a second, tri: million triangles a second, band: gigabytes a second, ms: how long it took}, or null. Never longer than `most` ms, but for one load that is under way.
export async function trial(most = 650) {
  const t0 = now(), end = t0 + most; let gl = null; try {
    const tick = Math.max(.005, beat()); if (tick > 4 || !(gl = context())) return null;
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); const side = gl.getExtension('KHR_parallel_shader_compile');
    const make = (v, f) => { const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; }, P = [make(FULL, SURFACE), make(SMALL, PLAIN), make(FULL, PICTURES)];
    if (side) while (P.some(p => !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR))) { if (now() - t0 > most * .45) return null; await new Promise(r => setTimeout(r, 4)); }
    if (P.some(p => !gl.getProgramParameter(p, gl.LINK_STATUS))) return null;
    const picture = (w, h, kind, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, data ? 10 : 1, kind, w, h); if (data) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; }, onto = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? f : null; };
    const grain = new Uint32Array(512 * 512); for (let i = 0, z = 1; i < grain.length; i++) { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; grain[i] = z; } const noise = picture(512, 512, gl.RGBA8, new Uint8Array(grain.buffer)), small = onto(picture(512, 256, gl.RGBA8));
    const N = 64, grid = new Float32Array(N * N * 2), idx = new Uint16Array((N - 1) * (N - 1) * 6); for (let i = 0; i < N * N; i++) { grid[2 * i] = i % N / (N - 1); grid[2 * i + 1] = (i / N | 0) / (N - 1); } for (let y = 0, k = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const a = y * N + x; for (const c of [a, a + 1, a + N, a + 1, a + N + 1, a + N]) idx[k++] = c; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const u = (p, n) => gl.getUniformLocation(p, n), c1 = new Uint8Array(4), c2 = new Float32Array(4); let wide = false; const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, wide ? gl.FLOAT : gl.UNSIGNED_BYTE, wide ? c2 : c1);      // waits until the card has drawn everything
    let size = [512, 256]; const EIGHTH = idx.length / 24 * 3 | 0;      // loads are counted in eighths of a picture or of the net, so that a slow card is not kept busy for long by the first one
    const fill = n => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, size[0], n < 8 ? size[1] / 8 * n : size[1]); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, Math.max(1, n >> 3)); gl.disable(gl.SCISSOR_TEST); }, tri = n => gl.drawElementsInstanced(gl.TRIANGLES, n < 8 ? EIGHTH * n : EIGHTH * 8, gl.UNSIGNED_SHORT, 0, Math.max(1, n >> 3));
    const up = (n, k) => { n = Math.ceil(n * k); return n < 8 ? n : Math.min(32768, n + 7 >> 3 << 3); };      // whole pictures from the first one on
    const setFill = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, small); gl.viewport(0, 0, 512, 256); gl.useProgram(P[0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noise); gl.disableVertexAttribArray(0); };
    // a card that has been asleep needs a moment to come up to speed: this part is thrown away
    let n = 1, idle = 1e9; setFill(); for (const till = Math.min(end, now() + 70); now() < till;) { const t = now(); fill(n); done(); if (now() - t < 10) n = up(n, 3); await breath(); } if (gl.getError()) return null;
    for (let k = 0; k < 3; k++) { const t = now(); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); done(); gl.disable(gl.SCISSOR_TEST); idle = Math.min(idle, now() - t); } if (idle > 20) idle = 0;      // what asking alone takes
    const LONG = Math.max(8, tick * 10); async function rate(draw, units, till) {      // ms for one unit of work: the quickest of three loads that are long enough for this clock
      let n = 1, best = 1e9, rough = 1e9; for (let k = 0; k < 3 && now() < till;) { const t = now(); draw(n); done(); const ms = Math.max(0, now() - t - idle); if (ms >= LONG) { best = Math.min(best, ms / n); k++; } else { if (ms > tick * 3) rough = Math.min(rough, ms / n); if (n >= 32768) break; n = up(n, Math.min(8, Math.max(1.4, 1.25 * LONG / Math.max(ms, .5)))); } await breath(); } return Math.min(best, rough) < 1e9 ? (best < 1e9 ? best : rough) / units : 0; }
    const F = await rate(fill, .131072 / 8, t0 + most * .55); if (!F) return null; const per = (ms, k = 1) => ms ? Math.round(k * 1e4 / ms) / 10 : 0; if (F > 80 || now() > t0 + most * .75) return { fill: per(F), tri: 0, band: 0, ms: Math.round(now() - t0) };      // so slow that the rest would only take time
    gl.useProgram(P[1]); gl.enableVertexAttribArray(0); gl.uniformMatrix4fv(u(P[1], 'm'), false, [.42, .02, 0, 0, -.02, .7, 0, 0, 0, 0, 1, 0, -.95, -.9, 0, 1]); gl.uniformMatrix4fv(u(P[1], 'v'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); const S = await rate(tri, EIGHTH / 3e6, t0 + most * .78);
    let B = 0; if (now() < t0 + most * .85) { const [a, b, to] = [0, 1, 2].map(() => picture(1024, 512, gl.RGBA16F)), F2 = [a, b, to].map(onto); if (F2.every(Boolean)) {
      setFill(); size = [1024, 512]; gl.viewport(0, 0, 1024, 512); for (const f of [0, 1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, F2[f]); fill(8); } gl.useProgram(P[2]); gl.uniform1i(u(P[2], 'b'), 1); gl.bindFramebuffer(gl.FRAMEBUFFER, F2[2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); wide = true; done(); B = await rate(fill, .524288 / 8, end); } }
    if (gl.getError() || gl.isContextLost()) return null; return { fill: per(F), tri: per(S), band: per(B, .048), ms: Math.round(now() - t0) };      // 48 bytes a pixel: four numbers of 8 read, one more under the blending, and written
  } catch (e) { console.warn('trial:', e.message); return null; } finally { if (gl) letGo(gl); }
}

// ---- what comes of it. T is what quality.cpp says about each tier: million pixels shown and drawn at most, share of the lines drawn, pixels of the screen for each of the page; then million triangles in a frame.
const T = [{ shown: 1, drawn: .4, scale: .62, ratio: 1.5, tris: .5 }, { shown: 2.4, drawn: 1.15, scale: .7, ratio: 2, tris: 1.6 }, { shown: 8.3, drawn: 2.72, scale: 1, ratio: 2, tris: 4 }];
// How many of the trial's pixels a pixel that the engine draws costs, at each tier, and one that is shown; how many of its triangles one of the engine's; how much is read and written for each pixel drawn and shown, bytes. No graphics card has confirmed
// these yet: they come from the times of tier 2 on one laptop (31 ms for 2.7 million pixels) and of tier 0 with the processor drawing, and are to be corrected with what players send (docs/ONLINE.md).
export const WEIGHT = { fill: [12, 20, 30], post: 2.5, tri: 1.6, drawn: 100, shown: 60 };
const MORE = { shown: 1.6, drawn: 1.15, scale: .84, ratio: 4 };      // of a quick telephone at either tier
const FULL_SIZE = { shown: 5, drawn: 2.45, scale: 1 };      // what Standard grows to on a strong computer
export function cost(tier, speed, screen, share = 1, more = null) {      // about so many ms for a frame; more: what this device has instead of what the tier says
  const t = { ...T[tier], ...more }, page = Math.max(.05, screen.width * screen.height / 1e6), shown = Math.min(t.shown, page * Math.min(t.ratio, screen.ratio || 1) ** 2), drawn = Math.min(t.drawn, shown * t.scale ** 2) * share ** 2;
  return 1000 * ((WEIGHT.fill[tier] * drawn + WEIGHT.post * shown) / speed.fill + (speed.tri ? WEIGHT.tri * t.tris / speed.tri : 0) + (speed.band ? (WEIGHT.drawn * drawn + WEIGHT.shown * shown) / 1000 / speed.band : 0));
}
// tiers: the details that there is a world for. The lightest of them is what a weak computer gets, with fewer pixels
export function decide(guess, speed, screen, tiers = [0, 1, 2]) {
  const least = tiers[0], most = Math.min(guess.most, tiers.at(-1)); let tier = Math.max(least, Math.min(guess.tier, tiers.at(-1))), share = guess.soft ? .6 : 1; if (guess.phone) {      // the trial decides, with seven tenths of the lines, which hold.cpp goes down to before anything else is given up; a name that is known is believed for longer, for a card that wakes up is slow at first
    const known = guess.tier > 0, holds = t => speed?.fill ? cost(t, speed, screen, .7, MORE) < (known ? 24 : 14) : known; tier = Math.max(least, most > 0 && holds(1) ? 1 : 0); if (tier || holds(0)) return { tier, share, more: true };
  }
  // A strong computer begins as an ordinary one does, in the world of Standard, and grows while it walks (hold.cpp). It is one if Standard at its full size would fit with eight tenths of the lines
  const more = most > 0 && guess.strong >= 0 && (speed?.fill ? guess.strong > 1 || cost(1, speed, screen, .8, FULL_SIZE) < 14 : guess.strong > 0); if (more) return { tier: Math.max(least, 1), share: 1, more };
  if (!speed?.fill) return { tier, share };
  if (tier < most && cost(tier + 1, speed, screen) < 9) tier++;      // much quicker than its name says
  else if (tier > least && cost(tier, speed, screen, .7) > 18) tier--;         // slower, and fewer pixels alone would not mend it
  while (share > .6 && cost(tier, speed, screen, share) > 14) share = Math.round((share - .05) * 100) / 100; return { tier, share };
}
