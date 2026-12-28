// A stretch of speech on its way (docs/ONLINE.md, "Voice"): the page writes and reads it with this file, and the server checks with it what it passes on. Nothing here knows of sound cards or the network.
// From a player: u8 7, u8 flags, u16 number, u8 how many packets, then for each u16 length and the packet of Opus. From the server the same with u32 who behind the number.
export const KIND = 7, FIRST = 1, LAST = 2, SPAN = 60, BYTES = 600;      // the flags of the first and last message of a stretch; ms of sound in one message at most, and its length

const MS = c => c < 12 ? [10, 20, 40, 60][c & 3] : c < 16 ? [10, 20][c & 1] : [2.5, 5, 10, 20][c & 3];
// How many ms a packet of Opus holds, if it is put together as RFC 6716, section 3, wants it, with one channel; else 0. What is in its frames only the decoder can tell, and that gets along with anything.
export function opusTime(b, at = 0, end = b.length) {
  const n = end - at, head = b[at], MOST = 1275; if (n < 1 || head & 4) return 0; const each = MS(head >> 3), long = p => p >= end ? null : b[p] < 252 ? [b[p], 1] : p + 1 >= end ? null : [b[p] + 4 * b[p + 1], 2];
  switch (head & 3) {
    case 0: return n - 1 <= MOST ? each : 0;
    case 1: return (n - 1) % 2 === 0 && (n - 1) / 2 <= MOST ? 2 * each : 0;
    case 2: { const l = long(at + 1); if (!l) return 0; const rest = n - 1 - l[1] - l[0]; return rest >= 0 && rest <= MOST ? 2 * each : 0; }
  }
  if (n < 2) return 0; const how = b[at + 1], count = how & 63; let p = at + 2, room; if (!count || count * each > 120) return 0;
  let pad = 0; if (how & 64) for (;;) { if (p >= end) return 0; const v = b[p++]; pad += v === 255 ? 254 : v; if (v !== 255) break; }
  if (how & 128) { let sum = 0; for (let k = 1; k < count; k++) { const l = long(p); if (!l || l[0] > MOST) return 0; p += l[1]; sum += l[0]; } room = end - p - pad - sum; if (room < 0 || room > MOST) return 0; }
  else { room = end - p - pad; if (room < 0 || room % count || room / count > MOST) return 0; } return count * each;
}

// -> {first, last, number, who, packets: [Uint8Array], ms}, or null when anything about it is not as it should be. `who`: it comes from the server
export function readVoice(data, who = false) {
  const b = data instanceof Uint8Array ? data : new Uint8Array(data), top = who ? 9 : 5; if (b.length < top || b.length > BYTES + top || b[0] !== KIND || b[1] > 3) return null;
  const count = b[top - 1], packets = []; let at = top, ms = 0; if (count > 3 || !count && !(b[1] & LAST)) return null;      // an end without a sound: whoever was cut off in the middle
  for (let k = 0; k < count; k++) { if (at + 2 > b.length) return null; const n = b[at] | b[at + 1] << 8; at += 2; if (!n || at + n > b.length) return null; const t = opusTime(b, at, at + n); if (!t) return null; ms += t; packets.push(b.subarray(at, at + n)); at += n; }
  if (at !== b.length || ms > SPAN) return null; return { first: !!(b[1] & FIRST), last: !!(b[1] & LAST), number: b[2] | b[3] << 8, who: who ? (b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24) >>> 0 : 0, packets, ms };
}
export function writeVoice({ first, last, number, packets }) {
  const b = new Uint8Array(5 + packets.reduce((n, p) => n + 2 + p.length, 0)); b[0] = KIND; b[1] = (first ? FIRST : 0) | (last ? LAST : 0); b[2] = number; b[3] = number >> 8; b[4] = packets.length;
  let at = 5; for (const p of packets) { b[at++] = p.length; b[at++] = p.length >> 8; b.set(p, at); at += p.length; } return b;
}
// What the server sends on: the same bytes, with who it is put in behind the number
export function signed(data, id) { const a = new Uint8Array(data), b = new Uint8Array(a.length + 4); b.set(a.subarray(0, 4)); new DataView(b.buffer).setUint32(4, id, true); b.set(a.subarray(4), 8); return b; }
