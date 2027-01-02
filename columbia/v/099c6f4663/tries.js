// A telephone ends a page that takes too much memory without a word, and loads it again: the same thing would happen again, for ever. So the page writes down what it is trying before it starts and strikes it out when the world has run for a while.
// A note that nobody struck out means that the last start ended badly: the next one asks for less. The notes lie in localStorage:
//   morningside.trying   {id: {tier, share, more, stage, at, away}}   what is being tried, by each open page
//   morningside.low      {tier, share, more, at, deaths, days, told}  no more than this, because more has failed; for so many days. A telephone's memory is what it is: two weeks. A computer may only have been full
//                                                               of other programs: more is tried again after a day, and if that fails too after three, then after two weeks
//   morningside.good     {tier, share, more, gpu, at}           what ran well the last time, and on which graphics card. A telephone's without `more` is from before 2027, when none was given more than Light whatever it could do: it does not count
// Each note says by which NOTES it was made. Others do not count: in the first version, 25 and 26 December, High had no ground, no computer with Windows got in at all, and then for some hours nobody was given more than Standard, whatever the device could do.
import { SPACE, TIERS } from './config.js';
import { device } from './tier.js';
const read = k => { try { return JSON.parse(localStorage.getItem(SPACE + k)); } catch { return null; } }, write = (k, v) => { try { v ? localStorage.setItem(SPACE + k, JSON.stringify(v)) : localStorage.removeItem(SPACE + k); } catch { /* private window: then there is no memory */ } };
const NOTES = 2, note = k => { const n = read(k); return n?.v === NOTES ? n : null; };
const DAY = 864e5, HAND = (d => d.phone || d.tablet)(device()), FIRST = HAND ? 14 : 1, id = Math.random().toString(36).slice(2), LOCK = SPACE + id;
// A quick telephone (more) keeps its pixels when it goes back to the small world; if that fails too, it is one like all others. A strong computer grows no more, and only then goes below Standard
export const below = ({ tier, share, more }) => tier > TIERS[0] && !(more && tier === 1 && !HAND) ? { tier: tier - 1, share: 1, more } : more ? { tier, share: 1 } : { tier: TIERS[0], share: Math.max(.5, Math.round((share || 1) * 75) / 100) };
const less = (a, b) => a.tier !== b.tier ? a.tier < b.tier : !a.more !== !b.more ? !a.more : a.share < b.share, pick = n => ({ tier: n.tier, share: n.share, more: !!n.more });
let mine = null; const save = () => { const all = read('trying') || {}; if (mine) all[id] = mine; else delete all[id]; write('trying', Object.keys(all).length ? all : null); };

// Looks for notes of pages that are no longer there. -> what they tried when they ended, the heaviest, or null
export async function fallen() {
  const all = read('trying'); if (!all) return null; let open = null; try { open = new Set((await navigator.locks.query()).held.map(l => l.name)); } catch { /* an old browser: then nobody else is taken to be there */ }
  let worst = null; for (const [k, n] of Object.entries(all)) { if (k === id || open?.has(SPACE + k)) continue; delete all[k]; if (n.v === NOTES && !n.away && Date.now() - n.at < 7 * DAY && (!worst || less(worst, n))) worst = n; }      // away: the page was not to be seen then, and a telephone clears those away whatever they hold
  write('trying', Object.keys(all).length ? all : null); if (worst) down(worst); return worst;
}
// more than this has failed on this device
export function down(tried) {
  const was = low(), before = note('low'), next = below(tried), days = was ? was.days : before && Date.now() - before.at < 30 * DAY ? Math.min(14, before.days * 3) : FIRST;
  write('low', { v: NOTES, ...(was && less(was, next) ? pick(was) : next), at: Date.now(), deaths: (was?.deaths || 0) + 1, days: Math.max(days, FIRST), told: false }); write('good', null);
}
export function told() { const l = note('low'); if (l) write('low', { ...l, told: true }); }      // the player has been told of it
export function low() { const l = note('low'); return l && Date.now() - l.at < l.days * DAY ? l : null; }
export const capped = want => { const l = low(); return l && less(l, want) ? pick(l) : want; };
// strong: this is a computer that is held for a strong one (tier.js). A note without `more` was made on a battery, or before there was such a thing: then the trial is asked again
export const good = (gpu, strong = false) => { const g = note('good'), l = note('low'); return g && g.gpu === gpu && !(strong && g.tier && !g.more) && ('more' in g || !device().phone) && Date.now() - g.at < 30 * DAY && !(l && !low() && !less(l, g)) ? pick(g) : null; };      // what ran well only because no more was allowed at that time does not count when more is allowed again
export const picked = () => { write('low', null); write('good', null); };      // the player has chosen by hand: a new beginning

export function begin(what) { mine = { v: NOTES, ...what, stage: 'download', at: Date.now(), away: document.hidden }; save(); navigator.locks?.request(LOCK, () => new Promise(() => {})).catch(() => {}); }      // held until this page is gone, however it goes
export function stage(name) { if (mine) { mine.stage = name; mine.at = Date.now(); save(); } }
export function end() { mine = null; save(); }                                        // nothing is being tried any more
export function well(what, gpu) { end(); const l = note('low'); if (l && !low() && less(l, what)) write('low', null); write('good', { v: NOTES, ...what, gpu, at: Date.now() }); }      // it runs
export function lost() { if (mine ? mine.away : document.hidden) return end(); down(mine || lostAt || { tier: 0, share: 1 }); end(); }
let lostAt = null; export const running = what => { lostAt = what; };                  // what a graphics card that gives up later on was drawing
document.addEventListener('visibilitychange', () => { if (mine) { mine.away = document.hidden; save(); } });
addEventListener('pagehide', () => { const m = mine; end(); mine = m; }); addEventListener('pageshow', e => { if (e.persisted && mine) save(); });      // left or loaded again on purpose
