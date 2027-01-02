// The engine's own menu (day, hour, weather, graphics, sound: src/panel.h) as a sheet for thumbs. The rows come from the engine, so whatever is added there is here too.
const $ = i => document.getElementById(i), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const NOT = new Set(['Mouse sensitivity', 'Show controls']), PAGES = new Set(['Keys', 'Gamepad', 'Drone']), CALLED = { 'Invert mouse': 'Invert looking up and down' }, SHORT = { Weather: 'Time', Game: 'Gameplay', Controls: 'Camera' };      // there is no mouse and no keyboard

const hour = v => { const m = Math.round(Math.min(v, 23.99) * 60), h = m / 60 | 0; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

export function createDay() {
  const sheet = $('day'), tabs = $('daytabs'), box = $('dayrows'); let engine = null, open = false, page = 'Weather', live = [], due = 0, held = false;      // held: the light of the hour that was chosen is still on its way, and the engine tells the old one until it is there
  const read = () => { const all = JSON.parse(engine.UTF8ToString(engine._web_panel())); all.pages = all.pages.filter(p => !PAGES.has(p.name)); return all; }, set = (p, n, v) => engine.ccall('web_panel_set', null, ['string', 'string', 'number'], [p, n, v]);
  function head(all) { $('dayhead').textContent = all.big || 'Settings'; $('daysay').textContent = all.small || ''; }
  // after a change everything is asked for again: one row can move another (a ready-made light sets hour and weather)
  function fresh() { due = 0; if (!open || held) return; const all = read(), rows = all.pages.find(p => p.name === page)?.rows || []; head(all); for (const l of live) { const r = rows.find(r => r.name === l.name && r.kind === l.kind); if (r) l.show(r); } }
  const soon = () => { due ||= setTimeout(fresh, 90); };
  function row(r) {
    const name = CALLED[r.name] || r.name, id = 'day-' + live.length, line = el('div', 'dayrow ' + r.kind), put = v => { set(page, r.name, v); soon(); }; let show = () => {};
    if (r.kind === 'note') { line.textContent = r.say; show = q => { line.textContent = q.say; }; } else if (r.kind === 'button') { const b = el('button', '', name); b.type = 'button'; b.onclick = () => put(1); line.append(b); }
    else {
      const l = el('label', '', name); l.htmlFor = id; line.append(l);
      if (r.kind === 'slider') {
        const i = Object.assign(el('input'), { type: 'range', id, min: r.lo, max: r.hi, step: 'any' }), say = el('output'); line.append(say, i); let mine = false, next = null, at = 0;      // at most ten times a second: a new hour is work for the engine
        const push = () => { at = 0; if (next !== null) { put(next); next = null; } }; i.oninput = () => { mine = true; if (r.look === 1) say.textContent = hour(+i.value); if (r.look === 2) { say.textContent = new Date(2026, 0, i.value).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); return; } const v = r.look ? +i.value : Math.round((i.value - r.lo) / r.step) * r.step + r.lo; next = v; at ||= setTimeout(push, 100); }; i.onchange = () => { mine = false; clearTimeout(at); if (r.look === 2) next = +i.value; push(); };      // another day of the year: sun, leaves and snow are worked out anew, so only when the thumb lets go
        show = q => { if (!mine) i.value = q.at; say.textContent = q.say; i.setAttribute('aria-valuetext', q.say); };
      } else if (r.kind === 'toggle') { const i = Object.assign(el('input'), { type: 'checkbox', id }); i.setAttribute('role', 'switch'); i.onchange = () => put(i.checked ? 1 : 0); line.append(i); show = q => { i.checked = q.at > .5; }; }
      else if (r.kind === 'choice') { const s = el('select'); s.id = id; r.options.forEach((o, k) => s.add(new Option(o.replace(/^\d\s+/, ''), k))); s.onchange = () => put(+s.value); line.append(s); show = q => { s.value = Math.round(q.at); }; }
    }
    show(r); live.push({ name: r.name, kind: r.kind, show }); return line;
  }
  function draw() {
    const all = read(); head(all); live = []; if (!all.pages.some(p => p.name === page)) page = all.pages[0]?.name;
    tabs.replaceChildren(...all.pages.map(p => { const b = el('button', '', SHORT[p.name] || p.name); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', p.name === page); b.onclick = () => { page = p.name; draw(); box.scrollTop = 0; }; return b; }));
    box.replaceChildren(...(all.pages.find(p => p.name === page)?.rows || []).filter(r => !NOT.has(r.name)).map(row));
  }
  return {
    start(e) { engine = e._web_panel ? e : null; $('dayopen').hidden = !engine; },
    get open() { return open; },
    hold(on) { if (held === on) return; held = on; if (!on) soon(); },
    show(on) { if (!engine || on === open) return; open = on; if (on) draw(); else set('', '', 0); sheet.hidden = !on; $('dayopen').setAttribute('aria-expanded', on); if (on) sheet.focus(); },
  };
}
