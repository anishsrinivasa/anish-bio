// Beside the page's own thread: unpacks what was downloaded and turns pictures into pixels, so that the page stays alive meanwhile (loader.js).
// What has been used is given back at once: a collector of garbage wakes up late, in a helper that has nothing more to do hardly ever, and a page on a telephone is ended for what lies about
function done(b) { try { (b.buffer || b).transfer(0); } catch {} }
async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function pixels(bytes) {
  const im = await createImageBitmap(new Blob([bytes]), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height); im.close(); c.width = c.height = 1; return d;
}
// "PXLS", width, height, then four bytes a pixel: what stb.cpp takes for a picture that is unpacked already
function pack(d) {
  const o = new Uint8Array(12 + d.data.length), v = new DataView(o.buffer);
  o.set([80, 88, 76, 83]); v.setInt32(4, d.width, true); v.setInt32(8, d.height, true); o.set(d.data, 12); done(d.data); return o;
}
onmessage = async e => {
  const {id, kind, bytes, more} = e.data; let out, error;
  try {
    if (kind === 1) out = await inflate(bytes);
    else if (kind === 2) out = pack(await pixels(bytes));
    else if (kind === 4) {      // colours in one picture, how opaque they are in a second: a canvas would spoil the colours of clear pixels
      const [a, b] = await Promise.all([pixels(bytes), pixels(more)]);
      for (let k = 3; k < a.data.length; k += 4) a.data[k] = b.data[k - 3];
      done(b.data);
      out = pack(a);
    } else out = bytes;
  } catch (x) { error = String(x && x.message || x); }
  if (out !== bytes) try { bytes.buffer.transfer?.(0); more?.buffer.transfer?.(0); } catch { /* an older browser gives it back later */ }
  postMessage({id, out, error}, out ? [out.buffer] : []); if (out !== bytes) done(bytes); if (more) done(more);
};
