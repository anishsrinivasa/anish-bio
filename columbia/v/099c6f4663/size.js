// The size of the picture, and who has to know of it. A telephone that is turned tells of it in several steps, the old size first and its bars last, and everything the engine draws into is made anew for each: so one place waits until it rests, and then the engine (canvas.shown, read by webSize in src/quality.cpp) and the page hear it in the same moment. Until then the picture that is there is shown in its own proportions (object-fit in style.css).
import { device } from './tier.js';
const canvas = document.getElementById('canvas'), root = document.documentElement, { phone } = device(), all = [], REST = 300;      // ms; a bar of the browser takes some 200 to go
const angle = () => screen.orientation?.angle ?? window.orientation ?? 0;
// The device is asked, not only the window: the keys on the screen make an upright window low. But a window higher than broad is upright whatever the angle says already. Older Safari only knows the angle
export const upright = () => { const t = screen.orientation?.type, a = window.orientation; return innerHeight > innerWidth || (t ? t.startsWith('portrait') : typeof a === 'number' && a % 180 === 0); };
// f: called at once whenever something of it changes, and once more when it rests
export const sized = f => { all.push(f); };
export const held = () => `${innerWidth} ${angle()}`;      // as long as this stays the same a finger is where it was
// An upright telephone never shows the campus (sideways.js): the picture waits at its size under the cover, and is there at once when it is turned back. The first guess for one that comes upright: the screen on its side
const tell = (w, h) => { canvas.shown = [w, h, (canvas.shown?.[2] || 0) + 1]; }, box = () => canvas.getBoundingClientRect();
{ const r = box(), a = [screen.width, screen.height]; phone && upright() ? tell(Math.max(...a), Math.min(...a)) : tell(r.width, r.height); }

let was = '', since = 0, on = false;
function look(t) {
  const r = box(), s = getComputedStyle(root), now = [r.width, r.height, held(), ...['--left', '--right', '--top', '--bottom'].map(k => s.getPropertyValue(k))].join(); if (now !== was) { was = now; since = t; } if (t - since < REST) return requestAnimationFrame(look);
  on = false; if (!(phone && upright()) && r.width >= 16 && r.height >= 16) tell(r.width, r.height); for (const f of all) f();
}
function stir() { for (const f of all) f(); if (!on) { on = true; was = ''; requestAnimationFrame(look); } }
for (const t of ['resize', 'orientationchange']) addEventListener(t, stir); screen.orientation?.addEventListener?.('change', stir); new ResizeObserver(stir).observe(canvas);
// Where the picture lies in the page: all of it, but while it waits for its new size more than that, with its middle in the middle
export function picture() { const r = box(), k = Math.max(r.width / canvas.width, r.height / canvas.height), w = canvas.width * k, h = canvas.height * k; return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h }; }
