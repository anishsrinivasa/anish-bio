// A telephone ends a page that takes too much memory without a word, and loads it again: the same thing would happen again, for ever. So the page writes down what it is trying before it starts and strikes it out when the world has run for a while.
// A note that nobody struck out means that the last start ended badly: the next one asks for less. The notes lie in localStorage:
//   morningside.trying   {id: {tier, share, stage, at, away}}   what is being tried, by each open page
//   morningside.low      {tier, share, at, deaths, told}        no more than this, because more has failed; forgotten after two weeks
//   morningside.good     {tier, share, gpu, at}                 what ran well the last time, and on which graphics card
import { TIERS } from './config.js';
const read = k => { try { return JSON.parse(localStorage.getItem('morningside.' + k)); } catch { return null; } }, write = (k, v) => { try { v ? localStorage.setItem('morningside.' + k, JSON.stringify(v)) : localStorage.removeItem('morningside.' + k); } catch { /* private window: then there is no memory */ } };
const DAY = 864e5, id = Math.random().toString(36).slice(2), LOCK = 'morningside.' + id;
export const below = ({ tier, share }) => tier > TIERS[0] ? { tier: tier - 1, share: 1 } : { tier: TIERS[0], share: Math.max(.5, Math.round((share || 1) * 75) / 100) };
const less = (a, b) => a.tier < b.tier || a.tier === b.tier && a.share < b.share;
let mine = null; const save = () => { const all = read('trying') || {}; if (mine) all[id] = mine; else delete all[id]; write('trying', Object.keys(all).length ? all : null); };

// Looks for notes of pages that are no longer there. -> what they tried when they ended, the heaviest, or null
export async function fallen() {
  const all = read('trying'); if (!all) return null; let open = null; try { open = new Set((await navigator.locks.query()).held.map(l => l.name)); } catch { /* an old browser: then nobody else is taken to be there */ }
  let worst = null; for (const [k, n] of Object.entries(all)) { if (k === id || open?.has('morningside.' + k)) continue; delete all[k]; if (!n.away && Date.now() - n.at < 7 * DAY && (!worst || less(worst, n))) worst = n; }      // away: the page was not to be seen then, and a telephone clears those away whatever they hold
  write('trying', Object.keys(all).length ? all : null); if (worst) down(worst); return worst;
}
// more than this has failed on this device
export function down(tried) { const was = low(), next = below(tried); write('low', { ...(was && less(was, next) ? { tier: was.tier, share: was.share } : next), at: Date.now(), deaths: (was?.deaths || 0) + 1, told: false }); write('good', null); }
export function told() { const l = read('low'); if (l) write('low', { ...l, told: true }); }      // the player has been told of it
export function low() { const l = read('low'); return l && Date.now() - l.at < 14 * DAY ? l : null; }
export const capped = want => { const l = low(); return l && less(l, want) ? { tier: l.tier, share: l.share } : want; };
export const good = gpu => { const g = read('good'); return g && g.gpu === gpu && Date.now() - g.at < 30 * DAY ? { tier: g.tier, share: g.share } : null; };
export const picked = () => { write('low', null); write('good', null); };      // the player has chosen by hand: a new beginning

export function begin(what) { mine = { ...what, stage: 'download', at: Date.now(), away: document.hidden }; save(); navigator.locks?.request(LOCK, () => new Promise(() => {})).catch(() => {}); }      // held until this page is gone, however it goes
export function stage(name) { if (mine) { mine.stage = name; mine.at = Date.now(); save(); } }
export function end() { mine = null; save(); }                                        // nothing is being tried any more
export function well(what, gpu) { end(); write('good', { ...what, gpu, at: Date.now() }); }      // it runs
export function lost() { if (mine ? mine.away : document.hidden) return end(); down(mine || lostAt || { tier: 0, share: 1 }); end(); }
let lostAt = null; export const running = what => { lostAt = what; };                  // what a graphics card that gives up later on was drawing
document.addEventListener('visibilitychange', () => { if (mine) { mine.away = document.hidden; save(); } });
addEventListener('pagehide', () => { const m = mine; end(); mine = m; }); addEventListener('pageshow', e => { if (e.persisted && mine) save(); });      // left or loaded again on purpose
