// The way to the server (docs/ONLINE.md): accounts over HTTP, everybody else's whereabouts over one WebSocket, their faces when they come near.
import { SERVER, SPACE, key, withKey } from './config.js';
import { loaded, seen as lookOf } from './looks.js';

const TURN = 65536 / (2 * Math.PI), DEG90 = Math.PI / 2;

// An error whose words are meant for the player. `status` 0: the server did not answer at all.
export class Refusal extends Error { constructor(words, status) { super(words); this.status = status; } }

export const store = {      // private windows and strict settings throw on every access
  get(k) { try { return localStorage.getItem(SPACE + k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(SPACE + k) : localStorage.setItem(SPACE + k, v); } catch { /* it is only not remembered */ } },
  json(k) { try { return JSON.parse(this.get(k)); } catch { return null; } },
};

export function base64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(s); }

export function createNet() {
  const heard = {}, people = new Map();      // people: id -> person as the server last described them, with the last known place
  const net = { people, me: store.get('token') && store.json('me'), token: store.get('token'), keep: 90 /* faces that the engine holds at a time, a megabyte each */, state: 'off', on(k, f) { (heard[k] ||= []).push(f); return net; } };
  const tell = (k, ...a) => { for (const f of heard[k] || []) f(...a); };
  const setState = s => { if (net.state !== s) { net.state = s; if (s !== 'on' && net.use) { net.use = false; server(); } tell('state', s); } };

  // ---- HTTP
  async function api(method, path, body, wait = 12000, again = 4) {
    const head = {}; if (net.token) head.Authorization = 'Bearer ' + net.token; if (body) head['Content-Type'] = 'application/json';
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait); let r, j = null;
    try { r = await fetch(SERVER + 'api/' + path, { method, headers: withKey(head), body: body && JSON.stringify(body), signal: stop.signal, cache: 'no-store', priority: 'high' }); try { j = await r.json(); } catch { /* no words came with it */ } }
    catch { throw new Refusal('The server cannot be reached. Please check your connection and try again.', 0); } finally { clearTimeout(t); }
    // a refusal without words is not from our server: a host without it behind the page, or Cloudflare when the free allowance of the day is used up. Then one goes on alone, as when nothing answers
    // many heads are coming in at this moment: a few seconds, not all of them the same, and it goes through
    if ((r.status === 429 || r.status === 503) && j?.error && body?.face && again && +r.headers.get('Retry-After') === 5) { await new Promise(go => setTimeout(go, 3000 + Math.random() * 5000)); return api(method, path, body, wait, again - 1); }
    if (!r.ok) throw Object.assign(new Refusal(j?.error || 'The server cannot be reached. Please check your connection and try again.', r.status >= 500 || !j?.error ? 0 : r.status), j?.error ? { told: j.error /* these are the server's own words: it is there, but not for this at the moment */, after: +r.headers.get('Retry-After') || 0 } : {});
    if (!j && r.status !== 204) throw new Refusal('The server cannot be reached. Please check your connection and try again.', 0);
    return j;
  }
  const mine = p => { net.me = p; store.set('me', JSON.stringify({ id: p.id, name: p.name, school: p.school, look: p.look })); tell('me', p); return p; };
  const keep = ({ token, person }) => { net.token = token; store.set('token', token); return mine(person); };
  net.world = () => api('GET', 'world', null, 6000);
  net.join = who => api('POST', 'join', { once: who.once ||= [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('') /* asked again after an answer that got lost, the same character comes back and not a second one */, name: who.name, school: who.school, look: who.look, ...(store.get('mark') ? { mark: store.get('mark') } : {}), ...(who.face ? { face: base64(who.face), ...(who.lite ? { lite: base64(who.lite) } : {}) } : {}) }, who.face ? 90000 : 10000).then(keep);
  net.whoAmI = () => api('GET', 'me', null, 8000).then(j => mine(j.person));
  net.change = ({ lite, ...what }) => api('PUT', 'me', what.face ? { ...what, face: base64(what.face), ...(lite ? { lite: base64(lite) } : {}) } : what, what.face ? 90000 : 20000).then(j => mine(j.person));
  net.pair = () => api('POST', 'pair').then(j => j.code);
  net.claim = code => api('POST', 'pair/claim', { code }).then(keep);
  net.forget = () => { net.leave(); net.token = null; net.me = null; people.clear(); store.set('token', null); store.set('me', null); store.set('picture', null); };
  net.erase = () => api('DELETE', 'me').catch(e => { if (e.status !== 401) throw e; /* it is gone already */ }).then(() => net.forget());
  net.face = async (p, lite) => { let r; try { r = await fetch(`${SERVER}api/${lite ? 'lite' : 'face'}/${p.id}/${p.look[lite ? 'lite' : 'face']}`, { headers: withKey() }); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch { throw new Refusal('The server cannot be reached. Please check your connection and try again.', 0); } throw new Refusal('That face is not there.', r.status); };

  // ---- the clock of the server: the answer that travelled the shortest is the most exact. An answer is wrong by half of its way at most: one that contradicts what we believed by more shows that our own clock has jumped
  let offset = 0, best = 1e9; const local = () => (performance.timeOrigin + performance.now()) / 1000, ahead = () => Date.now() / 1000 - local(); let was = ahead();
  net.now = () => local() + offset;
  const clock = (now, trip) => { const o = now + trip / 2 - local(); best *= 1.1; if (trip <= best || Math.abs(o - offset) > (trip + best) / 2 + .5) { best = trip; offset = o; engine?._on_clock(net.now()); } };
  // performance.now() stands still in many browsers while the computer sleeps; the clock on the wall does not. After a sleep the line may be dead too, without anybody having said so
  const awake = () => { const d = ahead() - was; was += d; if (Math.abs(d) < 2) return; offset += d; best = 1e9; engine?._on_clock(net.now()); poke(); };

  // ---- the engine
  let engine = null, decode = null; const given = new Map() /* whose face the engine has, light or whole: id -> face */, broken = new Set(), dim = new Set() /* light copies that could not be had */; let fetching = 0, rest = -Infinity, whole = 0, asks = [], askedAt = 0; const taking = new Map() /* on their way: id -> whether it is the light one */;
  const bare = id => { given.delete(id); engine?._on_face(id, 0, 0); engine?._on_head?.(id, 0, 0); };
  const words = (f, id, look) => engine.ccall(f, null, ['number', 'string'], [id, JSON.stringify(look)]);
  // who leaves or comes back may have other clothes on from then on (looks.js): not before somebody's eyes, only once they are 40 m away or out of the picture
  const worn = new Map(), waits = new Set(), close = id => net.near?.()?.get(id) < 40, dress = p => { const l = lookOf(p), j = JSON.stringify(l), was = worn.get(p.id); if (was && was !== j && close(p.id) && was === JSON.stringify(lookOf({ ...p, online: !p.online }))) return void waits.add(p.id); waits.delete(p.id); worn.set(p.id, j); words('on_person', p.id, l); };
  setInterval(() => { for (const id of waits) { const p = people.get(id); if (!p) waits.delete(id); else if (engine && !close(id)) dress(p); } }, 1000);
  const put = p => {      // one other person into the world, with all that is known
    if (!engine || p.id === net.me?.id) return; dress(p);
    if (p.online) engine._on_move(p.id, net.now(), 0, 0, 0, p.h || 0, p.h || 0, p.x, p.y, p.z); else engine._on_away(p.id, p.since || net.now(), p.x, p.y, p.z, p.h || 0);
  };
  loaded.then(() => { if (engine) for (const p of people.values()) if (!p.online && p.id !== net.me?.id && lookOf(p) !== p.look) dress(p); }).catch(() => {});      // the table of outfits came after the people
  net.giveFace = (id, f) => {      // f: {rgba, shape} of avatar.js, or {head}: the bytes of a whole head of their own (docs/OWNHEADS.md)
    if (!engine) return; if (f.head) { const h = engine._malloc(f.head.length) >>> 0; if (h) { engine.HEAPU8.set(f.head, h); engine._on_head(id, h, f.head.length); engine._free(h); } return; } engine._on_head?.(id, 0, 0); const a = engine._malloc(f.rgba.length) >>> 0, b = engine._malloc(f.shape.length) >>> 0;
    if (a && b) { engine.HEAPU8.set(f.rgba, a); engine.HEAPU8.set(new Uint8Array(f.shape.buffer, f.shape.byteOffset, f.shape.length), b); engine._on_face(id, a, b); }
    engine._free(a); engine._free(b);
  };
  const far = p => { const s = net.here; return s ? Math.hypot(p.x - s.x, p.y - s.y) : 0; };
  net.near = null;      // set by the page: ids that have a name tag at the moment, with their distances (Map), so that wanderers count where they are now and not where they were left
  // Who has a light copy of their head (look.lite) is shown by it until they are some six metres away: the engine says for whom it wants the whole one, and gives that back by itself when they are farther off again. The browser keeps the files, so going to and fro costs no line
  const light = p => p.look?.lite && engine._heads_near && !dim.has(p.look.lite), nearOnes = () => { if (!engine._heads_near) return []; const at = engine._heads_near() >>> 0; if (!at) return []; const h = new Int32Array(engine.HEAPU8.buffer, at); return [...h.subarray(1, 1 + h[0])]; };
  async function take(p, lite) { const f = p.look.face; try { const got = await decode(await net.face(p, lite)); if (people.get(p.id)?.look.face === f) { net.giveFace(p.id, got); given.set(p.id, f); } } catch (e) { const gone = e.status === undefined || e.status === 404; if (!gone) rest = performance.now() + 5000; else if (lite) dim.add(p.look.lite); else broken.add(f); } }
  const lastWhole = new Map() /* id -> when; an engine that cannot read a file would ask for it again and again */, nearer = () => {      // the whole head of the nearest who has it not, beside the light ones of others: somebody stands in front of them
    const t = performance.now(); if (whole || t < rest) return; if (t - askedAt > 450) askedAt = t, asks = nearOnes(); const p = asks.map(id => people.get(id)).find(p => p && light(p) && !(t - lastWhole.get(p.id) < 5000) && given.get(p.id) === p.look.face && !broken.has(p.look.face)); if (!p) return; whole = 1; lastWhole.set(p.id, t); take(p, false).finally(() => { whole = 0; askedAt = 0; });
  };
  function faces() {      // the nearest first and one after the other: each is a picture to be unpacked. Of the light ones three are on their way at a time
    if (!engine || !decode || performance.now() < rest) return; nearer(); if (fetching > 2 || taking.size && ![...taking.values()].every(Boolean)) return; const seen = net.near?.() || new Map(); if (given.size >= net.keep) for (const id of [...given.keys()]) { if (!seen.has(id)) bare(id); if (given.size < net.keep * .8) break; }
    let who = null, d0 = given.size < net.keep * .6 ? 140 : given.size < net.keep ? 60 : 0;
    for (const p of people.values()) { const f = p.look?.face; if (!f || given.get(p.id) === f || broken.has(f) || taking.has(p.id)) continue; const d = seen.get(p.id) ?? (p.online ? far(p) : Infinity); if (d < d0) d0 = d, who = p; }
    if (!who) return; const lite = !!light(who); if (!lite && fetching) return; fetching++; taking.set(who.id, lite); take(who, lite).finally(() => { fetching--; taking.delete(who.id); });
  }
  // ---- hands and things (docs/ONLINE.md): the engine writes and reads these messages itself, here they only pass through. A server of before does not know them: `use` in its "hi" says that it does
  net.use = net.out = false; let outAt = 0, early = []; const older = ([b, at]) => { const more = Math.round((performance.now() - at) / 100), size = b[0] === 3 ? 8 : 12, o = b[0] === 3 ? 5 : 1; for (let k = 4; k + size <= b.length; k += size) b[k + o] = Math.min(255, b[k + o] + more); return b; };      // what came while the engine was still loading has grown older meanwhile
  const server = () => engine?._on_server?.(net.use && net.state === 'on' ? 1 : 0, net.me?.id || 0);
  const used = b => { if (!engine) { early.push([b, performance.now()]); if (early.length > 400) early.shift(); return; } if (!engine._on_use) return; const at = engine._malloc(b.length) >>> 0; if (!at) return; engine.HEAPU8.set(b, at); engine._on_use(at, b.length); engine._free(at); };
  net.findable = store.get('find') !== 'no'; net.setFindable = on => { net.findable = on; store.set('find', on ? null : 'no'); if (net.use && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'find', on })); tell('people'); };
  // ---- chat (chat.js). talks: this server passes lines on; chat: and the player wants them. A line goes out only while the line stands: false when it did not
  net.hears = false; net.voice = text => { if (net.hears && ws?.readyState === 1) ws.send(text); }; net.speak = bytes => { if (net.hears && net.state === 'on' && ws?.readyState === 1 && ws.bufferedAmount < 6000 /* two seconds: on a stuck line what is written comes before what was said */) ws.send(bytes); }; net.heard = null;      // voice (mic.js, voice.js). hears: this server passes voices on; heard: what takes them, once somebody has turned them on
  net.talks = false; net.chat = store.get('chat') !== 'no'; net.setChat = on => { net.chat = on; store.set('chat', on ? null : 'no'); if (net.talks && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'chat', on })); tell('people'); };
  net.say = (text, to, n, again) => { if (ws?.readyState !== 1 || net.state !== 'on') return false; ws.send(JSON.stringify({ ...to ? { t: 'dm', to } : { t: 'say' }, text, n, ...again ? { again } : {} })); return true; };      // that it has left is not yet that it has arrived: chat.js waits for the answer
  net.poke = () => poke();
  net.report = what => api('POST', 'report', what);
  net.where = p => { if (!engine?._web_where || ![p.x, p.y, p.z].every(Number.isFinite)) return ''; return engine.UTF8ToString(engine._web_where(p.x, p.y, p.z)); };      // "Butler 301", "Low steps"
  net.attach = (eng, decodeFace) => {      // from here on the world shows who is here; may be called before or after the connection stands
    engine = eng; decode = decodeFace; engine._on_clock(net.now()); for (const p of people.values()) put(p); engine.say = b => { if (!net.use || ws?.readyState !== 1) return; if (b[0] === 3 && !net.out) b[1] = (b[1] & 15) > 7 ? 0 : b[1] & 15;      /* one of before throws out who says what it does not know */ if (b[0] === 5) { const t = performance.now(); if (!net.out || (b[1] && t - outAt < Math.max(90, (others + 1) * 5 / 3))) return; outAt = t; } if (b[0] === 4) move(true); ws.send(b); };      /* the server goes by where it knows me to be, and alone here one tells it only now and then */ if (net.state === 'on') move(true); server(); for (const q of early) used(older(q)); early = [];
    setInterval(() => { awake(); engine._on_clock(net.now()); }, 5000); setInterval(faces, 150); setInterval(move, 100);
  };

  // ---- the WebSocket
  let fulls = 0, full = ''; Object.defineProperty(net, 'full', { get: () => full });      // the server's words while there is no room
  net.lost = false;      // since one asked to come in the line has been there, or a try has failed: only then is it true that the others cannot be reached
  let ws = null, want = false, tries = 0, again = 0, heardAt = 0, asked = 0, others = 0, byHand = true; const seat = Math.random().toString(36).slice(2, 12);      // seat: this window; byHand: the player has just asked to come in, it is not the page that connects again
  net.on('people', () => { others = 0; for (const p of people.values()) if (p.online) others++; });
  const gone = id => { people.delete(id); given.delete(id); worn.delete(id); lastWhole.delete(id); engine?._on_gone(id); };
  const learn = p => { if (p.id === net.me?.id) return mine({ ...net.me, ...p }); const old = people.get(p.id); if (old && old.look?.face !== p.look?.face) bare(p.id); people.set(p.id, p); put(p); };
  const on = {
    hi(m) {
      clock(m.now, local() - asked); byHand = false; net.lost = true; mine(m.you); tries = fulls = 0; full = ''; const now = new Set(m.people.map(p => p.id)); for (const id of [...people.keys()]) if (!now.has(id)) gone(id);
      for (const p of m.people) if (p.id !== m.you.id) learn(p); people.delete(m.you.id); sent = null; net.use = m.use === 1; net.out = net.use && m.out === 1; net.talks = m.chat === 1; net.hears = m.voice === 1; early = []; setState('on'); if (engine) move(true); server(); tell('people'); ping(); setTimeout(ping, 1500);
    },
    in(m) { learn(m.p); if (sent && sent[0] & 20) sent = null; /* whoever comes in is told where I am and not that I sit or crouch: said once more */ tell('people'); }, out(m) { learn(m.p); tell('people'); },
    look(m) { const p = m.p; if (p.id === net.me?.id) return void mine({ ...net.me, ...p }); const old = people.get(p.id); if (old?.look?.face !== p.look?.face) bare(p.id); people.set(p.id, { ...old, ...p }); if (engine) dress({ ...old, ...p }); tell('people'); },
    find(m) { const p = people.get(m.id); if (!p) return; if (m.on) p.find = true; else delete p.find; tell('people'); },
    gone(m) { gone(m.id); tell('people'); },
    past(m) { tell('chat', m); }, line(m) { tell('chat', m); }, dm(m) { tell('chat', m); }, told(m) { tell('chat', m); }, unsay(m) { tell('chat', m); }, voice(m) { tell('voice', m); }, voices(m) { tell('voice', m); }, voiced(m) { tell('voice', m); },
    mark(m) { if (/^[0-9a-f]{32}$/.test(m.mark)) store.set('mark', m.mark); },      // somebody was silenced: the next character from this browser is too, until the time is over (server/src/chat.js)
    pong(m) { clock(m.now, Math.max(.001, local() - m.c)); },
    bye(m) { if (m.why === 'elsewhere' || m.why === 'deleted') { want = false; setState(m.why === 'deleted' ? 'refused' : m.why); } },      // for any other reason the page connects again by itself
    no(m) { if (m.why === 'full') { full = m.error || 'The campus is full right now.'; fulls++; } else { want = false; setState('refused'); } },
  };
  function moved(d) {      // where the others are now
    const n = d.getUint16(2, true), t = d.getFloat64(4, true);
    for (let i = 0, o = 12; i < n && o + 24 <= d.byteLength; i++, o += 24) {
      const id = d.getUint32(o, true), p = people.get(id); if (!p) continue; p.x = d.getFloat32(o + 12, true); p.y = d.getFloat32(o + 16, true); p.z = d.getFloat32(o + 20, true); p.h = d.getUint16(o + 6, true) / TURN;
      engine?._on_move(id, t - d.getUint8(o + 11) / 1000, d.getUint8(o + 4), d.getInt8(o + 5) / 127 * DEG90, d.getUint8(o + 10) / 20, p.h, d.getUint16(o + 8, true) / TURN, p.x, p.y, p.z);
    }
  }
  // Waits so many ms, and so many pictures too: where a picture takes a second, an answer that is there already gets its turn only between two of them. A page that is not looked at shows none; after another minute it is over in any case. -> call it when the answer has come
  function patience(ms, pictures, over) {
    const end = performance.now() + ms; let n = 0, on = true; const count = () => { if (on) n++, requestAnimationFrame(count); }, stop = () => { on = false; clearInterval(k); }; requestAnimationFrame(count);
    const k = setInterval(() => { const now = performance.now(); if (now < end || n < pictures && !document.hidden && now < end + 60000) return; stop(); over(); }, 500); return stop;
  }
  function open() {
    clearTimeout(again); if (!want || !net.token || ws) return; setState('trying'); let s; try { s = ws = new WebSocket(SERVER.replace(/^http/, 'ws') + 'api/ws'); } catch { net.lost = true; return later(); } s.binaryType = 'arraybuffer';
    const answered = patience(11000, 30, () => s.close());
    s.onopen = () => { asked = local(); s.send(JSON.stringify({ t: 'hello', token: net.token, seat, again: !byHand, use: 1, out: 1, find: net.findable, chat: net.chat ? 1 : 0, ...(key ? { key } : {}) })); };
    s.onmessage = e => { if (s !== ws) return; heardAt = performance.now(); if (typeof e.data === 'string') { answered(); let m; try { m = JSON.parse(e.data); } catch { return; } on[m.t]?.(m); } else { const d = new DataView(e.data); const kind = d.byteLength ? d.getUint8(0) : 0; if (d.byteLength >= 12 && kind === 2) moved(d); else if ((kind >= 3 && kind <= 5) && (kind < 5 || engine)) used(new Uint8Array(e.data)); else if (kind === 7) net.heard?.(new Uint8Array(e.data)); } };
    s.onclose = () => { answered(); if (s !== ws) return; ws = null; if (want) { const first = !net.lost; net.lost = true; if (first) tell('state', net.state); setState('trying'); later(); } };
  }
  // Not everybody at the same moment after the server was away. Where there is no place the page asks after 20 s, 40 s and so on, at most every two minutes: hundreds may be waiting, and each of them asks
  let next = 0; const later = () => { clearTimeout(again); const ms = (full ? Math.min(120000, 20000 * fulls) : Math.min(30000, 700 * 2 ** tries++)) * (.7 + Math.random() * .6); next = performance.now() + ms; again = setTimeout(open, ms); };
  const soon = () => { if (want && !ws && !(full && performance.now() < next)) { tries = 0; open(); } };
  net.enter = () => { want = byHand = true; net.lost = false; tries = fulls = 0; full = ''; soon(); };
  net.leave = () => { want = false; clearTimeout(again); if (engine) move(true); const s = ws; ws = null; s?.close(1000); setState('off'); };
  addEventListener('online', soon); addEventListener('pagehide', () => { if (engine) move(true); ws?.close(1000); }); addEventListener('pageshow', e => { if (e.persisted) soon(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); soon(); poke(); } });
  const ping = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'ping', c: local() })); };
  const lose = () => { const s = ws; ws = null; s.close(); setState('trying'); later(); };
  const poke = () => { const s = ws, t = performance.now(); if (s?.readyState !== 1) return; ping(); setTimeout(() => { if (s === ws && heardAt < t) lose(); }, 6000); };      // is anybody there?
  setInterval(() => { if (ws?.readyState === 1 && performance.now() - heardAt > 65000) lose(); else ping(); }, 20000);

  // ---- my own movement: only what is new, at most ten a second, and less in a crowd: all together no more than the server can take (docs/ONLINE.md)
  let sent = null, sentAt = 0; const out = new DataView(new ArrayBuffer(20)), wrap = a => ((Math.round(a * TURN) % 65536) + 65536) % 65536;
  function move(last) {      // last: I am leaving, and my character walks on from here
    const p = engine._on_state() >>> 2; if (!p) return; const h = engine.HEAPF32, x = h[p + 5], y = h[p + 6], z = h[p + 7]; net.here = { x, y, z, heading: h[p + 3], view: h[p + 4], camera: h[p + 8], seat: h[p + 9] };
    if (ws?.readyState !== 1 || net.state !== 'on') return;
    const now = [h[p] & 31, Math.max(-127, Math.min(127, Math.round(h[p + 1] / DEG90 * 127))), Math.max(0, Math.min(255, Math.round(h[p + 2] * 20))), wrap(h[p + 3]), wrap(h[p + 4]), x, y, z];
    if (!now.every(Number.isFinite) || sent && now.every((v, i) => i < 5 ? Math.abs(v - sent[i]) <= (i === 1 ? 1 : i > 2 ? 90 : 0) : Math.abs(v - sent[i]) < .01)) return;
    if (!last && sent && performance.now() - sentAt < (others ? Math.max(95, (others + 1) * 5 / 3) : 5000)) return;      // nobody is looking: the server only needs to know where I was
    out.setUint8(0, 1); out.setUint8(1, now[0]); out.setInt8(2, now[1]); out.setUint8(3, now[2]); out.setUint16(4, now[3], true); out.setUint16(6, now[4], true); out.setFloat32(8, x, true); out.setFloat32(12, y, true); out.setFloat32(16, z, true);
    ws.send(out.buffer); sent = now; sentAt = performance.now();
  }
  return net;
}
