// Thumbs: a stick wherever the left one lands, the view follows the right one, two fingers bring the camera nearer or farther, and buttons: camera, run, jump, and sitting down where there is something to sit on.
const $ = i => document.getElementById(i);

export function createTouch(net) {
  const layer = $('touch'), stick = $('stick'), knob = stick.firstElementChild, run = document.querySelector('[data-pad=run]'), sit = document.querySelector('[data-pad=sit]'), R = 52; let engine = null, on = false;
  let walk = null, ahead = 0, aside = 0, rim = false, turn = 0, tilt = 0, jump = 0, leap = 0, down = 0, bench = -1, said = '', wave = 0, hand = 0, holding = 0, sprint = false, busy = false, spread = 0; const look = new Map();
  const place = (x, y) => stick.style.transform = `translate3d(${x}px,${y}px,0)`, knobTo = (x, y) => knob.style.transform = `translate3d(${x}px,${y}px,0)`;
  const css = n => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)) || 0;
  function rest() { walk = null; ahead = aside = 0; rim = false; stick.classList.remove('held'); knobTo(0, 0); place(96 + css('--left'), innerHeight - 104 - css('--bottom')); }
  function letGo() { rest(); hand = 0; clearTimeout(holding); holding = 0; $('hands').hidden = true; look.clear(); turn = tilt = jump = 0; for (const b of document.querySelectorAll('.held')) b.classList.remove('held'); }

  layer.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { use(false); return; }      // a computer that has both: the mouse gets the picture back
    e.preventDefault(); try { layer.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
    if (!walk && e.clientX < innerWidth * .42) { walk = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.classList.add('held'); place(e.clientX, e.clientY); } else if (look.size < 2) { look.set(e.pointerId, { x: e.clientX, y: e.clientY }); spread = 0; }
  });
  layer.addEventListener('pointermove', e => {
    if (walk?.id === e.pointerId) {
      let x = e.clientX - walk.x, y = e.clientY - walk.y; const d = Math.hypot(x, y); if (d > R) { walk.x += x * (1 - R / d) * .5; walk.y += y * (1 - R / d) * .5; place(walk.x, walk.y); x *= R / d; y *= R / d; }      // the stick comes along when the thumb wanders off
      knobTo(x, y); const m = Math.min(1, d / R), k = m < .16 ? 0 : 1 / R; ahead = -y * k; aside = x * k; rim = m > .93; return;
    }
    const p = look.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (look.size === 2) { const [a, b] = [...look.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) engine?._on_zoom((d - spread) / 34); spread = d; return; }
    const k = 2.1 / Math.min(560, Math.max(360, Math.min(innerWidth, innerHeight * 1.3))); turn -= dx * k; tilt -= dy * k * .8;
  });
  const up = e => { if (walk?.id === e.pointerId) rest(); look.delete(e.pointerId); spread = 0; }; layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) layer.addEventListener(t, e => e.preventDefault(), { passive: false });

  for (const b of document.querySelectorAll('[data-pad]')) {
    const what = b.dataset.pad, press = e => { e.preventDefault(); if (what === 'jump') { jump = leap = 4; b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } } else if (what === 'run') { sprint = !sprint; run.setAttribute('aria-pressed', sprint); } else if (what === 'sit') down = 16; else if (what === 'hand') { if (!$('hands').hidden) return more(false); clearTimeout(holding); holding = setTimeout(() => { holding = 0; more(true); }, 380); b.classList.add('held'); if (!e.detail && e.type === 'click') { clearTimeout(holding); holding = 0; wave = 32; b.classList.remove('held'); } } else engine?._on_camera(); };
    b.addEventListener('pointerdown', press); b.addEventListener('click', e => { if (!e.detail && what !== 'jump') press(e); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { if (what === 'jump') jump = 0; if (what === 'hand' && holding) { clearTimeout(holding); holding = 0; if (t === 'pointerup') wave = 32; } b.classList.remove('held'); }); b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // the other hands: a small row over the button, open until one is chosen; pointing and clapping go on while the finger stays
  function more(on) { $('hands').hidden = !on; } for (const b of document.querySelectorAll('[data-hand]')) { const go = e => { e.preventDefault(); hand = +b.dataset.hand; wave |= hand; b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } }, end = () => { if (!hand) return; hand = 0; b.classList.remove('held'); more(false); }; b.addEventListener('pointerdown', go); b.addEventListener('click', e => { if (!e.detail) { wave |= +b.dataset.hand; more(false); } }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, end); b.addEventListener('contextmenu', e => e.preventDefault()); }
  function frame() {
    if (!on || !engine) return; const seat = net.here?.seat || 0; const words = seat && engine._use_words ? engine.UTF8ToString(engine._use_words()) : ''; if (seat !== bench || words !== said) { bench = seat; said = words; sit.hidden = !seat; sit.setAttribute('aria-pressed', seat > 1); sit.setAttribute('aria-label', words || 'Sit down'); sit.lastElementChild.textContent = words; sit.classList.toggle('other', seat === 1 && !!words && words !== 'sit down'); } const buttons = (sprint && walk ? 2 : rim ? 1 : 0) | jump | leap | down | wave | hand /* a tap may be over before the next picture */, now = !!(walk || turn || tilt || buttons);
    if (now || busy) engine._on_input(ahead, aside, turn, tilt, buttons); busy = now; turn = tilt = leap = down = wave = 0; requestAnimationFrame(frame);
  }
  function use(yes) { if (on === yes) return; on = yes; engine?._on_thumbs(yes ? 1 : 0); layer.hidden = !yes; $('pads').hidden = !yes; document.body.classList.toggle('thumbs', yes); if (yes) { rest(); requestAnimationFrame(frame); } else { letGo(); engine?._on_input(0, 0, 0, 0, 0); } }
  addEventListener('resize', () => { if (on && !walk) rest(); }); addEventListener('blur', letGo);
  addEventListener('pointerdown', e => { if (engine && !on && e.pointerType === 'touch') use(true); }, true);
  return { start(eng) { engine = eng; if (matchMedia('(pointer:coarse)').matches) use(true); }, letGo, get on() { return on; } };
}
