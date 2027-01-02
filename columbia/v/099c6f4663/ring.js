// The wheel of gestures: the engine draws it and knows its fields (src/ring.cpp, src/emotes.cpp); here is the button at the top right, and the finger or free mouse on the picture while it is open. With the mouse caught, G and the mouse are the engine's own.
const $ = i => document.getElementById(i);

export function createRing({ before = () => 0, after = () => 0 } = {}) {
  const b = $('ringopen'), lay = $('ringlay'); let engine = null, on = false, from = null, seen = 0, down = null;
  const there = () => !!engine?._ring_open?.(), say = (e, up) => { const r = $('canvas').getBoundingClientRect(); engine._on_ring_at((e.clientX - r.left - r.width / 2) / r.height, (e.clientY - r.top - r.height / 2) / r.height, up ? 1 : 0); };
  function watch() { if (!on) return; if (there()) seen = 1; else if (seen || performance.now() > on + 3000) return shut(); requestAnimationFrame(watch); }      // it is open from the next picture on
  function shut() { if (!on) return; on = false; lay.hidden = true; document.body.classList.remove('wheel'); b.setAttribute('aria-expanded', 'false'); after(); }
  function open() { if (!engine?._on_ring || on) return; before(); engine._on_ring(); on = performance.now(); seen = 0; lay.hidden = false; document.body.classList.add('wheel'); b.setAttribute('aria-expanded', 'true'); requestAnimationFrame(watch); }
  const close = () => { if (on && there()) engine._on_ring(); };
  // a tap leaves it open; a finger that goes on to a field takes it when it is lifted
  b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); from = null; if (on) return close(); open(); if (e.pointerType !== 'mouse' && on) { from = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } } });
  b.addEventListener('pointermove', e => { if (from?.id !== e.pointerId) return; from.far ||= Math.hypot(e.clientX - from.x, e.clientY - from.y) > 24; if (from.far) say(e); });
  b.addEventListener('pointerup', e => { if (from?.id === e.pointerId) { if (from.far) say(e, true); from = null; } }); b.addEventListener('pointercancel', () => { from = null; });
  b.addEventListener('click', e => { if (!e.detail) on ? close() : open(); });      // the keyboard, a screen reader
  lay.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.button) return close(); down = e.pointerId; try { lay.setPointerCapture(e.pointerId); } catch { /* already lifted */ } say(e); }); lay.addEventListener('pointermove', e => say(e)); lay.addEventListener('pointerup', e => { if (!e.button && e.pointerId === down) say(e, true); down = null; });      // not for the finger that opened it: Safari gives its lifting to what lies on top by then
  for (const t of ['touchstart', 'touchmove', 'dblclick', 'contextmenu']) for (const x of [lay, b]) x.addEventListener(t, e => e.preventDefault(), { passive: false });
  new ResizeObserver(() => document.documentElement.style.setProperty('--pill', $('pill').offsetWidth + 'px')).observe($('pill')); new ResizeObserver(() => document.documentElement.style.setProperty('--ring', b.offsetWidth + 'px')).observe(b); $('canvas').addEventListener('contextmenu', e => e.preventDefault());      // the right button zooms
  return { start(eng) { engine = eng; b.hidden = !eng._on_ring; }, close, get on() { return !!on; } };
}
