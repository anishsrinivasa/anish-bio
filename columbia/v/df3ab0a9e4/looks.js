// The ready-made characters in a dozen outfits each (characters.json: `look`, and in `others` what is different): three looks for everybody who does not give a photo made four people in the same navy hood before Low.
// At the door each of the three is dealt one outfit, and the tile shows it. Who came before that has the look of the tile as it was: while their player is away the others see them in an outfit that follows from their number,
// the same on every page; with their player there, and for the player, they are as they were chosen.
import { file } from './config.js';
import { store } from './net.js';
let table = []; export const loaded = fetch(file('characters.json')).then(r => r.json()).then(t => table = t);
export const MANY = c => 1 + (c.others?.length || 0), outfit = (c, n) => n ? { ...c.look, ...c.others[n - 1] } : c.look;
const plain = l => JSON.stringify(Object.entries({ ...l, face: null, hairC: 0 }).sort((a, b) => a[0] < b[0] ? -1 : 1)), same = (a, b) => plain(a) === plain(b);      // the colour of the hair was mended once: the characters of before still have the old one
/** which ready character this look is, and in which outfit: { c, n }, or undefined */
export function readyOf(look) { if (!look || look.face) return; for (const c of table) for (let n = 0; n < MANY(c); n++) if (same(outfit(c, n), look)) return { c, n }; const c = table.find(c => c.look.body === look.body); return c && { c, n: 0 }; }
/** the outfits of this browser: the same ones when the page is opened again */
export function dealt() { const had = store.json('deal') || {}, o = {}; for (const c of table) o[c.id] = Number.isInteger(had[c.id]) && had[c.id] >= 0 && had[c.id] < MANY(c) ? had[c.id] : Math.floor(Math.random() * MANY(c)); store.set('deal', JSON.stringify(o)); return o; }
/** what others see of somebody: p of the server */
export function seen(p) { if (p.online || !p.look || p.look.face) return p.look; const c = table.find(c => same(c.look, p.look)); return c ? outfit(c, p.id * 5 % MANY(c)) : p.look; }
export const portrait = (c, n) => file(`portraits/${c.id}${n || ''}.jpg`);
