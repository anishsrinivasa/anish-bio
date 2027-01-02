// Telephones are held sideways on campus, tablets either way: while one is upright a cover lies over everything and asks to turn it, and goes by itself. At the door, where one types, both are fine. Computers never see it.
import { device } from './tier.js'; import { sized, upright } from './size.js';
const $ = i => document.getElementById(i), { phone, tablet } = device();
export const hand = phone ? 'phone' : tablet ? 'tablet' : '';      // what it is held in the hand as; empty: a computer

// now: the stage of app.js; turned: the cover has come or gone because of the device
export function createSideways({ now, turned }) {
  const d = $('turn'); let on = '';
  // While the campus loads it stands over the picture at the door, and the progress below stays in sight; later it is modal: it lies over an open question too, and neither focus nor fingers get behind it
  function look() { const s = now(), want = phone && ['loading', 'campus'].includes(s) && upright() ? s : ''; if (want !== on) { on = want; if (d.open) d.close(); if (on === 'loading') d.show(); else if (on) d.showModal(); } return !!on; }
  d.addEventListener('cancel', e => e.preventDefault()); d.addEventListener('close', () => { if (on && !d.open) { on = ''; look(); } });      // Android's way back closes it all the same the second time
  sized(() => { const was = !!on; if (look() !== was) turned(); });
  return { look, get on() { return !!on; } };
}
// An Android telephone fills the screen and keeps it sideways, even where turning is locked, if it is asked within a tap. Where that is refused, and in Safari, which has no such lock, the cover does the work
export async function hold() { if (phone && screen.orientation?.lock) try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* then it is turned by hand */ } }
export const free = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
