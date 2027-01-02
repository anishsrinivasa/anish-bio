// What the page draws over the picture: name tags, the list of who is here, the line that says something is wrong.
import { list as schools } from './schools.js'; import { picture, sized } from './size.js';

const $ = i => document.getElementById(i), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };      // names come from strangers: they only ever become text

export function createHud(net, turned = () => 0) {      // turned: the engine's menu or map has come or gone
  const box = $('tags'), pool = [], live = new Map(); let engine = null, W = 0, H = 0, X0 = 0, Y0 = 0, dpr = 1, cost = 0, drawnAs = ''; const pic = $('canvas'), asIs = () => `${pic.width} ${pic.height}`;
  const size = () => { const r = picture(); drawnAs = asIs(); W = r.w; H = r.h; X0 = r.x; Y0 = r.y; dpr = devicePixelRatio || 1; }; sized(size); size();

  // ---- name tags
  const MOST = 48;
  function make() { const root = el('div', 'tag'), name = el('b'), line = el('span', 'chips'), school = el('i', 'school'), npc = el('i', 'npc', 'NPC'); line.append(school, npc); root.append(name, line); box.append(root); return { root, name, school, npc, w: 0, text: '', chip: '', away: null, show: -1, lift: 0, on: 0, id: 0, tall: 0, holds: false }; }
  const pen = document.createElement('canvas').getContext('2d'), family = getComputedStyle(document.body).fontFamily, wide = (text, size, gap) => { pen.font = `500 ${size}px ${family}`; return pen.measureText(text).width + [...text].length * size * gap; };
  function write(t, p, away) {
    const chip = schools.short(p.school); if (t.text === p.name && t.chip === chip && t.away === away) return;
    t.text = p.name; t.chip = chip; t.away = away; t.name.textContent = p.name; t.school.textContent = chip; t.school.hidden = !chip; t.npc.hidden = !away; t.root.classList.toggle('away', away);
    t.root.classList.toggle('speaks', !!voices?.has(t.id)); const long = Math.min(300, wide(p.name, 21, .015)); t.root.style.setProperty('--name', `${Math.round(long)}px`); t.w = Math.max(long + 12, (chip ? wide(chip, 13, .05) + 14 : 0) + (away ? wide('NPC', 13, .05) + 17 : 0)); t.tall = chip || away ? 46 : 25;      // as in style.css: asking for the size of the thing itself would make the browser lay out the page again
  }
  // who speaks at this moment: ids, 0 is the player; null while voice is off
  let voices = null; function speaks(id, on) { if (id === null) { voices = null; for (const e of document.querySelectorAll('.speaks')) e.classList.remove('speaks'); return; } voices ||= new Set(); if (on === voices.has(id)) return; on ? voices.add(id) : voices.delete(id); live.get(id)?.root.classList.toggle('speaks', on); list.querySelector(id ? `li[data-id="${id}"]` : 'li.mine')?.classList.toggle('speaks', on); }
  let then = 0, rank = []; const near = new Map(); net.near = () => near;
  function tags() {
    if (drawnAs !== asIs()) size();      // the engine has just changed the picture
    box.classList.toggle('off', !!engine._ring_open?.());      // no names over the wheel of gestures
    const o = engine._on_tags() >>> 2, h = engine.HEAPF32, n = o ? Math.min(400, h[o] | 0) : 0, seen = []; near.clear();
    for (let i = 0, k = o + 1; i < n; i++, k += 7) { const id = h[k] | 0; near.set(id, h[k + 5]); if (h[k + 4] > .02 && h[k + 1] > -.2 && h[k + 1] < 1.2 && h[k + 2] > -.2 && h[k + 2] < 1.1) seen.push(k); }
    const own = k => !h[k] || h[k] === net.me?.id, clock = performance.now(), dt = Math.min(.1, (clock - then) / 1000); then = clock;
    // mine, then the nearest first; of two who stand equally far the one who came first last time stays first, or their names would change places at every step
    seen.sort((a, b) => own(b) - own(a) || h[a + 5] - h[b + 5]); const place = new Map(rank.map((id, i) => [id, i]));
    for (let i = 1; i < seen.length; i++) for (let j = i; j > 0 && !own(seen[j - 1]); j--) { const a = seen[j - 1], b = seen[j], pa = place.get(h[a]), pb = place.get(h[b]); if (pa === undefined || pb === undefined || pb > pa || h[b + 5] - h[a + 5] > .7) break; seen[j - 1] = b; seen[j] = a; }
    rank = seen.map(k => h[k]); const put = [], AIR = 3, REACH = 18; for (const t of live.values()) t.on = 0;
    for (const k of seen) {
      if (put.length >= MOST && !own(k)) break; const id = h[k] | 0, p = id === 0 || id === net.me?.id ? net.me : net.people.get(id); if (!p?.name) continue;
      let t = live.get(id); if (!t) { t = pool.pop() || make(); t.id = id; t.show = -1; t.holds = false; live.set(id, t); }
      write(t, p, h[k + 6] > .5); t.on = 1;
      const ppm = h[k + 3], s = Math.min(1, Math.max(.6, .5 + .056 * Math.sqrt(ppm))), x = X0 + h[k + 1] * W, w = t.w * s, tall = t.tall * s, foot = Y0 + h[k + 2] * H - 4 * s;
      // Names never lie over one another. The nearer one stays where it is; the one behind it steps up over it, already while the two come together, so that it glides and does not jump. `put` goes from the lowest to the highest.
      let y = foot; for (const q of put) { const side = (w + q.w) / 2 - Math.abs(x - q.x) + REACH, over = q.y - q.tall - AIR; if (side <= 0 || y <= over || y - tall >= q.y + AIR || y - q.y > tall / 2) continue; const e = Math.min(1, side / REACH); y -= (y - over) * e * e * (3 - 2 * e); }
      const up = foot - y; t.lift = t.show > .1 ? t.lift + Math.max(-240 * dt, Math.min(240 * dt, (up - t.lift) * (1 - Math.exp(-dt * 14)))) : up; if (Math.abs(up - t.lift) < .3) t.lift = up; y = foot - t.lift;
      // where there is no room for it (two names over the nearest are the most) it fades, by as much as it still lies over another
      let free = Math.min(1, Math.max(0, (2.5 - t.lift / 46 / s) / .3)); for (const q of put) { const ox = (w + q.w) / 2 - Math.abs(x - q.x), oy = Math.min(y, q.y) - Math.max(y - tall, q.y - q.tall); if (ox > 1 && oy > 1) free = Math.min(free, 1 - Math.min(1, (ox - 1) / 10, (oy - 1) / 8)); }
      if (own(k)) free = 1; const want = free * h[k + 4] * Math.min(1, Math.max(0, (ppm - 5) / 7)), was = Math.max(0, t.show), show = Math.abs(want - was) < .02 ? want : was + Math.max(-dt * 20, Math.min(dt * 5, want - was));
      t.holds = want > (t.holds ? .15 : .4); if (t.holds) { let i = put.length; while (i > 0 && put[i - 1].y < y) i--; put.splice(i, 0, { x, y, w, tall }); }      // who is hardly to be seen keeps no place
      const at = `translate3d(${Math.round(x * dpr) / dpr}px,${Math.round(y * dpr) / dpr}px,0) translate(-50%,-100%) scale(${s.toFixed(2)})`; if (at !== t.at) t.root.style.transform = t.at = at;
      if (show !== t.show) { t.show = show; const o = show.toFixed(2); if (o !== t.o) t.root.style.opacity = t.o = o; } const z = 1000 - rank.indexOf(h[k]); if (z !== t.z) t.root.style.zIndex = t.z = z;
    }
    for (const [id, t] of live) if (!t.on) { t.root.style.opacity = t.o = 0; t.show = 0; live.delete(id); pool.push(t); }
  }
  // The engine's own menu has its cross where the button of the list is, and its map lies over everything
  let sheet = false; const covered = () => { const on = engine._map_open?.() === 2 || engine.HEAPF32[(engine._on_state() >>> 2) + 10] > .5; if (on === sheet) return; document.body.classList.toggle('sheet', sheet = on); turned(); };
  // The button with the eye: of the interface only itself stays, and what one opens (body.clear in style.css). The engine keeps it, for its key J and its menu change it too
  const eye = $('clearopen'); let clear = false; const cleared = () => { const on = !!engine._clear_state?.(); if (on === clear) return; document.body.classList.toggle('clear', clear = on); eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? 'Show interface' : 'Hide interface'); };
  const frame = () => { if (engine) { const t = performance.now(); try { tags(); covered(); cleared(); cost += (performance.now() - t - cost) * .1; } catch (e) { console.error(e); engine = null; return; } requestAnimationFrame(frame); } };

  // ---- the list
  const list = $('people'), here = $('here'), away = $('away'); let open = false, stale = true, drawn = 0;
  const order = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;
  // With a chat the name is a button that begins a private message, and the dots open what else one can do about somebody
  let acts = null, spread = 0;
  function row(p, mine) { const li = el('li', mine ? 'mine' : ''); if (voices?.has(mine ? 0 : p.id)) li.classList.add('speaks'); const talks = acts && !mine && net.talks, name = el(talks ? 'button' : 'b', talks ? 'who' : '', p.name); li.append(name); if (talks) { name.type = 'button'; name.title = p.online ? 'Write a private message' : ''; name.onclick = () => acts.write(p.id); if (acts.muted(p.id)) li.append(el('i', 'where', 'muted')); } if (mine) li.append(el('em', '', 'you')); const at = mine || (p.online && p.find) ? net.where(mine ? net.here || {} : p) : ''; if (at) li.append(el('i', 'where', at)); li.append(el('span', '', schools.short(p.school)));
    if (talks) { const more = el('button', 'more', '\u22ef'); more.type = 'button'; more.setAttribute('aria-label', `More about ${p.name}`); more.setAttribute('aria-expanded', spread === p.id); more.onclick = () => { spread = spread === p.id ? 0 : p.id; draw(); list.querySelector(`[data-id="${p.id}"] .more`)?.focus(); }; li.dataset.id = p.id; li.append(more);
      if (spread === p.id) { const line = el('div', 'acts'); for (const [words, act] of [...p.online ? [['Message', () => acts.write(p.id)]] : [], [acts.muted(p.id) ? 'Unmute' : 'Mute', () => { acts.mute(p.id, !acts.muted(p.id)); draw(); }], ['Report', () => acts.report(p.id)]]) { const b = el('button', '', words); b.type = 'button'; b.onclick = act; line.append(b); } li.append(line); } }
    return li; }
  const others = () => { const on = [], off = []; for (const p of net.people.values()) (p.online ? on : off).push(p); return [on.sort(order), off.sort(order)]; };
  const count = n => n.toLocaleString('en-US');
  function draw() {
    stale = false; drawn = performance.now(); const [on, off] = others(), me = net.me, alone = net.state !== 'on';
    $('count').textContent = alone ? (me && on.length ? 'Connection lost. Who is here will show again soon' : 'Not connected to other people') : on.length ? `${count(on.length + 1)} people are here` : 'You are the only one here';
    here.replaceChildren(...(me ? [row(me, true)] : []), ...(alone ? [] : on.slice(0, 1000).map(p => row(p))));
    $('awayrow').hidden = !off.length || alone; $('awaycount').textContent = off.length === 1 ? '1 offline character (NPC)' : `${count(off.length)} offline characters (NPCs)`;
    if (away.parentElement.open) away.replaceChildren(...off.slice(0, 1000).map(p => row(p)));
  }
  function pill() { const [on] = others(); const lost = net.state !== 'on' && on.length; $('pillcount').textContent = lost ? '?' : net.state === 'on' ? count(on.length + 1) : '1'; $('pill').setAttribute('aria-label', lost ? 'People: connection lost. Open the list' : `People: ${$('pillcount').textContent} here. Open the list`); }
  $('awayrow').addEventListener('toggle', () => draw()); let pressed = false; list.addEventListener('pointerdown', () => pressed = true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => pressed = false)); const held = () => pressed || !!document.activeElement?.closest?.('#people li');      // nothing is drawn anew under a finger, or where the keys are
  setInterval(() => { if (open && !held() && !document.hidden) { const top = list.querySelector('.scroll').scrollTop; draw(); list.querySelector('.scroll').scrollTop = top; } }, 3000);      // they walk on while one looks
  $('findable').checked = net.findable; $('findable').onchange = () => net.setFindable($('findable').checked);
  let due = 0; const refresh = () => { stale = true; due ||= setTimeout(() => { due = 0; pill(); if (open && !held()) draw(); }, 120); };      // hundreds may come at once
  net.on('people', refresh); net.on('me', refresh); net.on('state', refresh);

  // ---- when something is wrong
  let noteKey = '';
  function note(words, action, act, no) {      // no: what one does who wants to hear no more of it; such a line leads to the list of people, which the key Tab opens too
    const key = words + action; if (key === noteKey) return; noteKey = key; $('note').hidden = !words; $('notetext').textContent = words || ''; const b = $('noteact'); b.hidden = !action; b.textContent = action || ''; b.onclick = act || null; $('notekey').hidden = $('noteno').hidden = !no; $('noteno').onclick = no || null; }

  return {
    actions(a) { acts = a; }, get sheet() { return sheet; }, redraw: refresh, speaks,
    start(eng) { engine = eng; eye.hidden = !eng._on_clear; size(); pill(); requestAnimationFrame(frame); },
    clear(on = !clear) { engine?._on_clear?.(on ? 1 : 0); }, note, size, get cost() { return cost; }, widths: () => [...live.values()].map(t => t.w),
    get open() { return open; },
    show(on, taken) { open = on; list.hidden = !on; list.classList.toggle('glance', on && !taken); if (on) { draw(); list.scrollTop = 0; } },
  };
}
