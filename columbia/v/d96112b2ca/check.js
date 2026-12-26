// "Test this device" (?check=1): the campus is loaded as for a walk, then the camera goes a fixed way past its heavy places (src/check.cpp), and the page says how that went. Nothing is sent unless the player presses "Send result"; what would be sent can be read there.
import { SERVER, LOCAL, file } from './config.js';
import { NAMES } from './tier.js';
import { numbers, plan, spent, start } from './start.js';
const PLACES = ['way', 'avery', 'low', 'lawn', 'broadway'], canvas = document.getElementById('canvas'), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
document.head.append(Object.assign(el('link'), { rel: 'stylesheet', href: file('check.css') })); document.title = 'Morningside: test this device'; document.body.className = 'testing'; document.getElementById('door').hidden = true;
const box = el('main', null, 'check'), head = el('h1', 'Test this device'), words = el('p'), bar = el('div', null, 'bar'), fill = el('i'), more = el('div', null, 'more'), row = el('div', null, 'row'), small = el('p', null, 'small'); bar.append(fill); words.setAttribute('role', 'status'); box.append(head, words, bar, more, row, small); document.body.append(box);
const strip = el('div', null, 'strip'), sName = el('b'), sTime = el('span'); strip.append(sName, sTime); strip.hidden = true; document.body.append(strip);
const button = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = () => act(b); return b; }, link = () => { const a = el('a', 'Go to campus'); a.href = location.pathname; return a; }, progress = f => { fill.style.transform = `scaleX(${Math.max(0, Math.min(1, f || 0))})`; };
export const fps = ms => ms > 0 ? Math.round(1000 / ms) : 0;

// What a browser calls itself, cut down to its family, its version and the kind of system
export function browserKind(ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1) {
  const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || /Macintosh/.test(ua) && touch ? 'iPad' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'other';
  for (const [name, find] of [['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Edge', /Edg(?:A|iOS)?\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[.\d]* .*Safari/]]) { const m = find.exec(ua); if (m) return `${name} ${Math.min(999, +m[1])} on ${os}`; } return `Other 0 on ${os}`;
}
export function read(engine) {      // check_state(), see docs/ONLINE.md
  const p = engine._check_state() >>> 2, h = engine.HEAPF32, wide = h[p + 5], rows = []; for (let k = 0; k <= h[p + 4]; k++) { const o = p + 6 + k * wide; rows.push({ frames: h[o], mean: h[o + 1], middle: h[o + 2], late: h[o + 3], worst: h[o + 4], longest: h[o + 5], lines: h[o + 6], left: h[o + 7] }); }
  return { state: h[p], t: h[p + 1], all: h[p + 2], place: h[p + 3], rows };
}
// Smooth: 50 pictures a second or more, and 99 of 100 of them within a thirtieth of a second. Too slow: fewer than 24, or stutter that a walk is no pleasure with.
export function verdict(rows) {
  const w = rows[0], ok = w.mean <= 20 && w.worst <= 34.5, low = w.mean > 41 || w.worst > 120, least = Math.min(...rows.slice(1).map(r => r.lines)), work = Math.max(...rows.slice(1).map(r => r.left));
  return low ? 'slow' : ok && least > .84 && work === 0 ? 'smooth' : 'lowered';
}
const SAY = { smooth: ['Runs smoothly', 'This device keeps up with the campus at the detail it has chosen.'], lowered: ['Runs, with settings lowered', 'The campus drew fewer pixels or left out some detail to keep up. It stays the same place.'], slow: ['Too slow', 'This device does not keep up with the campus. Closing other tabs and apps, or plugging in the charger, can help.'] };
const one = v => Math.round(v * 10) / 10, clean = s => String(s).replace(/[^\x20-\x7e]/g, '?').slice(0, 160) || 'unknown';
export function result(engine, r) {
  const n = numbers(engine); return { v: 1, gpu: clean(plan.gpu), screen: [screen.width, screen.height, Math.round((devicePixelRatio || 1) * 100) / 100], browser: browserKind(), tier: n?.tier ?? plan.tier, drawn: n ? n.drawn : [canvas.width, canvas.height], lines: Math.round(Math.min(1, r.rows[0].lines) * 100) / 100, left: Math.max(...r.rows.map(q => q.left)),
    places: Object.fromEntries(PLACES.map((p, k) => [p, [r.rows[k].mean, r.rows[k].middle, r.rows[k].late, r.rows[k].worst].map(one)])), load: one(engine.loadSeconds), mb: one((engine.downloaded || 0) / 1e6), kept: (engine.fetched ?? engine.downloaded) < engine.downloaded / 2, trial: plan.speed ? [plan.speed.fill, plan.speed.tri, plan.speed.band] : null };
}
async function send(b, what) {
  b.disabled = true; small.textContent = 'Sending.'; try { const r = await fetch(SERVER + 'api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'The server did not take it. Please try again later.'); b.remove(); small.textContent = 'Sent. Thank you, this helps to make the campus run well on devices like yours.'; }
  catch (e) { b.disabled = false; small.textContent = e instanceof TypeError ? 'The server cannot be reached at the moment. Please try again later.' : e.message; }
}
function tell(engine, r) {
  const [say, how] = SAY[verdict(r.rows)], w = r.rows[0], n = numbers(engine), what = result(engine, r); box.hidden = false; strip.hidden = true; bar.hidden = true; head.textContent = say; words.textContent = how;
  const list = el('dl'); for (const [k, v] of [['Average', `${fps(w.mean)} pictures a second`], ['Slowest 1 %', `${fps(w.worst)} pictures a second`], ['Loading', `${one(engine.loadSeconds)} s${what.kept ? ', most of it was here already' : ''}`], ['Detail', `${NAMES[what.tier]}, ${what.drawn.join(' x ')} pixels drawn`]]) list.append(el('dt', k), el('dd', v));
  const t = el('table'), top = el('tr'); for (const x of ['', 'average', 'slowest 1 %']) top.append(el('th', x)); t.append(top); for (let k = 1; k < r.rows.length; k++) { const q = r.rows[k], line = el('tr'); line.append(el('th', engine.UTF8ToString(engine._check_place(k))), el('td', fps(q.mean)), el('td', fps(q.worst))); t.append(line); }
  const all = el('details'), pre = el('pre', JSON.stringify(what, null, 1).replace(/\n\s+(?=[\d.\]])/g, ' ')); all.append(el('summary', 'What is sent'), pre); more.replaceChildren(list, t, all);
  row.replaceChildren(button('Send result', b => send(b, what), 'go'), button('Test again', () => walk(engine)), link()); small.textContent = 'Sent are the name of the graphics chip, the size of the screen, the kind of browser, the numbers above and how quickly this device drew three small pictures at the start. No name, no account, no address. The server keeps the day beside them and nothing else.';
  if (LOCAL) window.morningside = { engine, result: what, verdict: verdict(r.rows), plan };
}
let going = 0;
function walk(engine) {
  const mine = ++going; box.hidden = true; strip.hidden = false; engine._on_keys?.(0); engine._check_start(); let away = false; const seen = () => { if (document.hidden) away = true; else if (away && mine === going) { away = false; engine._check_start(); } }; document.addEventListener('visibilitychange', seen);      // nothing is drawn behind other windows: from the beginning again
  const over = () => { clearInterval(id); document.removeEventListener('visibilitychange', seen); }, id = setInterval(() => { if (mine !== going) return over(); const r = read(engine); if (r.state === 2) { over(); tell(engine, r); return; } sName.textContent = r.place ? engine.UTF8ToString(engine._check_place(r.place)) : 'On the way'; sTime.textContent = `${Math.floor(r.t)} of ${Math.round(r.all)} s`; strip.style.setProperty('--at', r.t / r.all); }, 250);
}
words.textContent = 'The campus is drawn on your own device. A walk of about 40 seconds past four busy places shows whether it keeps up. Please leave this window in front.'; row.append(link()); small.textContent = 'Nothing is sent unless you press a button at the end.';
const say = el('p', 'Getting ready', 'say'); bar.after(say);
try {
  const engine = await start({ canvas, onProgress(text, f) { say.textContent = text; progress(f); }, onLost(text) { going++; strip.hidden = true; box.hidden = false; bar.hidden = true; more.replaceChildren(); head.textContent = 'The test stopped'; words.textContent = text; row.replaceChildren(button('Test again', () => location.reload(), 'go'), link()); small.textContent = ''; } });
  say.remove(); if (new URLSearchParams(location.search).has('fps')) (await import('./fps.js')).show(engine); if (!engine._check_start) throw Error('This version of the campus cannot be tested.'); if (plan.words) small.textContent = plan.words; walk(engine);
} catch (e) { console.warn(e); if (!spent() || !row.querySelector('.go')) { bar.hidden = true; say.remove(); head.textContent = 'The campus does not run here'; words.textContent = e.message; row.replaceChildren(button('Try again', () => location.reload(), 'go'), link()); small.textContent = ''; } }
