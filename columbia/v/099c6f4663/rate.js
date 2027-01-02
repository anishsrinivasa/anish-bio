// The frame rate for the player: a small figure under the buttons (off at first), what helps when it is low, and once a visit a quiet line when it stays low. The box of ?fps=1 (fps.js) is for us.
import { NAMES } from './tier.js'; import { numbers } from './start.js'; import { store } from './net.js'; import { TIERS } from './config.js'; import { hand } from './sideways.js';
// The engine keeps an even pace by itself and gives up pixels and detail for it within seconds (src/hold.cpp). The slowest pace it chooses is 25 a second: what stays under 24 is past all it can do, and only then is the player asked
const LOW = 24, LONG = 15, CALM = 20;      // pictures a second; seconds of walking; seconds after arriving, while the rest of the world comes in
const BUSY = ['quiet', 'sheet', 'clear', 'photo', 'map'], $ = i => document.getElementById(i);

export function createRate({ turned }) {      // turned: the line has come or gone
  const box = $('rate'), count = $('ratenow'), on = $('rateon'), helps = $('helps'), list = $('helplist'); let engine = null, was = null, here = 0, low = 0, asked = false, says = '', battery = null;
  navigator.getBattery?.().then(b => { battery = b; }, () => {});      // Chrome and its kin; elsewhere nobody knows, and nothing is said of it
  const less = () => NAMES[TIERS.filter(t => t < (numbers(engine)?.tier ?? engine.tier)).at(-1)];
  function fill() {
    const to = less(), lines = [battery?.charging === false && `Plug in your ${hand || 'computer'}. It can run slower on battery.`, to && `Set Graphics detail to ${to}.`, 'Close other tabs and apps. If it is still slow, close this page and open it again.'].filter(Boolean);
    if (lines.join() !== [...list.children].map(l => l.textContent).join()) list.replaceChildren(...lines.map(l => Object.assign(document.createElement('p'), { textContent: l })));
  }
  function say(words) { if (says === words) return; says = words; turned(); }
  function tick() {      // once a second
    if (helps.open) fill(); const n = document.hidden ? null : numbers(engine), k = engine._on_state() >>> 2, now = n && { frames: n.frames, t: performance.now(), x: engine.HEAPF32[k + 5], y: engine.HEAPF32[k + 6] }, old = was; was = now; if (!now || !old) return;
    const s = (now.t - old.t) / 1000, rate = (now.frames - old.frames) / s, way = Math.hypot(now.x - old.x, now.y - old.y), text = String(Math.round(rate)); if (count.textContent !== text) count.textContent = text;
    here = way > 60 ? 0 : here + 1;      // so far in a second: set down somewhere else
    if (here < CALM || BUSY.some(c => document.body.classList.contains(c))) { low = 0; return; } if (asked || way < .3 * s) return; low = rate < LOW ? low + 1 : 0; if (low < LONG) return;
    asked = true; const to = less(); if (!to || store.get('slow')) return; say(`Running slowly? Try Graphics detail: ${to}`); setTimeout(say, 30000, '');
  }
  on.checked = !!store.get('fps'); box.hidden = !on.checked; on.onchange = () => { box.hidden = !on.checked; store.set('fps', on.checked ? '1' : null); }; helps.addEventListener('toggle', () => { if (helps.open && engine) fill(); });
  return {
    start(eng) { engine = eng; setInterval(tick, 1000); }, arrive() { here = low = 0; }, get says() { return says; }, never() { store.set('slow', '1'); say(''); },
    help() { say(''); helps.open = true; fill(); $('detail').focus({ preventScroll: true }); $('device').scrollIntoView({ block: 'nearest' }); },      // in the list of people, which is open by then
  };
}
