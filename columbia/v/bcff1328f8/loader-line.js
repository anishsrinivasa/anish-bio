// Beside the page's own thread: brings what follows while somebody walks already (loader.js, `far`). To read a download, to lay it into the browser's store and to join a large file out of its parts takes copies of many megabytes, and each of them was a late picture.
// in: {id, url, size, cache, key}: bring this; {id, stop: 1}: leave it; {id, join: [arrays], size}: one array out of several.   out: {id, got}: so many bytes more (or fewer); {id, b, net}: here it is, net: it came over the line; {id, gone}, {id, error}, {id, stopped}
const TRIES = 6, STALL = 25000, wait = ms => new Promise(r => setTimeout(r, ms)), going = new Map(); let store;
async function open(name) { if (store === undefined) { try { store = await caches.open(name); } catch { store = null; } } return store; }
const give = (id, b, net) => postMessage({id, b, net}, [b.buffer]);
async function bring({id, url, size, cache, key = url}) {      // key: under what address it is kept
  const me = {stop: null, left: false}; going.set(id, me); const c = await open(cache), kept = c && await c.match(key).catch(() => null);
  if (kept) try { const b = new Uint8Array(await kept.arrayBuffer()); if (b.length === size) { postMessage({id, got: size}); return give(id, b, false); } } catch (e) { console.warn(url, e.message); }
  for (let n = 1; !me.left; n++) {
    let got = 0, said = 0, then = performance.now(), bell = 0; const stop = me.stop = new AbortController(), awake = () => { clearTimeout(bell); bell = setTimeout(() => stop.abort(), STALL); }, say = () => { if (got !== said) postMessage({id, got: got - said}); said = got; then = performance.now(); };
    try {
      awake(); const r = await fetch(url, {cache: c ? 'no-store' : 'default', signal: stop.signal, priority: 'low'}); if (r.status === 404) return postMessage({id, gone: true}); if (!r.ok) throw Error('answer ' + r.status);
      const b = new Uint8Array(size), rd = r.body.getReader(); for (;;) { const {done, value} = await rd.read(); awake(); if (done) break; if (got + value.length > size) throw Error('too long'); b.set(value, got); got += value.length; if (performance.now() - then > 150) say(); }
      if (got !== size) throw Error('incomplete'); say(); if (c) c.put(key, new Response(b, {headers: {'content-type': 'application/octet-stream'}})).catch(() => {}); return give(id, b, true);
    } catch (e) { got = 0; say(); if (me.left) break; if (n === TRIES || /allocat|memory|array length/i.test(e.message)) return postMessage({id, error: e.message}); } finally { clearTimeout(bell); }
    await wait(400 * 2 ** (n - 1));
  }
  postMessage({id, stopped: true});
}
onmessage = ({data: m}) => {
  if (m.join) { try { const b = new Uint8Array(m.size); let o = 0; for (const g of m.join) { b.set(g, o); o += g.length; } give(m.id, b, false); } catch (e) { postMessage({id: m.id, error: e.message}); } return; }
  if (m.stop) { const g = going.get(m.id); if (g) { g.left = true; g.stop?.abort(); } return; } bring(m).finally(() => going.delete(m.id));
};
