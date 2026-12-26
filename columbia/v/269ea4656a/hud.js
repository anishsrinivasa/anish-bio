// What the page draws over the picture: name tags, the list of who is here, the line that says something is wrong.
import { list as schools } from './schools.js';

const $ = i => document.getElementById(i), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };      // names come from strangers: they only ever become text

export function createHud(net) {
  const box = $('tags'), pool = [], live = new Map(); let engine = null, W = 0, H = 0, dpr = 1, cost = 0;
  const size = () => { const r = $('canvas').getBoundingClientRect(); W = r.width; H = r.height; dpr = devicePixelRatio || 1; }; addEventListener('resize', size); size();

  // ---- name tags
  const MOST = 48;
  function make() { const root = el('div', 'tag'), name = el('b'), line = el('span', 'chips'), school = el('i', 'school'), npc = el('i', 'npc', 'NPC'); line.append(school, npc); root.append(name, line); box.append(root); return { root, name, school, npc, w: 0, text: '', chip: '', away: null, show: -1, lift: 0, on: 0, id: 0 }; }
  const pen = document.createElement('canvas').getContext('2d'), family = getComputedStyle(document.body).fontFamily, wide = (text, size, gap) => { pen.font = `500 ${size}px ${family}`; return pen.measureText(text).width + [...text].length * size * gap; };
  function write(t, p, away) {
    const chip = schools.short(p.school); if (t.text === p.name && t.chip === chip && t.away === away) return;
    t.text = p.name; t.chip = chip; t.away = away; t.name.textContent = p.name; t.school.textContent = chip; t.school.hidden = !chip; t.npc.hidden = !away; t.root.classList.toggle('away', away);
    t.w = Math.max(Math.min(300, wide(p.name, 21, .015)) + 12, (chip ? wide(chip, 13, .05) + 14 : 0) + (away ? wide('NPC', 13, .05) + 17 : 0));      // as in style.css: asking for the size of the thing itself would make the browser lay out the page again
  }
  const near = new Map(); net.near = () => near;
  function tags() {
    const o = engine._on_tags() >>> 2, h = engine.HEAPF32, n = o ? Math.min(400, h[o] | 0) : 0, seen = []; near.clear();
    for (let i = 0, k = o + 1; i < n; i++, k += 7) { const id = h[k] | 0; near.set(id, h[k + 5]); if (h[k + 4] > .02 && h[k + 1] > -.2 && h[k + 1] < 1.2 && h[k + 2] > -.2 && h[k + 2] < 1.1) seen.push(k); }
    const own = k => !h[k] || h[k] === net.me?.id; seen.sort((a, b) => own(b) - own(a) || h[a + 5] - h[b + 5]);      // mine, then the nearest first
    const put = []; let mine = null; for (const t of live.values()) t.on = 0;
    for (const k of seen) {
      if (put.length >= MOST && !own(k)) continue; const id = h[k] | 0, p = id === 0 || id === net.me?.id ? net.me : net.people.get(id); if (!p?.name) continue;
      let t = live.get(id); if (!t) { t = pool.pop() || make(); t.id = id; t.show = -1; live.set(id, t); }
      write(t, p, h[k + 6] > .5); t.on = 1;
      const ppm = h[k + 3], s = Math.min(1, Math.max(.6, .5 + .056 * Math.sqrt(ppm))), x = h[k + 1] * W, w = t.w * s, tall = 42 * s; let y = h[k + 2] * H - 4 * s, up = 0;
      // whoever stands behind me has their name over mine: neither may be missing, and theirs may not be right over my head
      if (own(k)) mine = { x, y, w, tall }; else if (mine && (w + mine.w) / 2 - Math.abs(x - mine.x) > 2 && y > mine.y - mine.tall - 3 && y - tall < mine.y) up = y - (mine.y - mine.tall - 3);
      t.lift = t.show > .1 && Math.abs(up - t.lift) > .6 ? t.lift + (up - t.lift) * .3 : up; y -= t.lift;
      // in a crowd the nearer name stays and the one behind it steps back; it needs clearly more room to come again than to go, so that it does not flicker
      const slack = t.show > .1 ? .16 : .04; let free = 1; for (const q of put) { if (q === mine && up) continue; const ox = (w + q.w) / 2 - Math.abs(x - q.x), oy = Math.min(y, q.y) - Math.max(y - tall, q.y - q.tall); if (ox > slack * Math.min(w, q.w) && oy > slack * Math.min(tall, q.tall)) { free = 0; break; } }
      if (own(k)) put.push(mine); else if (free) put.push({ x, y, w, tall });
      const a = free * h[k + 4] * Math.min(1, Math.max(0, (ppm - 5) / 7)), show = Math.round(a * 20) / 20;
      const at = `translate3d(${Math.round(x * dpr) / dpr}px,${Math.round(y * dpr) / dpr}px,0) translate(-50%,-100%) scale(${s.toFixed(2)})`; if (at !== t.at) t.root.style.transform = t.at = at;
      if (show !== t.show) t.root.style.opacity = t.show = show; const z = 1000 - put.length; if (z !== t.z) t.root.style.zIndex = t.z = z;
    }
    for (const [id, t] of live) if (!t.on) { t.root.style.opacity = t.show = 0; live.delete(id); pool.push(t); }
  }
  let sheet = false; const covered = () => { const on = engine.HEAPF32[(engine._on_state() >>> 2) + 10] > .5; if (on !== sheet) document.body.classList.toggle('sheet', sheet = on); };      // the engine's own menu has its cross where the button of the list is
  const frame = () => { if (engine) { const t = performance.now(); try { tags(); covered(); cost += (performance.now() - t - cost) * .1; } catch (e) { console.error(e); engine = null; return; } requestAnimationFrame(frame); } };

  // ---- the list
  const list = $('people'), here = $('here'), away = $('away'); let open = false, stale = true, drawn = 0;
  const order = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id;
  function row(p, mine) { const li = el('li', mine ? 'mine' : ''); li.append(el('b', '', p.name)); if (mine) li.append(el('em', '', 'you')); li.append(el('span', '', schools.short(p.school))); return li; }
  const others = () => { const on = [], off = []; for (const p of net.people.values()) (p.online ? on : off).push(p); return [on.sort(order), off.sort(order)]; };
  const count = n => n.toLocaleString('en-US');
  function draw() {
    stale = false; drawn = performance.now(); const [on, off] = others(), me = net.me, alone = net.state !== 'on';
    $('count').textContent = alone ? (me ? 'You are here alone for now' : '') : on.length ? `${count(on.length + 1)} people are here` : 'You are the only one here';
    here.replaceChildren(...(me ? [row(me, true)] : []), ...(alone ? [] : on.slice(0, 1000).map(p => row(p))));
    $('awayrow').hidden = !off.length || alone; $('awaycount').textContent = off.length === 1 ? '1 character walking as an NPC' : `${count(off.length)} characters walking as NPCs`;
    if (away.parentElement.open) away.replaceChildren(...off.slice(0, 1000).map(p => row(p)));
  }
  function pill() { const [on] = others(); $('pillcount').textContent = net.state === 'on' ? count(on.length + 1) : '1'; $('pill').setAttribute('aria-label', `People: ${$('pillcount').textContent} here. Open the list`); }
  $('awayrow').addEventListener('toggle', () => draw());
  let due = 0; const refresh = () => { stale = true; due ||= setTimeout(() => { due = 0; pill(); if (open) draw(); }, 120); };      // hundreds may come at once
  net.on('people', refresh); net.on('me', refresh); net.on('state', refresh);

  // ---- when something is wrong
  let noteKey = '';
  function note(words, action, act) { const key = words + action; if (key === noteKey) return; noteKey = key; $('note').hidden = !words; $('notetext').textContent = words || ''; const b = $('noteact'); b.hidden = !action; b.textContent = action || ''; b.onclick = act || null; }

  return {
    start(eng) { engine = eng; size(); pill(); requestAnimationFrame(frame); },
    note, size, get cost() { return cost; }, widths: () => [...live.values()].map(t => t.w),
    get open() { return open; },
    show(on, taken) { open = on; list.hidden = !on; list.classList.toggle('glance', on && !taken); if (on) { draw(); list.scrollTop = 0; } },
  };
}
