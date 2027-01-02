// "Test this device" (?check=1): the campus is loaded as for a walk, then the camera goes a fixed way past its heavy places (src/check.cpp), and the page says how that went. Nothing is sent unless the player presses "Send result"; what would be sent can be read there.
import { LOCAL, file } from './config.js';
import { weigh } from './weigh.js';
import { NAMES } from './tier.js';
import { browserKind, clean, less, numbers, plan, send as post, spent, start } from './start.js';
const PLACES = ['way', 'avery', 'low', 'lawn', 'broadway'], canvas = document.getElementById('canvas'), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
document.head.append(Object.assign(el('link'), { rel: 'stylesheet', href: file('check.css') })); document.title = 'Columbia University: test this device'; document.body.className = 'testing'; document.getElementById('door').hidden = true;
const box = el('main', null, 'check'), head = el('h1', 'Test this device'), words = el('p'), bar = el('div', null, 'bar'), fill = el('i'), more = el('div', null, 'more'), row = el('div', null, 'row'), small = el('p', null, 'small'); bar.append(fill); words.setAttribute('role', 'status'); box.append(head, words, bar, more, row, small); document.body.append(box);
const strip = el('div', null, 'strip'), sName = el('b'), sTime = el('span'); strip.append(sName, sTime); strip.hidden = true; document.body.append(strip);
const button = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = () => act(b); return b; }, link = () => { const a = el('a', 'Go to campus'); a.href = location.pathname; return a; }, progress = f => { fill.style.transform = `scaleX(${Math.max(0, Math.min(1, f || 0))})`; };
export const fps = ms => ms > 0 ? Math.round(1000 / ms) : 0;

export function read(engine) {      // check_state(), see docs/ONLINE.md
  const p = engine._check_state() >>> 2, h = engine.HEAPF32, wide = h[p + 5], rows = []; for (let k = 0; k <= h[p + 4]; k++) { const o = p + 6 + k * wide; rows.push({ frames: h[o], mean: h[o + 1], middle: h[o + 2], late: h[o + 3], worst: h[o + 4], longest: h[o + 5], lines: h[o + 6], left: h[o + 7] }); }
  return { state: h[p], t: h[p + 1], all: h[p + 2], place: h[p + 3], rows };
}
// Smooth: 50 pictures a second or more, and 99 of 100 of them within a thirtieth of a second. Too slow: fewer than 24, or stutter that a walk is no pleasure with.
export function verdict(rows) {
  const w = rows[0], ok = w.mean <= 20 && w.worst <= 34.5, low = w.mean > 41 || w.worst > 120, four = rows.slice(1, PLACES.length), least = Math.min(...four.map(r => r.lines)), work = Math.max(...four.map(r => r.left));      // the people with their own heads behind the way stand in the table and count for themselves
  return low ? 'slow' : ok && least > .84 && work === 0 ? 'smooth' : 'lowered';
}
const SAY = { smooth: ['Runs smoothly', 'This device keeps up with the campus at the detail it has chosen.'], lowered: ['Runs, with settings lowered', 'The campus drew fewer pixels or left out some detail to keep up. It stays the same place.'], slow: ['Too slow', 'This device does not keep up with the campus. Closing other tabs and apps, or plugging in the charger, can help.'] };
const one = v => Math.round(v * 10) / 10;
export function result(engine, r) {
  const n = numbers(engine); return { v: 1, gpu: clean(plan.gpu), screen: [screen.width, screen.height, Math.round((devicePixelRatio || 1) * 100) / 100], browser: browserKind(), tier: n?.tier ?? plan.tier, drawn: n ? n.drawn : [canvas.width, canvas.height], lines: Math.round(Math.min(1, r.rows[0].lines) * 100) / 100, left: Math.max(...r.rows.slice(0, PLACES.length).map(q => q.left)),
    places: Object.fromEntries(PLACES.map((p, k) => [p, [r.rows[k].mean, r.rows[k].middle, r.rows[k].late, r.rows[k].worst].map(one)])), load: one(engine.loadSeconds), mb: one((engine.downloaded || 0) / 1e6), kept: (engine.fetched ?? engine.downloaded) < engine.downloaded / 2, trial: plan.speed ? [plan.speed.fill, plan.speed.tri, plan.speed.band] : null };
}
// ---- what holds a device up. check_more(), see docs/ONLINE.md: for the way and each place the page's own work and that of the graphics card; then two seconds at each place with every pixel and nothing left out, and at the slowest with a quarter of the pixels
export function readMore(engine) {
  if (!engine._check_more) return null; const p = engine._check_more() >>> 2, h = engine.HEAPF32, n = h[p + 4] + 1, wide = h[p + 5], row = (part, k) => { const o = p + 6 + (part * n + k) * wide; return [...h.subarray(o, o + wide)]; }, ms = v => v < 0 ? null : v;
  const way = [], full = []; for (let k = 0; k < n; k++) { const a = row(0, k), b = row(1, k); way.push({ pictures: a[0], page: a[1], card: ms(a[2]), lines: a[3], left: a[4], goal: a[5], draws: a[6], triangles: a[7] }); full.push({ pictures: b[0], mean: b[1], late: b[2], page: b[3], card: ms(b[4]), draws: b[5], triangles: b[6], place: b[7] }); }
  return { state: h[p], t: h[p + 1], all: h[p + 2], place: h[p + 3], way, full: full.slice(1), few: full[0] };
}
// 'none': it keeps up with everything; 'card': the pixels; 'page': the browser's own work, on the page or behind it, where it hands on to the card; '' it cannot be said. Judged at the slowest place, by the card's clock if there is one, else by whether a quarter of the pixels goes quicker
export function holdsUp(m) {
  const w = m?.full.find(r => r.place === m.few.place), quicker = m?.few.pictures && m.few.mean < .85 * w?.mean; if (!w?.pictures) return ''; if (Math.max(...m.full.map(r => r.mean)) <= 18.7) return 'none'; if (w.card !== null && w.card > .6 * w.mean && w.card >= w.page) return 'card'; if (w.card === null && quicker) return 'card'; /* also where the page seems to work all the time: in some browsers it waits in its calls for the card */ return w.card !== null || w.page > .8 * w.mean || m.few.pictures ? 'page' : '';
}
const WHY = { none: 'With every pixel and all detail it keeps up as well.', card: 'What holds this device up is the graphics card: the number of pixels.', page: 'What holds this device up is the browser\u2019s own work, not the graphics card: fewer pixels would not help.' };
// what of it is sent, beside result()
export function resultMore(m) {
  const three = (r, v) => [...v, one(r.page), r.card === null ? null : one(r.card)], much = r => [Math.round(r.draws), Math.round(r.triangles / 1000)];
  return { way: m.way.map(r => [...three(r, []), Math.round(Math.min(1, r.lines) * 100) / 100, r.left, r.goal, ...much(r)]), full: Object.fromEntries(PLACES.slice(1).map((p, k) => [p, [...three(m.full[k], [one(m.full[k].mean), one(m.full[k].late)]), ...much(m.full[k])]])), few: m.few.pictures ? [PLACES[m.few.place], one(m.few.mean)] : null };
}
// ---- what each pass of a picture costs: check_costs(), see docs/ONLINE.md. In a browser without a clock in the card too: the picture is drawn without one pass after the other, and the page waits each time until the card has finished
export function readCosts(engine) { const p = engine._check_costs() >>> 2, h = engine.HEAPF32, places = h[p + 2], ways = h[p + 3]; return { state: h[p], at: h[p + 1] / places, ways: Array.from({ length: ways }, (_, k) => engine.UTF8ToString(engine._check_way(k))), cost: Array.from({ length: places }, (_, k) => [...h.subarray(p + 5 + k * ways, p + 5 + (k + 1) * ways)].map(v => v < 0 ? null : v)) }; }
async function third(engine, mine) {
  if (!engine._check_cost) return null; engine._check_cost(); for (const t0 = performance.now(); ;) { await new Promise(r => setTimeout(r, 200)); if (mine !== going) return null; const c = readCosts(engine); if (c.state === 2) return c; if (performance.now() - t0 > (LOCAL ? 3600000 : 90000)) { engine._check_clear(); const done = Math.floor(c.at * c.cost.length); return done ? { ...c, cost: c.cost.map((r, k) => k < done ? r : r.map(() => null)) } : null; }      // on this computer, for a test without a graphics card, as long as it takes; elsewhere a device that is too slow for all of it sends the places it got through
    sName.textContent = 'Each part of the picture'; sTime.textContent = `${Math.round(100 * c.at)} %`; strip.style.setProperty('--at', c.at); }
}
const mb = v => Math.round(v / 1e6), START = ['index', 'net', 'programs', 'enter', 'seen', 'all', 'world', 'grass', 'skyline', 'long', 'fetched', 'kept'];
// what this browser can do, how the start went, and the memory: beside what resultMore says
export function resultMost(engine, c) {
  const gl = engine.ctx || canvas.getContext('webgl2'), has = n => !!gl?.getExtension(n), n = numbers(engine), st = engine.stages, w = weigh();
  return { start: st ? { ...Object.fromEntries(START.map(k => [k, Number.isFinite(st[k]) ? k === 'long' ? Math.round(st[k]) : one(st[k]) : null])), cores: navigator.hardwareConcurrency || null } : null, cost: c ? Object.fromEntries(PLACES.slice(1).map((p, k) => [p, c.cost[k].map(v => v === null ? null : one(v))])) : null,
    memory: { heap: mb(engine.HEAPU8.length), used: null, buffers: mb(w.buffers), textures: mb(w.textures), most: mb(w.most), grows: w.grows }, beat: Math.round(n?.beat || 60),
    can: { half: !has('EXT_color_buffer_float'), etc: has('WEBGL_compressed_texture_etc'), astc: has('WEBGL_compressed_texture_astc'), bc: has('WEBGL_compressed_texture_s3tc'), multi: has('WEBGL_multi_draw'), clock: has('EXT_disjoint_timer_query_webgl2'), corner: has('WEBGL_provoking_vertex') ? engine.first ? 2 : 1 : 0, size: gl.getParameter(0x0D33), layers: gl.getParameter(0x88FF) }, phone: plan.phone ?? null, even: Math.round(engine._check_even(40) * 100) / 100, hour: engine._web_hourgap ? [Math.max(0, engine._web_hour()), Math.round(Math.min(engine._web_hourgap(), 60000) * 10) / 10] : null, loops: engine._web_loops ? engine._web_loops() : null, ...engine._check_near ? { near: engine._check_near() < 0 ? null : Math.round(engine._check_near() * 100) / 100 } : {} };
}
const PART = { shadows: 'Shadows', still: 'Buildings and ground', things: 'Trees and things', grass: 'Grass', shade: 'Soft shade', reflections: 'Reflections', light: 'Light', panes: 'Windows', glass: 'Clear glass', smoothing: 'Smoothing', camera: 'Camera' };
function tellCosts(c) {      // the slowest place, its dearest parts; none that costs less than two equal pictures are apart
  if (!c) return []; const k = c.cost.reduce((a, r, i) => (r[0] || 0) > (c.cost[a][0] || 0) ? i : a, 0), r = c.cost[k], list = el('dl'); if (!r[0]) return []; const twice = r[c.ways.indexOf('again')], whole = twice > 0 ? (r[0] + twice) / 2 : r[0], doubt = twice > 0 ? Math.abs(r[0] - twice) : 0, parts = c.ways.map((w, i) => [PART[w], whole - r[i]]).filter(([n, v], i) => n && r[i] !== null && v > doubt).sort((a, b) => b[1] - a[1]).slice(0, 5); for (const [n, v] of [['A whole picture', whole], ...parts]) list.append(el('dt', n), el('dd', `${Math.max(0, one(v))} ms`)); return [el('p', 'What a picture at the slowest place is made of, page and card one after the other:', 'why'), list];
}
const HEADS = ['heads0', 'heads8', 'heads20'];      // rows behind the four places, where the engine has heads of players' own to show
function withMore(what, m, rows = []) { const heads = rows.length >= PLACES.length + 3 ? rows.slice(PLACES.length, PLACES.length + 3) : []; if (!m || m.state !== 2) return what; const { way, full, few } = resultMore(m); return { ...what, v: 2, places: Object.fromEntries(PLACES.map((p, k) => [p, [...what.places[p], ...way[k]]]).concat(heads.map((r, k) => [HEADS[k], [r.mean, r.middle, r.late, r.worst].map(one)]))), full, few }; }
function tellMore(m) {      // the line, and the table of the second round
  if (!m || m.state !== 2) return []; const why = WHY[holdsUp(m)], t = el('table'), top = el('tr'), ms = v => v === null ? '\u2013' : String(one(v)); for (const x of ['With every pixel and all detail', 'pictures a second', 'the page works, ms', 'the card works, ms']) top.append(el('th', x)); t.append(top);
  m.full.forEach((r, k) => { const line = el('tr'); line.append(el('th', m.names[k]), el('td', fps(r.mean)), el('td', ms(r.page)), el('td', ms(r.card))); t.append(line); }); return [...why ? [el('p', why, 'why')] : [], t];
}
// After the way, when the engine can: -> what readMore says, or null when somebody began anew or it is another engine
async function second(engine, mine) {
  if (!engine._check_full) return null; engine._check_full(); for (;;) { await new Promise(r => setTimeout(r, 200)); if (mine !== going) return null; const m = readMore(engine); if (m.state !== 1) return m.state === 2 ? { ...m, names: m.full.map(r => engine.UTF8ToString(engine._check_place(r.place))) } : null; sName.textContent = 'With all detail'; sTime.textContent = `${Math.floor(m.t)} of ${Math.round(m.all)} s`; strip.style.setProperty('--at', m.t / m.all); }
}
async function send(b, what) {
  b.disabled = true; small.textContent = 'Sending.'; try { await post(what).catch(e => { if (e.status !== 400 || what.near === undefined) throw e; const { near, ...old } = what; what = old; return post(what); /* a server that does not know `near` */ }).catch(e => { if (![400, 413].includes(e.status) || what.v !== 3) throw e; const { start, cost, memory, can, beat, phone, even, hour, loops, ...old } = what; what = { ...old, v: 2 }; return post(what); }).catch(e => { if (e.status !== 400 || what.v !== 2) throw e; const { full, few, ...old } = what; return post({ ...old, v: 1, places: Object.fromEntries(PLACES.map(p => [p, what.places[p].slice(0, 4)])) }); }); /* a server from before v 2 */ b.remove(); small.textContent = 'Sent. Thank you, this helps to make the campus run well on devices like yours.'; }
  catch (e) { b.disabled = false; small.textContent = e.message; }
}
function tell(engine, r, m, c) {
  const [say, how] = SAY[verdict(r.rows)], w = r.rows[0], n = numbers(engine), two = withMore(result(engine, r), m, r.rows), what = two.v === 2 && engine._check_cost && engine._check_even ? { ...two, v: 3, ...resultMost(engine, c) } : two; box.hidden = false; strip.hidden = true; bar.hidden = true; head.textContent = say; words.textContent = how;
  const list = el('dl'); for (const [k, v] of [['Average', `${fps(w.mean)} pictures a second`], ['Slowest 1 %', `${fps(w.worst)} pictures a second`], ['Loading', `${one(engine.loadSeconds)} s${what.kept ? ', most of it was here already' : ''}`], ['Detail', `${NAMES[what.tier]}, ${what.drawn.join(' x ')} pixels drawn`]]) list.append(el('dt', k), el('dd', v));
  const t = el('table'), top = el('tr'); for (const x of ['', 'average', 'slowest 1 %']) top.append(el('th', x)); t.append(top); for (let k = 1; k < r.rows.length; k++) { const q = r.rows[k], line = el('tr'); line.append(el('th', engine.UTF8ToString(engine._check_place(k))), el('td', fps(q.mean)), el('td', fps(q.worst))); t.append(line); }
  const all = el('details'), pre = el('pre', JSON.stringify(what, null, 1).replace(/\n\s+(?=[\d.\]])/g, ' ')); all.append(el('summary', 'What is sent'), pre); more.replaceChildren(list, t, ...tellMore(m), ...tellCosts(c), all);
  row.replaceChildren(button('Send result', b => send(b, what), 'go'), button('Test again', () => walk(engine)), link()); small.textContent = 'Sent are the name of the graphics chip, the size of the screen, the kind of browser, the numbers above, how the start went, how much memory was asked for, what this browser can do, the number of processor cores, the beat of the screen and how quickly this device drew three small pictures at the start. No name, no account, no address. The server keeps the day beside them and nothing else.';
  if (LOCAL) window.morningside = { engine, result: what, verdict: verdict(r.rows), plan };
}
const LESS = ' Closing other programs that use the graphics card helps. The next try comes with a little less detail.'; let going = 0;
// What is only done once after a jump into the world is no part of how the walk runs: the rest of the world comes first, then the camera waits at its first place until nothing new is made there. Sounds and the light of other hours wait until the end
async function settle(engine, mine) {
  box.hidden = true; strip.hidden = false; engine._on_keys?.(0); sName.textContent = 'Getting ready'; sTime.textContent = ''; strip.style.setProperty('--at', 0); await Promise.race([engine.whole, new Promise(r => setTimeout(r, 20000))]); if (mine !== going) return; let over; engine.hush = new Promise(r => over = r); calm = over;
  if (!engine._check_ahead) return; engine._check_ahead(8); const t0 = performance.now(); while (mine === going && engine._check_ahead(0) && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 100));
}
let calm = null; const loud = () => { calm?.(); calm = null; };
async function walk(engine) {
  const mine = ++going; loud(); let away = document.hidden; const seen = () => { if (document.hidden) away = true; else if (away && mine === going) { away = false; document.removeEventListener('visibilitychange', seen); walk(engine); } }; document.addEventListener('visibilitychange', seen);      // nothing is drawn behind other windows: from the beginning again
  await settle(engine, mine); if (mine !== going || away) return; box.hidden = true; strip.hidden = false; engine._on_keys?.(0); engine._check_clear?.(); engine._check_start();
  const over = () => { clearInterval(id); document.removeEventListener('visibilitychange', seen); }, id = setInterval(() => { if (mine !== going) return over(); const r = read(engine); if (r.state === 2) { clearInterval(id); second(engine, mine).then(async m => { const c = m && await third(engine, mine); over(); if (mine === going) { loud(); tell(engine, r, m, c); } }); return; } sName.textContent = r.place ? engine.UTF8ToString(engine._check_place(r.place)) : 'On the way'; sTime.textContent = `${Math.floor(r.t)} of ${Math.round(r.all)} s`; strip.style.setProperty('--at', r.t / r.all); }, 250);
}
words.textContent = 'The campus is drawn on your own device. A walk of about 40 seconds past four busy places, and then half a minute before twenty people, shows whether it keeps up. Please leave this window in front.'; row.append(link()); small.textContent = 'Nothing is sent unless you press a button at the end.';
const say = el('p', 'Getting ready', 'say'); bar.after(say);
try {
  const engine = await start({ canvas, onProgress(text, f) { say.textContent = text; progress(f); }, onLost(e) { going++; strip.hidden = true; box.hidden = false; bar.hidden = true; more.replaceChildren(); head.textContent = 'The test stopped'; words.textContent = e.message + (e.away ? '' : LESS); row.replaceChildren(button('Test again', () => location.reload(), 'go'), link()); small.textContent = ''; } });
  say.remove(); if (new URLSearchParams(location.search).has('fps')) (await import('./fps.js')).show(engine); if (!engine._check_start) throw Error('This version of the campus cannot be tested.'); if (plan.words) small.textContent = plan.words;
  if (engine._check_head) try { const q = await fetch(file('check.head')); if (q.ok) { const f = new Uint8Array(await q.arrayBuffer()), h = engine._malloc(f.length) >>> 0; engine.HEAPU8.set(f, h); engine._check_head(h, f.length); engine._free(h); } } catch { /* then without them */ }      // a head grown by numbers alone over one of the model's people (tools/person/own/testhair.py): nobody's photograph
  walk(engine);
} catch (e) { console.warn(e); if (!spent() || !row.querySelector('.go')) { bar.hidden = true; say.remove(); head.textContent = 'The campus does not run here'; words.textContent = e.message + (less(e) ? LESS : ''); row.replaceChildren(button('Try again', () => location.reload(), 'go'), link()); small.textContent = ''; } }
