// The schools of web/schools.json: the menu offers them, the tags show their short names.
import { file } from './config.js';
const by = new Map(); let all = [];
export const list = { name: id => by.get(id)?.name || '', short: id => by.get(id)?.short || '', has: id => by.has(id), get all() { return all; } };
export async function loadSchools() { all = await (await fetch(file('schools.json'))).json(); for (const s of all) by.set(s.id, s); return all; }
