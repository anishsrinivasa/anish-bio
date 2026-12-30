// How long the lens was with which a photograph was taken, from what the camera wrote into the file (JPEG, Exif). It tells how far away the face was, and that tells how broad it is: from near by the middle of a face is large and its sides fall back. Read here on the device; nothing of it is kept or sent.
// -> the focal length in diagonals of the picture as it is, or 0 if the file does not say it
export async function focal(file, [w, h] = [0, 0]) {
  try {
    const v = new DataView(await file.slice(0, 131072).arrayBuffer()), n = v.byteLength; if (n < 20 || v.getUint16(0) !== 0xffd8) return 0;
    for (let o = 2; o + 10 < n;) {
      const mark = v.getUint16(o), size = v.getUint16(o + 2); if ((mark & 0xff00) !== 0xff00 || mark === 0xffda) return 0; if (mark !== 0xffe1 || v.getUint32(o + 4) !== 0x45786966) { o += 2 + size; continue; }
      const t = o + 10, end = Math.min(n, o + 2 + size), little = v.getUint16(t) === 0x4949, u16 = p => p + 2 <= end ? v.getUint16(p, little) : 0, u32 = p => p + 4 <= end ? v.getUint32(p, little) : 0, one = (at, tag) => { for (let i = 0, many = Math.min(u16(at), 200); i < many; i++) { const p = at + 2 + i * 12; if (u16(p) === tag) return u16(p + 2) === 3 ? u16(p + 8) : u32(p + 8); } return 0; };
      const more = one(t + u32(t + 4), 0x8769); if (!more) return 0; const mm = one(t + more, 0xa405) /* as on 35 mm film */, W = one(t + more, 0xa002), H = one(t + more, 0xa003); if (mm < 10 || mm > 400) return 0;
      let share = mm / 43.27; if (W && H && w && h) { const a = Math.max(W, H) / Math.min(W, H), b = Math.max(w, h) / Math.min(w, h); if (Math.abs(a / b - 1) > .02) { if (Math.max(w, h) > Math.max(W, H)) return 0; share *= Math.hypot(W, H) / Math.hypot(w, h); } } return share;      // of another shape than the camera made it: a piece was cut out, at its old size
    }
  } catch { /* no word about it */ } return 0;
}
