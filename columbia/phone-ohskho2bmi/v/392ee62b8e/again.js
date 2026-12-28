// The page begins again by itself when the graphics card gives up or memory runs short: what has to live through that lies in sessionStorage, which belongs to this one tab and goes with it.
//   morningside.again    {at, why, words, enter, fresh, place, waiting, faults}     for the page that comes next, which takes it away at once
//   morningside.times    [at, ...]       when it began again by itself. At most twice in half an hour, then it stops and says what helps: a page must never go round and round
//   morningside.faults   [{words, stage, tier, share, took}, ...]       what went wrong in this tab, the last three, for "Send what went wrong" (start.js)
const MOST = 2, WHILE = 18e5, FAULTS = 3;
const read = k => { try { return JSON.parse(sessionStorage.getItem('morningside.' + k)); } catch { return null; } }, write = (k, v) => { try { v ? sessionStorage.setItem('morningside.' + k, JSON.stringify(v)) : sessionStorage.removeItem('morningside.' + k); return true; } catch { return false; } };
const lately = () => { const t = read('times'); return Array.isArray(t) ? t.filter(at => Math.abs(Date.now() - at) < WHILE) : []; };

export const came = (() => { const n = read('again'); write('again', null); return n && Math.abs(Date.now() - n.at) < 3e5 ? n : null; })();      // from the page before this one, or null
export const may = () => write('times', lately()) && lately().length < MOST;      // where nothing can be written down nobody could count, so it does not begin at all
export function go(state, byHand, free) { if (byHand) write('times', null); else if (!free && !write('times', [...lately(), Date.now()])) return false; if (!write('again', { ...state, at: Date.now() }) && !byHand) return false; location.reload(); return true; }      // byHand: the visitor has pressed a button, and counting begins anew; free: nothing is wrong with the campus, a telephone has cleared away a page that nobody saw, and that is not counted
export const faults = () => { const f = read('faults'); return Array.isArray(f) ? f : []; };
export function note(fault) { write('faults', [...faults(), fault].slice(-FAULTS)); }
export const sent = () => write('faults', null);
