// A page that is put away and comes back. A telephone throws a page away that is not in front, without a word, and loads it again when one returns to it; it does the same to a page that takes too much memory while one looks at it.
// So whoever walks writes down where, in sessionStorage, which belongs to this one tab and outlives both. A page that is left or loaded again on purpose strikes the note out ('pagehide', which a page thrown away never hears).
//   morningside.here   {id, at, away, x, y, h, waiting, tier, share}      away: nobody looked at the page when this was written
// gate.js calls back() before anything else: it turns the note into the one of again.js, and app.js goes on from there as after a lost graphics card.
import { device } from './tier.js';
const KEY = 'morningside.here', LONG = 12 * 36e5, id = Math.random().toString(36).slice(2), LOCK = KEY + '.' + id, read = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { v ? sessionStorage.setItem(k, JSON.stringify(v)) : sessionStorage.removeItem(k); } catch { /* then one comes back to the door */ } };
let tell = null, held = false, gone = false; const put = () => { if (gone) return; const n = tell?.(); write(KEY, n && { ...n, id, at: Date.now(), away: document.hidden }); };
// tell() -> what is to be remembered now, or null while one is not on campus
export function keep(f) {
  tell = f; if (!held) { held = true; navigator.locks?.request(LOCK, () => new Promise(() => {})).catch(() => {}); }      // held until this page is gone: a tab that was doubled finds the note of one that is still there
  put(); setInterval(() => { if (!document.hidden) put(); }, 2000); document.addEventListener('visibilitychange', put); addEventListener('pagehide', () => { gone = true; write(KEY, null); /* 'visibilitychange' may come after it */ }); addEventListener('pageshow', () => { gone = false; put(); });
}
const trying = () => { try { return Object.values(JSON.parse(localStorage.getItem('morningside.trying')) || {}).some(n => !n.away); } catch { return false; } };
export async function back() {
  const n = read(KEY); if (!n) return; write(KEY, null); if (read('morningside.again') || !(Math.abs(Date.now() - n.at) < LONG)) return; const open = await navigator.locks?.query().then(q => q.held.map(l => l.name), () => []) || []; if (open.includes(KEY + '.' + n.id)) return;
  let words = ''; if (!n.away) {      // ended while somebody looked at it. On a telephone that means memory: it comes back with less, twice at most; a computer was more likely switched off, and begins at the door as ever
    const { phone, tablet } = device(); if (!phone && !tablet) return; if (!trying()) (await import('./tries.js')).down({ tier: n.tier, share: n.share }); /* while it was being put together tries.js has its own note */
    const t = (read('morningside.times') || []).filter(at => Math.abs(Date.now() - at) < 18e5); if (t.length > 1) return; write('morningside.times', [...t, Date.now()]); /* counted as in again.js, which may not be loaded yet: it takes its note as it is loaded */ words = 'The campus was a bit much for this device. It comes back with a little less detail.';
  }
  write('morningside.again', { at: Date.now(), why: n.away ? 'away' : 'memory', words, enter: true, fresh: false, place: [n.x, n.y].every(Number.isFinite) ? { x: n.x, y: n.y, h: n.h } : null, waiting: n.waiting || null });
}
