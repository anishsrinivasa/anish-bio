// The page's side of the maker of heads: makeHead() and remake() of make.js as docs/OWNHEADS.md describes them, answered by the worker work.js; where a browser cannot start such a worker, by the page itself.
//   make(file, {onProgress(0..1, words), more: [files], choices}), again(choices) -> {head, look, parts, photo, camera, tell}      able() -> {hairs: [names], more: whether further pictures are of use}      stop(): what is being made is given up, and the memory given back
export class PhotoError extends Error { constructor(code, words) { super(words); this.name = 'PhotoError'; this.code = code; } }
let w = null, no = 0, here = null; const open = new Map();
const wrong = q => q.words ? new PhotoError(q.code, q.words) : Object.assign(new Error('The maker of heads stopped: ' + q.why), { broken: true });
function worker() {
  if (w) return w; const at = new URL('./work.js', import.meta.url); if (/[?&]say=1\b/.test(location.search)) at.search = 'say=1'; const mine = w = new Worker(at, { type: 'module', name: 'own head' }); let heard = false;
  w.onmessage = ({ data: q }) => { heard = true; const o = open.get(q.no); if (!o) return; if (q.words !== undefined || q.at !== undefined) return o.tell?.(q.at, q.words); open.delete(q.no); q.wrong ? o.no(wrong(q.wrong)) : o.yes(q.got); };
  w.onerror = e => { e.preventDefault?.(); if (w !== mine) return; w = null; const all = [...open.values()]; open.clear(); for (const o of all) if (heard) o.no(wrong({ why: e.message || 'the worker is gone' })); else inPage(o.q, o.tell).then(o.yes, o.no); if (!heard) here ||= import('./work.js'); }; return w;
}
async function inPage(q, tell) { try { const [s, m] = await Promise.all([here ||= import('./work.js'), import('./make.js')]); return await s.serve(m, q, tell); } catch (e) { throw e?.code ? new PhotoError(e.code, e.message) : wrong({ why: String(e?.stack || e) }); } }
const ask = (q, tell) => { if (here) return inPage(q, tell); let to; try { to = worker(); } catch { here = import('./work.js'); return inPage(q, tell); } return new Promise((yes, not) => { q.no = ++no; open.set(q.no, { yes, no: not, tell, q }); to.postMessage(q); }); };
export const make = (file, { onProgress, more, choices } = {}) => ask({ do: 'make', file, more, choices }, onProgress), again = choices => ask({ do: 'again', choices }), able = () => ask({ do: 'able' });
export function stop() { w?.terminate(); w = null; for (const o of open.values()) o.no(Object.assign(new Error('given up'), { given: true })); open.clear(); }
