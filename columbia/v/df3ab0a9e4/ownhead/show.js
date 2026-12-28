// A player's own head at the door: turns by itself, or as it is dragged, or with the arrow keys; blinks and looks at whoever looks; begins as the photograph was taken. What it looks like is look.js's affair, the engine's own programs: here is only what goes on round it.
// Nothing of this is fetched before somebody chose a photograph or has such a head already (menu.js).
//   show(canvas, head, {look, camera}) -> {set(head, look), first(camera), whole(yes), turned(): degrees, stop()}     draws until stop(). Throws where the card cannot do it: then it cannot do the campus either
//   still(head, {look, camera, width, height, frames, whole}) -> canvas, clear where nobody stands
// head: the bytes of a file "HEAD" 2. camera, of a photograph or of ours: {yaw: how far to the person's left it stands, pitch: how far above, roll: how far its upper edge leans to its right, fov: from the upper to the lower edge, all in radians; distance: metres from the point `at` (AT, if there is none) that it looks at, in the places of the head's file}. Whoever cuts the photograph to the same frame has both pictures alike.
import { makeLook } from './look.js';
import { BONES, STAND } from './look_tables.js';
import { kindIn, partsOf } from './file.js';
import { HAIR, dressed, hairOn, image } from '../portrait.js';
export const AT = [.012, 0, 1.612], VIEW = { yaw: 0, pitch: .03, roll: 0, fov: .40, distance: 1.12 };
const WHOLE = { yaw: .45, pitch: .05, roll: 0, fov: .40, distance: 5, at: [0, 0, .90] }, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => a - Math.PI * 2 * Math.round(a / Math.PI / 2), mix = (a, b, k) => a + (b - a) * k, HEAD = BONES.indexOf(5), BRIGHT = 1, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- the card: one for all pictures, given back half a minute after the last one, or at once when the walk begins
let G = null, users = 0, rest = 0; const use = () => { users++; clearTimeout(rest); }, unuse = () => { if (!--users) rest = setTimeout(letGo, 3e4); };
export function letGo() { clearTimeout(rest); if (users || !G) return; const g = G; G = null; g.then(({ look, gl, canvas }) => { look.free(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; }, () => {}); }
async function card() {
  if (G) { const g = await G; if (!g.gl.isContextLost()) return g; G = null; }
  return G ||= (async () => {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser cannot draw in three dimensions (WebGL 2).');
    const name = gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL; return { canvas, gl, look: await makeLook(gl), soft: /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(name ?? gl.RENDERER)) };
  })().catch(e => { G = null; throw e; });
}
async function prepare(g, head, look) {
  const who = await g.look.dress(look), own = [], h = await g.look.head(head, who.body).then(async h => { const w = await ready(g, head, look, who, own).catch(e => { console.warn('ready hair:', e); return []; }); who.jobs.push(...w); return h; }).catch(e => { who.free(); throw e; });
  return { who, near: { ...who, jobs: who.jobs.filter(j => !/^(bag|sling|tote|muffs)/.test(j.name)) } /* from near by straps and headphones are in the way */, head: h, free() { if (g.gl.isContextLost()) return; for (const [f, o] of own) g.gl[f](o); who.jobs = who.jobs.filter(j => !j.wig); who.free(); h.free(); } };
}
// A head whose file has no hair of its own, but names a ready one (KIND, HAIR in portrait.js): that is put on, in the colour of TONE, as the engine does it
async function ready({ gl }, head, look, who, own) {
  const { parts } = partsOf(new Uint8Array(head)), k = parts.get('KIND'), kind = k && kindIn(k); if (!kind?.form || kind.form > 5 || parts.has('HAIR') || !HAIR[kind.hair]?.of) return []; const hair = await hairOn(who.body, HAIR[kind.hair]), d = dressed({ ...look, hair: kind.hair }), tint = who.tint.push(d.strands) - 1, keep = (f, o) => { own.push([f, o]); return o; };
  return Promise.all(hair.filter(p => !p.name.endsWith('cap')).map(async p => {
    const tex = await Promise.all([['_c', gl.SRGB8_ALPHA8], ['_n', gl.RGBA8]].map(async ([end, inner]) => { const im = await image(`bodies/${p.pic}${end}.webp`), t = keep('deleteTexture', gl.createTexture()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, inner, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; }));
    const vao = keep('deleteVertexArray', gl.createVertexArray()); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, keep('deleteBuffer', gl.createBuffer())); gl.bufferData(gl.ARRAY_BUFFER, p.corners, gl.STATIC_DRAW); for (const [i, n, type, one, o] of [[0, 3, gl.SHORT, false, 0], [1, 4, gl.BYTE, true, 8], [2, 2, gl.UNSIGNED_SHORT, true, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, one, 16, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, keep('deleteBuffer', gl.createBuffer())); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { name: p.name, kind: 2, tint, sewn: 0, wig: true, vao, many: p.index.length, c: tex[0], n: tex[1] };
  }));
}

// One picture of w x h into canvas g2, painted with k times as many pixels across. The person turns, light and camera stand still, as in a studio; more: laid on top of the last one, which was the same
function paint(g, s, g2, w, h, k, v, pose, frames, more) {
  const who = pose.far > 0 ? s.who : s.near, H = who.height, W = H * who.wide, m = STAND[who.body].m[HEAD], go = STAND[who.body].go[HEAD], turn = -v.yaw, c = Math.cos(turn), n = Math.sin(turn), sway = 1 - pose.far, p = v.at.map((x, a) => x + go[a] * sway), q = [0, 1, 2].map(r => mix(v.at[r], m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2] + m[r * 4 + 3], sway)), at = [(q[0] * c - q[1] * n) * W, (q[0] * n + q[1] * c) * W, q[2] * H], far = v.distance * H;      // `at` lies on the head, wherever this body carries it
  const pw = Math.max(8, Math.round(w * k)), ph = Math.max(8, Math.round(h * k)), { canvas, gl } = g; if (canvas.width < pw || canvas.height < ph) { canvas.width = Math.max(canvas.width, pw); canvas.height = Math.max(canvas.height, ph); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); const laid = g.look.draw({ who, head: s.head, width: pw, height: ph, yaw: turn, whole: pose.far > 0, frames, more, target: null, bright: BRIGHT, camera: { eye: [at[0] + far * Math.cos(v.pitch), at[1], at[2] + far * Math.sin(v.pitch)], at, fov: v.fov * 180 / Math.PI, roll: -v.roll }, mien: pose.shut ? { eyeBlinkLeft: pose.shut, eyeBlinkRight: pose.shut } : {}, gaze: pose.gaze });
  g2.clearRect(0, 0, w, h); g2.imageSmoothingQuality = 'high'; g2.drawImage(canvas, 0, canvas.height - ph, pw, ph, 0, 0, w, h); return laid;
}
const gazeTo = v => { const y = wrap(v.yaw), k = Math.exp(-((Math.max(0, Math.abs(y) - .45) / .35) ** 2)); return [clamp(y, -.42, .42) * k * .85, clamp(v.pitch, -.2, .2) * .7 * k]; };      // they look at who looks at them, as far as eyes turn without the head

export async function still(head, { look, camera = null, width = 480, height = 640, frames = 16, whole = false } = {}) {
  use(); try { const g = await card(), s = await prepare(g, head, look), v = { ...VIEW, at: AT, ...(whole ? WHOLE : null), ...camera }, o = document.createElement('canvas'); o.width = width; o.height = height; paint(g, s, o.getContext('2d'), width, height, 1, v, { shut: 0, gaze: gazeTo(v), far: whole ? 1 : 0 }, g.soft ? Math.min(frames, 4) : frames, false); s.free(); return o; } finally { unuse(); }
}

// What a card is asked for while the picture moves: how many pixels (across, of those of the screen) and how many pictures laid together
const STEPS = [[.6, 2], [.75, 3], [.9, 4], [1, 6], [1, 8]];
export async function show(canvas, head, { look, camera = null } = {}) {
  use(); let g, s; try { g = await card(); s = await prepare(g, head, look); } catch (e) { unuse(); throw e; }
  const g2 = canvas.getContext('2d'), quiet = calm(), MOST = g.soft ? 12 : 64; let on = true, whole = false, far = 0, home = { ...VIEW, at: AT, ...camera }, yaw = home.yaw, pitch = home.pitch, seek = null, spin = !g.soft, hold = performance.now() + (camera ? 3200 : 1200), held = null, blink = performance.now() + 2600, last = 0, step = g.soft ? 0 : 2, slow = 0, quick = 0, cost = 0, drawn = 0 /* 1 a moving picture was painted, 2 the first or a still one, whose time says nothing */, was = '', laid = 0, order = 0;
  const down = e => { if (!e.button) held = [e.clientX, e.clientY, yaw, pitch, e.pointerId]; }, up = () => { held = null; }, wait = ms => { seek = null; hold = performance.now() + ms; }, turned = () => canvas.dispatchEvent(new Event('turned'));
  const move = e => { if (!held || e.pointerId !== held[4]) return; const r = canvas.getBoundingClientRect(), dx = e.clientX - held[0], dy = e.clientY - held[1]; if (Math.hypot(dx, dy) > 4) canvas.setPointerCapture?.(e.pointerId); yaw = held[2] - dx / r.width * 3.4; pitch = clamp(held[3] + dy / r.height * 1.4, -.35, .75); wait(4000); };
  const keys = q => { const e = q.detail?.key ? q.detail : q, d = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1], Home: 0 }[e.key]; if (d === undefined) return; e.preventDefault(); wait(6000); if (d) { yaw -= d[0]; pitch = clamp(pitch + d[1], -.35, .75); } else { yaw = home.yaw; pitch = home.pitch; } turned(); };      // app.js catches keys on their way, to keep them from the engine, and hands them on as "key"
  const heard = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', keys], ['key', keys]]; for (const [n, f] of heard) canvas.addEventListener(n, f);
  const picture = now => {
    if (!on || !canvas.isConnected && last) return; requestAnimationFrame(picture); if (!canvas.clientWidth || document.hidden) { last = now; drawn = 0; return; } const took = now - last, dt = Math.min(.1, took / 1000); if (took < 15) return; last = now;
    if (drawn === 1) { cost = took; slow = mix(slow, took > 30 ? 1 : 0, .15); quick = took < 20 ? quick + 1 : 0; if (step && (took > 150 || slow > .75)) { step = took > 150 ? Math.max(0, step - 2) : step - 1; slow = 0; } else if (quick > 25 && step < STEPS.length - 1) { step++; quick = 0; } if (took > 140 && !step) spin = false; } drawn = 0;      // the card gets as much to do as it can; where not even the least is quick enough it does not turn by itself, but still when dragged
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; was = ''; }
    if (seek !== null) { const d = wrap(seek - yaw), a = quiet ? 1 : Math.min(1, dt * 4); yaw += d * a; pitch = mix(pitch, home.pitch, a); if (Math.abs(d) < .004) { yaw = seek; seek = null; } } else if (!quiet && spin && !held && now > hold) { yaw += dt * Math.min(1, (now - hold) / 1500) * (.36 - .20 * Math.cos(yaw)); pitch = mix(pitch, whole ? .05 : .04, Math.min(1, dt * .5)); }      // slowly before the face, quicker behind
    const to = whole ? 1 : 0; far = quiet || Math.abs(far - to) < .002 ? to : mix(far, to, Math.min(1, dt * 5));
    let shut = 0; { const t = (now - blink) / 1000; if (t > .32) blink = now + 1800 + Math.random() * 4200; else if (t > 0 && !quiet && cost < 90) { shut = t < .09 ? t / .09 : t < .13 ? 1 : 1 - (t - .13) / .19; shut = shut * shut * (3 - 2 * shut); } }
    const off = clamp(wrap(yaw - home.yaw) ** 2 * 3, 0, 1), e = far * far * (3 - 2 * far), v = { yaw, pitch }; for (const k of ['roll', 'fov']) v[k] = mix(mix(home[k], VIEW[k], off), WHOLE[k], e); const near = mix(home.distance, VIEW.distance, off); v.distance = near * (WHOLE.distance / near) ** e; v.at = home.at.map((x, i) => mix(mix(x, AT[i], off), WHOLE.at[i], e));      // the photograph's own camera, until it turns
    const same = [order, w, h, ...Object.values(v).flat(), shut, far].map(x => +(+x).toFixed(5)).join(), more = same === was; if (more && laid >= MOST) return; was = same;
    try { if (more) { const [part, n] = STEPS[step], k = cost / n / part ** 2 < 1200 ? 1 : part;      // it always ends with every pixel of the screen, however few there were while it turned: one picture at a time, a standing one may take its while
      laid = paint(g, s, g2, w, h, k, v, { shut, gaze: gazeTo(v), far }, cost > 60 ? 1 : 4, laid > 0); drawn = 2; } else { const [k, n] = STEPS[step]; paint(g, s, g2, w, h, k, v, { shut, gaze: gazeTo(v), far }, n, false); laid = 0; drawn = first ? 2 : 1; } if (first) { first = false; canvas.dispatchEvent(new Event('drawn')); } } catch (e) { on = false; console.warn(e); }      // what stands still gets more and more pictures laid together, until nothing in it shimmers
  }; let first = true; requestAnimationFrame(picture);
  let done = false; return {
    async set(head, look) { const mine = ++order, n = await prepare(g, head, look); if (done || mine !== order) return n.free(); s.free(); s = n; was = ''; }, first(c) { home = { ...VIEW, at: AT, ...c }; whole = false; seek = home.yaw; hold = performance.now() + 4200; }, whole(yes) { if (yes && !whole) { seek = WHOLE.yaw; hold = performance.now() + 2600; } whole = !!yes; }, turned: () => Math.round(wrap(yaw) * 180 / Math.PI) + 0,
    stop() { if (done) return; done = true; on = false; s.free(); unuse(); for (const [n, f] of heard) canvas.removeEventListener(n, f); } };
}
