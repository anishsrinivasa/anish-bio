// The map for thumbs: the engine draws it and knows its places (src/mapview.cpp); here is the button at the top right, the fingers on it while it is open (one moves it, two bring it nearer, a tap chooses a place, a tap on "Go there" goes), a cross, and a button back to where one stands. With a keyboard, M and the mouse are the engine's own.
import { sized } from './size.js';
const $ = i => document.getElementById(i);

export function createMap({ before = () => 0, after = () => 0, thumbs = () => false } = {}) {
  const b = $('mapopen'), lay = $('maplay'), held = new Map(); let engine = null, was = 0, tap = null, W = 1, H = 1, left = 0, top = 0, apart = 0, mid = null;
  const size = () => { const r = $('canvas').getBoundingClientRect(), on = thumbs(); W = r.width || 1; H = r.height || 1; left = r.left; top = r.top; engine._on_map_size(on ? H : 0, on ? 56 + (parseFloat(getComputedStyle(lay).paddingTop) || 0) : 0); };      // its letters are to be as large as those of the page, and nothing of it under the cross
  const say = (x, y, dx, dy, f, up) => engine._on_map_at((x - left - W / 2) / H, (y - top - H / 2) / H, dx / H, dy / H, f, up ? 1 : 0);
  function look() {      // the engine closes it by itself too: when one goes somewhere, and by its keys
    const is = engine._map_open(); if (is !== was) {
      const open = is === 2 && thumbs(), shut = was === 2 && is !== 2; b.classList.toggle('waits', is === 1); b.setAttribute('aria-expanded', is === 2); was = is; held.clear(); tap = mid = null;
      if (is === 2) size(); document.body.classList.toggle('map', open); lay.hidden = !open; if (open) { before(); $('closemap').focus({ preventScroll: true }); } if (shut) after();
    } requestAnimationFrame(look);
  }
  const show = on => { if (!engine) return; if (on) { before(); size(); } engine._on_map(on ? 1 : 0); };
  b.onclick = () => show(!was); $('closemap').onclick = () => show(false); $('maphome').onclick = () => engine?._on_map(2);

  // a tap in the small round map opens the sheet too; a thumb that stays or moves there walks as before. The engine says where the disc ends (--mini) and how large its unit is: 105 of them from the middle to the ring, 12 to the edge
  let small = null; const layer = $('touch'), inside = e => { const c = getComputedStyle(document.documentElement), v = q => parseFloat(c.getPropertyValue(q)) || 0, u = v('--unit'), r = $('canvas').getBoundingClientRect(); return Math.hypot(e.clientX - r.left - v('--mini') + 105 * u, e.clientY - r.top - 117 * u) < 105 * u; };
  layer.addEventListener('pointerdown', e => { small = e.pointerType !== 'mouse' && !document.body.classList.contains('clear') && inside(e) ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
  layer.addEventListener('pointerup', e => { if (small?.id === e.pointerId && e.timeStamp - small.t < 350 && Math.hypot(e.clientX - small.x, e.clientY - small.y) < 9 && !was) show(true); small = null; });

  const where = () => { const p = [...held.values()], n = p.length || 1; mid = { x: p.reduce((a, q) => a + q.x, 0) / n, y: p.reduce((a, q) => a + q.y, 0) / n }; apart = p.length === 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; };
  lay.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); if (e.button || held.size > 1) return; try { lay.setPointerCapture(e.pointerId); } catch { /* already lifted */ } held.set(e.pointerId, { x: e.clientX, y: e.clientY }); tap = held.size === 1 ? { x: e.clientX, y: e.clientY } : null; where(); });
  lay.addEventListener('pointermove', e => {
    const p = held.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) < 9) return; tap = null;      // a finger never lies quite still
    const m = mid, d = apart; where(); say(mid.x, mid.y, mid.x - m.x, mid.y - m.y, d > 8 && apart > 8 ? apart / d : 1);
  });
  lay.addEventListener('pointerup', e => { if (!held.delete(e.pointerId)) return; if (tap) say(tap.x, tap.y, 0, 0, 1, true); tap = null; where(); }); lay.addEventListener('pointercancel', e => { held.delete(e.pointerId); tap = null; where(); });
  lay.addEventListener('wheel', e => { e.preventDefault(); say(e.clientX, e.clientY, 0, 0, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .004)); }, { passive: false });
  for (const t of ['touchstart', 'touchmove', 'dblclick', 'contextmenu']) lay.addEventListener(t, e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false }); sized(() => { if (was === 2) size(); });
  return { start(eng) { if (!eng._on_map) return; engine = eng; b.hidden = false; requestAnimationFrame(look); }, close: () => show(false), get on() { return was > 0; } };
}
