// Beside the page's own thread: unpacks what was downloaded and turns pictures into pixels, so that the page stays alive meanwhile (loader.js).
// What has been used is given back at once: a collector of garbage wakes up late, in a helper that has nothing more to do hardly ever, and a page on a telephone is ended for what lies about
function done(b) { try { (b.buffer || b).transfer(0); } catch {} }
async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function decode(bytes) {
  const im = await createImageBitmap(new Blob([bytes]), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height); im.close(); c.width = c.height = 1; return d;
}
// Android's Chrome now and then cannot decode a good picture while memory is short; one such picture was the end of the whole start
async function pixels(bytes) { for (let k = 0; ; k++) try { return await decode(bytes); } catch (e) { if (k > 3) throw e; await new Promise(r => setTimeout(r, 200 << k)); } }
// "PXLS", width, height, then four bytes a pixel: what stb.cpp takes for a picture that is unpacked already
function pack(d) {
  const o = new Uint8Array(12 + d.data.length), v = new DataView(o.buffer);
  o.set([80, 88, 76, 83]); v.setInt32(4, d.width, true); v.setInt32(8, d.height, true); o.set(d.data, 12); done(d.data); return o;
}
async function planes(bytes) {      // each piece: how long it is packed, how long it will be, how many bytes a number has
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), piece = []; let all = 0; for (let at = 0; at < bytes.length;) { const long = v.getUint32(at, true); piece.push([at + 12, long, v.getUint32(at + 4, true), v.getUint32(at + 8, true)]); all += piece.at(-1)[2]; at += 12 + long; }
  const o = new Uint8Array(all); let to = 0; for (const [at, long, size, step] of piece) { const t = await inflate(bytes.subarray(at, at + long)), n = size / step; for (let s = 0; s < step; s++) for (let k = 0, a = 0, i = to + s, j = s * n; k < n; k++, i += step) o[i] = a = a + t[j++] & 255; done(t); to += size; }
  return o;
}
// Pictures become the layers that the card reads, and the sheets of fine grain are made, here and not in the page's thread: src/press_module.cpp, the same text as in the engine. `how`: [colours 0, slopes 1, leaves 2; relief comes back as roughness; size; DXT or ETC2 and not plain; ETC2]
let P = null; const room = (k, d) => { const at = P.press_room(k, d.length) >>> 0; new Uint8Array(P.memory.buffer).set(d, at); }, layer = k => { const at = P.press_out(k) >>> 0; return new Uint8Array(P.memory.buffer).slice(at, at + P.press_bytes(k)); };
function press(d, high, [kind, gloss, size, bc, etc]) {
  if (d.width !== d.height) return pack(d); const w = d.width, h = high && high.width === w && high.height === w ? 1 : 0; room(0, d.data); done(d.data); if (h) room(1, high.data); if (high) done(high.data);
  P.press_layer(w, h, size, bc, etc, kind, gloss); const o = layer(0); P.press_done(); return o;
}
// What came in few bytes (src/tight.h; in one part, or in several, each packed for itself) becomes the file that the engine reads. The module may still be on its way
let have, give = null; const module = new Promise(yes => { have = yes; });
async function loose(parts) {
  await module; let out = null, at = 0, how = 1; give = (d, n) => { out ||= new Uint8Array(P.loose_size()); out.set(new Uint8Array(P.memory.buffer, d, n), at); at += n; }; P.loose_begin(); const room = P.loose_room() >>> 0;
  try { for (const b of parts) for (let k = 0; k < b.length; k += 65536) { const c = b.subarray(k, k + 65536); new Uint8Array(P.memory.buffer).set(c, room); if (!(how = P.loose_feed(c.length))) throw Error('damaged'); } } finally { give = null; P.loose_begin(); }
  if (how !== 2) throw Error('not whole'); return out || new Uint8Array(0);
}
// What takes seconds and comes out the same at every visit, the sheets of fine grain, lies in the browser's store under a name of what it is made from (memo: [store, name]). It is looked for there first; if it is not whole there it is made as ever. It is laid there only when the page needs the helper no more
const keep = []; const ready = async ([store, name]) => { try { const c = await caches.open(store), [a, b] = await Promise.all(['c', 'n'].map(k => c.match(name + k))); return a && b && await Promise.all([a, b].map(async r => new Uint8Array(await r.arrayBuffer()))); } catch { return null; } };
// packWrite in src/render.cpp, unpacked: how much, in steps of how many bytes; t from `at` on: the first bytes of all steps, each less the one before, then all second bytes. The highest bit of the second number tells the engine that it lies here as it is
function rows(n, by, t, at = 0) {
  const m = n / by; if (t.length !== n + at || m % 1) throw Error('damaged'); const o = new Uint8Array(8 + n), v = new DataView(o.buffer); v.setUint32(0, n, true); v.setUint32(4, (by | 0x80000000) >>> 0, true);
  for (let k = 0, q = at; k < by; k++) for (let a = 0, i = 0, to = 8 + k; i < m; i++, to += by) o[to] = a = a + t[q++] & 255; return o;
}
onmessage = async e => {
  if (e.data.end) { try { for (const [store, name, c, n] of keep) { const s = await caches.open(store); await s.put(name + 'c', new Response(c)); await s.put(name + 'n', new Response(n)); } } catch { /* no room: made anew next time */ } return postMessage({ended: true}); }
  if (e.data.press) { if (P) return; const none = () => 0, env = {env: {loose_give: (d, n) => give(d >>> 0, n)}}; for (const {module, name} of WebAssembly.Module.imports(e.data.press)) (env[module] ||= {})[name] ||= none; P = new WebAssembly.Instance(e.data.press, env).exports; P._initialize?.(); have(); return; }
  const {id, kind, bytes, more, high, how, memo} = e.data; let out, slopes, error;
  try {
    if (kind === 1) out = await inflate(bytes);
    else if (kind === 3) out = await planes(bytes);      // numbers that lie in the file byte by byte, each as the difference to the one before (packWrite in render.cpp), several pieces one after the other
    else if (kind === 10) out = await loose([bytes]);
    else if (kind === 11) { out = await loose(bytes); for (const b of bytes) done(b); }
    else if (kind === 5) {      // in several parts, each packed for itself
      const all = []; for (const b of bytes) { all.push(await inflate(b)); done(b); } out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of all) { out.set(a, at); at += a.length; done(a); }
    }
    else if (kind === 6) { const v = new DataView(bytes.buffer, bytes.byteOffset), t = await inflate(bytes.subarray(8)); out = rows(v.getUint32(0, true), v.getUint32(4, true), t); done(t); }
    else if (kind === 12) { const t = await loose([bytes]), v = new DataView(t.buffer); out = rows(v.getUint32(0, true), v.getUint32(4, true), t, 8); done(t); }      // the same, packed the tight way: the light of the campus
    else if (kind === 7) {      // the birds: packed once more inside; the first letter is small when it lies here as it is
      const z = await inflate(bytes), t = await inflate(z.subarray(8)); if (t.length !== new DataView(z.buffer).getUint32(4, true)) throw Error('damaged'); out = new Uint8Array(8 + t.length); out.set(z.subarray(0, 8)); out[0] |= 32; out.set(t, 8); done(z); done(t);
    }
    else if (kind === 9) {
      const had = memo && await ready(memo); if (had && had[0].length && had[1].length) [out, slopes] = had;
      else { P.press_grain(bytes[0], how[2], how[3], how[4]); out = layer(0); slopes = layer(1); P.press_done(); if (memo) keep.push([...memo, out.slice(), slopes.slice()]); } }
    else if (kind === 2) { const [d, h] = await Promise.all([pixels(bytes), high && pixels(high)]); out = how ? press(d, h, how) : pack(d); }
    else if (kind === 4) {      // colours in one picture, how opaque they are in a second: a canvas would spoil the colours of clear pixels
      const [a, b] = await Promise.all([pixels(bytes), pixels(more)]);
      for (let k = 3; k < a.data.length; k += 4) a.data[k] = b.data[k - 3];
      done(b.data);
      out = how ? press(a, null, how) : pack(a);
    } else out = bytes;
  } catch (x) { error = String(x && x.message || x); }
  if (kind === 5 || kind === 11) return postMessage({id, out, error}, out ? [out.buffer] : []);
  if (out !== bytes) try { bytes.buffer.transfer?.(0); more?.buffer.transfer?.(0); high?.buffer.transfer?.(0); } catch { /* an older browser gives it back later */ }
  postMessage({id, out, slopes, error}, [out, slopes].filter(Boolean).map(o => o.buffer)); if (out !== bytes) done(bytes); if (more) done(more); if (high) done(high);
};
