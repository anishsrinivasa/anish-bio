// The chat: a bar at the lower left that "/" or Enter opens, over it what was said. A line fades after ten seconds; with the bar open all of them can be read again. say.js knows what a line means, the server (docs/ONLINE.md, "Chat") what may be said.
import { list as schools } from './schools.js';
import { store } from './net.js'; import { sized } from './size.js';
import { begins, fold, understand } from './say.js';

const $ = i => document.getElementById(i), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };      // everything here comes from strangers: it only ever becomes text
const MOST = 200, FADES = 10000, KEEPS = 300;      // letters of a line, as the server has it; ms; lines that this page remembers
const HELP = ['/dm name message: send a private message', '/r message: reply to the last person who messaged you', '/mute name, /unmute name: hide or show their messages', '/report name: report someone', 'Tab completes a name, Up arrow recalls your last message'];

export function createChat(net, hud, { ask, turned, muting = () => {} }) {
  const box = $('chat'), log = $('chatlog'), bar = $('chatbar'), input = $('chatinput'), pick = $('chatpick'), hint = $('chatsay'), who = $('chatwho'), to = $('chatto');
  let open = false, begun = false, slash = false, bound = null, from = 0, lines = [], said = [], at = -1, options = null, mark = 0, tab = null, about = null, mine = 0; const muted = new Map(Object.entries(store.json('muted') || {}).map(([id, name]) => [+id, String(name)])); let cover = store.get('cover') !== 'no';
  const person = id => id === net.me?.id ? { ...net.me, online: true } : net.people.get(id), everybody = () => [...net.people.values()], understood = () => understand(input.value, { people: [...everybody(), ...net.me?.id ? [{ ...net.me, online: true }] : []], me: net.me?.id, slash, from, bound, muted });
  // The list of keys that the engine writes at the top left, at first and after H: the chat ends below it while it is there
  let engine = null; const help = () => { if (engine && !open) box.classList.toggle('help', /"Show controls","at":1/.test(engine.UTF8ToString(engine._web_panel()))); };
  const since = p => new Date(p.since * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  // ---- what was said. A line: {id, who, name, school, text, m, kind: 'all' | 'from' | 'to' | 'note', at, e}
  const covered = l => { if (!l.m || !cover || l.kind === 'to' || l.who === net.me?.id) return l.text; let s = '', k = 0; for (const [a, b] of l.m) { s += l.text.slice(k, a) + '\u2022'.repeat(Math.min(12, [...l.text.slice(a, b)].length)); k = b; } return s + l.text.slice(k); };
  function draw(l) {
    const e = l.e = el('div', 'line ' + l.kind + (l.waits ? ' waits' : '')); if (l.kind === 'note') { e.append(el('span', 'words', l.text)); return e; }
    if (l.kind !== 'all') e.append(el('small', 'way', l.kind === 'to' ? 'to' : 'from')); const b = el('button', 'who'), n = el('bdi', '', l.name); b.type = 'button'; b.tabIndex = open ? 0 : -1; b.append(n); b.onclick = () => { if (l.who === net.me?.id) return input.focus(); address(l.who, l); }; const words = el('span', 'words', covered(l)); words.dir = 'auto'; e.append(b, el('small', 'school', schools.short(l.school)), words); return e;
  }
  const bottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 30, down = () => { whole(); log.scrollTop = log.scrollHeight; };
  // Closed, it shows the newest lines that fit, each of them whole
  function whole() {
    for (const l of lines) l.e.classList.remove('off'); if (open || !lines.length) return; const high = lines.map(l => l.e.offsetHeight); let k = lines.length - 1, room = parseFloat(getComputedStyle(log).maxHeight) - high[k] - 3;
    while (k > 0 && (room -= high[k - 1] && high[k - 1] + 3) >= 0) k--; for (const l of lines.slice(0, k)) l.e.classList.add('off');
  }
  sized(() => down());      // a turned telephone breaks them anew, and its keys leave room for the newest alone
  function add(l, old) {
    if (l.kind !== 'note' && l.kind !== 'to' && muted.has(l.who)) return; if (l.id && lines.some(q => q.id === l.id)) return; const low = bottom(); l.at = old ? -Infinity : performance.now(); lines.push(l); log.append(draw(l)); if (old) l.e.classList.add('gone');
    while (lines.length > KEEPS) lines.shift().e.remove(); if (low || !open || l.kind === 'to' || l.who === net.me?.id) down();
  }
  // ---- on the way. A line counts as sent when the server has answered it. Until then it stands there paler; when the line to the server breaks it is sent once more, and then, or after a minute, it is said that it was not sent.
  // One after the other, so that what was written first comes first. {n: a name for the server, by which it knows a second try, text, to, first: when it was written, sent: when it left, tries, late: it has met a gap, l: its line above}
  let out = [], failed = [], closed = new Set(), times = [], back = 0; const WAITS = 6000, SLOW = 20000, MINUTE = 60000, HERE = 15000;
  function queue(text, id) {
    const p = id ? person(id) : net.me, q = { n: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''), text, to: id, first: Date.now(), sent: 0, tries: 0, late: false, l: { who: id || net.me?.id, name: p?.name || '', school: p?.school, text, kind: id ? 'to' : 'all', waits: true } }; out.push(q); add(q.l); pump();
  }
  function pump() {
    const q = out[0], t = Date.now(); if (!q || q.sent || net.state !== 'on') return; if (q.tries > 1) { fail(q); return pump(); }
    if (q.late) { if (q.to && !person(q.to)?.online && t - back < HERE) return; /* after a gap the others come back one by one */ times = times.filter(s => t - s < 10500); if (times.length >= 5) return; /* what has gathered goes no faster than the server takes it */ }
    if (!net.say(q.text, q.to, q.n, q.tries > 0)) { q.late = true; return; } q.tries++; q.sent = t; q.poked = false; times.push(t);
  }
  const gone = l => { lines = lines.filter(k => k !== l); l.e.remove(); };
  function fail(q) { out = out.filter(k => k !== q); gone(q.l); q.note = note(`Not sent, no connection: \u201c${[...q.text].length > 60 ? [...q.text].slice(0, 60).join('') + '\u2026' : q.text}\u201d`); failed.push(q); if (failed.length > 10) failed.shift(); }
  function answered(m) {      // -> is this about a line of mine that was on its way?
    if (closed.has(m.n)) return true; let q = out.find(k => k.n === m.n); if (q) out = out.filter(k => k !== q); else { q = failed.find(k => k.n === m.n); if (!q) return false; failed = failed.filter(k => k !== q); if (q.note) gone(q.note); if (m.t !== 'told') { q.l.e = null; lines.push(q.l); log.append(draw(q.l)); } }      // it had arrived after all
    closed.add(m.n); if (closed.size > 50) closed.delete(closed.values().next().value); const l = q.l; if (m.t === 'told' || m.id && lines.some(k => k !== l && k.id === m.id)) gone(l); else { l.id = m.id; l.waits = false; l.at = performance.now(); if (m.text) l.text = m.text; l.e.classList.remove('waits'); l.e.querySelector('.words').textContent = l.text; } pump(); return true;
  }
  function check() {
    const t = Date.now(), q = out[0]; if (!q) return; if (net.state !== 'on') { for (const k of [...out]) if (t - k.first > MINUTE) fail(k); return; }
    if (q.sent && t - q.sent > WAITS && !q.poked) { q.poked = true; net.poke(); } if (q.sent && t - q.sent > SLOW) { q.sent = 0; q.late = true; } pump();
  }
  setInterval(check, 300);
  net.on('state', s => {
    if (s === 'on') { back = Date.now(); for (const q of [...out]) if (back - q.first > MINUTE) fail(q); return pump(); } for (const q of out) { q.sent = 0; q.late = true; }
    for (const q of [...out]) if (q.tries > 1 || s !== 'trying') fail(q);
  });
  const note = words => { const l = { kind: 'note', text: words }; add(l); return l; };
  setInterval(() => { const t = performance.now(); for (const l of lines) if (!l.waits && t - l.at > FADES && !l.e.classList.contains('gone')) l.e.classList.add('gone'); help(); }, 500);
  const drop = f => { lines = lines.filter(l => !f(l) || (l.e.remove(), false)); }, redraw = () => { for (const l of lines) { const e = l.e, gone = e.classList.contains('gone'); e.replaceWith(draw(l)); l.e.classList.toggle('gone', gone); } whole(); };
  net.on('chat', m => {
    if (m.t === 'past') { log.setAttribute('aria-live', 'off'); const live = lines.filter(l => l.id).map(l => l.id), last = Math.max(0, ...live); for (const l of m.lines) if (l.n && answered({ ...l, t: 'line' })) continue; else if (l.id > last) add({ ...l, kind: 'all' }, true); setTimeout(() => log.setAttribute('aria-live', 'polite'), 1000); return; }      // nobody wants fifty lines read out to them on coming in
    if (m.n && (m.t === 'told' || m.to || m.who === net.me?.id) && (closed.has(m.n) || answered(m) && m.t !== 'told')) return; if (m.t === 'dm' && !m.text || m.t === 'dm' && m.who && m.n && lines.some(l => l.n === m.n && l.who === m.who)) return;      // the same private line, sent once more after a gap
    if (m.t === 'told') { if (m.why === 'free') store.set('mark', null); note(m.until ? `${m.words} (Until ${new Date(m.until * 1000).toLocaleString([], { ...m.until * 1000 - Date.now() > 72e6 ? { weekday: 'short' } : {}, hour: 'numeric', minute: '2-digit' })}.)` : m.words); return; }
    if (m.t === 'unsay') { drop(l => m.id ? l.id === m.id : l.kind === 'all' && l.who === m.who); return; }
    const id = m.t === 'dm' ? m.who ?? m.to : m.who, p = person(id); if (!p) return; if (m.t === 'dm' && m.who && !muted.has(m.who)) from = m.who;
    add({ id: m.id, n: m.n, who: id, name: p.name, school: p.school, text: m.text, m: m.m, kind: m.t === 'line' ? 'all' : m.who ? 'from' : 'to' });
  });
  net.on('me', () => { const id = net.me?.id || 0; if (id === mine) return; if (mine) { out = []; failed = []; drop(() => true); said = []; from = 0; } mine = id; });      // somebody else sits here now
  net.on('state', () => { if (net.state === 'on' || net.state === 'refused' || net.state === 'elsewhere') offer(); });
  const offer = () => { const on = begun && net.talks && net.chat; $('chatopen').hidden = !on; box.hidden = !begun || !net.talks; $('talk').hidden = !net.talks; $('chaton').checked = net.chat; $('cover').checked = cover; if (open && !net.talks) show(false); };

  // ---- the bar
  const say = words => { hint.hidden = !words; hint.replaceChildren(words || ''); };
  function chosen(id, line) { const p = person(id); bound = { prefix: line, id }; input.value = line; at = -1; look(); input.focus(); input.setSelectionRange(line.length, line.length); return p; }
  function address(id, line) {      // a name was clicked, in the chat (then with the line) or in the list
    const p = net.people.get(id); if (!open) show(true); about = { id, line, name: p?.name || line?.name }; if (!p) say('This person is no longer on campus.'); else if (!p.online) say(`${p.name} is offline and cannot read messages.`); else { const rest = understood(); chosen(id, `/dm ${p.name} `); if (['all', 'dm'].includes(rest.do) && rest.text) { input.value += rest.text; look(); } }
    who.hidden = false; who.querySelector('b').textContent = about.name; who.querySelector('[data-act=mute]').textContent = muted.has(id) ? 'Unmute' : 'Mute';
  }
  who.onclick = e => { const act = e.target.dataset?.act; if (!about || !act) return; if (act === 'mute') { mute(about.id, !muted.has(about.id)); who.hidden = true; input.focus(); } else report(about.id, about.line); };
  function look() {      // while one types: who is going to read this?
    const u = understood(), dm = u.do === 'dm' || u.do === 'stay' && u.to, p = dm ? person(u.to) : null; bar.classList.toggle('private', !!p || !!u.names); to.textContent = p ? `To ${p.name}` : u.names ? `${u.names.join(' or ')}?` : u.do === 'all' || u.do === 'nothing' ? 'Everyone' : '\u2026'; to.title = p ? schools.short(p.school) : u.names ? to.textContent : '';
    if (u.reply && u.do === 'dm' && !bound) { const m = /^\s*\/\s*\p{L}+\s/u.exec(input.value); if (m) bound = { prefix: m[0], id: u.to }; }      // the answer goes to whoever it was begun for, even when somebody else writes meanwhile
    if (bound && !input.value.startsWith(bound.prefix)) { bound = null; return look(); }
  }
  input.oninput = () => { say(''); choose(null); tab = null; at = -1; look(); };
  function choose(list, take) {      // which one is meant? {label, small, take}
    options = list; mark = 0; pick.hidden = !list; pick.replaceChildren(...(list || []).map((o, i) => { const li = el('li'); li.setAttribute('role', 'option'); li.id = 'chatpick' + i; li.append(el('b', '', o.label), el('small', '', o.small)); li.onclick = o.take; li.onpointerdown = e => e.preventDefault(); return li; })); point(0);
  }
  function point(k) { if (!options) { input.removeAttribute('aria-activedescendant'); return; } mark = (k + options.length) % options.length; [...pick.children].forEach((li, i) => li.setAttribute('aria-selected', i === mark)); pick.children[mark].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', 'chatpick' + mark); }
  const remember = () => { const text = input.value.trim(); if (!text) return; said = said.filter(s => s.text !== input.value); said.push({ text: input.value, bound }); if (said.length > 30) said.shift(); };
  function deliver(text, id) {
    if ([...text].length > MOST) return say(`At most ${MOST} characters; these are ${[...text].length}.`); if (net.state !== 'on') return say('No connection. Your message was not sent.'); remember(); show(false); queue(text, id);
  }
  function send() {
    if (!net.chat) return say(switchOn()); const u = understood(), label = to.textContent;
    if (u.do === 'nothing') return show(false); if (u.do === 'stay') return say(u.words); if (u.do === 'help') { remember(); input.value = ''; look(); for (const h of HELP) note(h); return; }
    if (u.do === 'all' || u.do === 'dm') { look(); if (to.textContent !== label) return say(`This now goes to ${u.do === 'all' ? 'everyone' : person(u.to).name}. Send it again if that is right.`); }      // somebody has come, gone or changed their name since the last letter
    if (u.do === 'all') return deliver(u.text); if (u.do === 'dm') return deliver(u.text, u.to); if (u.do !== 'choose') { remember(); return done(u.do, u.to); }
    const one = p => ({ label: u.act ? p.name : `To ${p.name}`, small: `${schools.short(p.school)}${p.online ? `, here since ${since(p)}` : ', offline'}`, take() { choose(null); if (u.act) { remember(); return done(u.act, p.id); } const text = (u.rests?.get(p.id) ?? u.text).trim(); chosen(p.id, `/dm ${p.name} `); input.value += text; look(); if (text && !u.guess) deliver(text, p.id); else say(''); } });
    choose([...u.who.slice(0, 30).map(one), ...u.all ? [{ label: 'To everyone', small: '', take() { choose(null); deliver(u.all); } }] : []]); say(u.all ? 'Send to whom?' : u.words || 'Which person?');
  }
  const done = (act, id) => { if (act === 'report') return report(id); mute(id, act === 'mute'); show(false); };
  function complete(back) {      // Tab: the name after the command, from what is there of it; again for the next one
    if (!tab) { const m = /^(\s*[/\\]?\s*(?:dm|pm|msg|w|whisper|tell|mute|unmute|report)[\s:,]+)["\u201c]?(.*)$/iu.exec(input.value); if (!m) return; const act = /mute|report/i.test(m[1]), un = /unmute/i.test(m[1]), all = begins(m[2], everybody().filter(p => p.id !== net.me?.id && (un ? muted.has(p.id) : p.online || act))).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name)); if (!all.length) return say(un ? 'You have muted no one of that name.' : m[2] ? 'No one here has a name starting with that.' : 'No one else is here.'); tab = { head: m[1], all, k: back ? 0 : -1 }; }
    tab.k = (tab.k + (back ? -1 : 1) + tab.all.length) % tab.all.length; const p = tab.all[tab.k], keep = tab; chosen(p.id, `${tab.head}${p.name} `); if (/mute|report/i.test(tab.head)) bound = null; tab = keep; const twins = tab.all.filter(q => fold(q.name) === fold(p.name)).length > 1; say(tab.all.length > 1 ? `${p.name}, ${schools.short(p.school)}${twins ? `, here since ${since(p)}` : ''}. Tab for the next (${tab.k + 1} of ${tab.all.length})` : '');
  }
  function recall(step) { if (!said.length) return; const k = at < 0 ? step < 0 ? said.length - 1 : -1 : at + step; if (at < 0 && step > 0) return; if (k >= said.length) { at = -1; input.value = ''; bound = null; look(); return; } at = Math.max(0, k); input.value = said[at].text; bound = said[at].bound; const keep = at; look(); at = keep; input.setSelectionRange(input.value.length, input.value.length); say(''); choose(null); }
  bar.onsubmit = e => { e.preventDefault(); options ? options[mark].take() : send(); };      // the key of a telephone; the others come through key()
  function key(e) {
    if (e.isComposing || e.keyCode === 229) return;      // a word is still being put together, in Chinese for example: that Enter is not ours
    const typing = document.activeElement === input; if (e.key === '/' && e.repeat) return e.preventDefault();
    if (e.key === 'Escape') { e.preventDefault(); if (options) { choose(null); say(''); input.focus(); } else { remember(); show(false); } return; } if (e.key === 'Tab') { e.preventDefault(); typing ? complete(e.shiftKey) : input.focus(); return; }
    if (!typing) { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) input.focus(); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) options ? options[mark].take() : send(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const step = e.key === 'ArrowUp' ? -1 : 1; options ? point(mark + step) : recall(step); } else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); log.scrollBy(0, (e.key === 'PageUp' ? -.8 : .8) * log.clientHeight); }
  }
  const switchOn = () => { const p = el('span', '', 'Chat is off. '), b = el('button', '', 'Turn on'); b.type = 'button'; b.onclick = () => { turnOn(true); say(''); input.focus(); }; p.append(b); return p; };
  function show(on, bySlash = false) {
    if (on && (!begun || !net.talks)) return; if (on === open) return; if (on) help(); open = on; box.classList.toggle('open', on); bar.hidden = !on; slash = bySlash; bound = null; tab = null; at = -1; about = null; who.hidden = true; choose(null); say(''); input.value = ''; for (const b of log.querySelectorAll('.who')) b.tabIndex = on ? 0 : -1;
    if (!on) input.blur(); turned(on); if (on) { look(); if (!net.chat) say(switchOn()); input.focus({ preventScroll: true }); } fit(); down();
  }
  // Where a telephone lays its keys over the page the bar stands on top of them. On its side Safari leaves some 90 px over them, and the lower half of that lies under a floating bar of its own, of which it says nothing: there ours goes to the top of what is in sight
  const fit = () => { const v = window.visualViewport; box.style.setProperty('--keys', v && open ? `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px` : '0px'); const low = !!v && open && innerHeight - v.height > 60 && v.height < 180; box.classList.toggle('low', low); if (low) box.style.setProperty('--seen', `${Math.max(0, Math.round(v.offsetTop))}px`); }; window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
  // Closed, a single line that is longer than the room loses its beginning: the name of whoever wrote it stays at the top
  log.onscroll = () => { const top = log.getBoundingClientRect().top; for (const l of lines) { const r = l.e.getBoundingClientRect(); l.e.classList.toggle('cut', r.top < top - 1 && r.bottom > top + 1); } };

  // ---- not to see somebody, and to tell the owner of them
  function mute(id, on) {
    const name = net.people.get(id)?.name || muted.get(id) || about?.name || ''; if (on) { muted.set(id, name); drop(l => l.who === id && l.kind !== 'to'); if (from === id) from = 0; } else muted.delete(id); store.set('muted', muted.size ? JSON.stringify(Object.fromEntries(muted)) : null); note(on ? `${name} is muted. /unmute ${name} to undo.` : `${name} is no longer muted.`); hud.redraw(); muting();
  }
  function report(id, line) {
    const p = net.people.get(id) || { name: line?.name }, talk = lines.filter(l => l.who === id && (l.kind === 'from' || l.kind === 'to')).slice(-20), secret = line && line.kind !== 'all', PUBLIC = 'your name, theirs, their school and face, and the last 20 public lines of the campus', TALK = 'your name, theirs, their school and face, and up to 20 of the last lines of your private conversation with them, from both sides';
    show(false); ask({ head: `Report ${p.name}?`, words: `Only the owner of this page sees your report. It is deleted after 30 days. ${secret ? `It contains ${TALK}.` : `It contains ${PUBLIC}.${talk.length ? ` If you choose private messages, it contains ${TALK}, and no public lines.` : ''}${net.hears ? ' If you choose what they say aloud, it contains your name, theirs, their school, when you heard them and who stood near. There is no recording.' : ''}`}`, yes: 'Send report',
      pick: secret ? [['private', 'Private messages to me']] : [['line', line ? 'This line' : 'Public messages'], ...talk.length ? [['private', 'Private messages to me']] : [], ['name', 'Their name'], ['face', 'Their face'], ...net.hears ? [['voice', 'What they say aloud']] : []],
      async run(what) { await net.report({ who: id, about: what, ...net.people.has(id) ? {} : { name: p.name } /* the server does not know them any more */, ...what === 'line' && line?.id ? { line: line.id } : {}, ...what === 'private' ? { words: talk.map(l => ({ mine: l.kind === 'to', text: l.text })) } : {} }); note(`Thank you. Your report about ${p.name} was sent.${muted.has(id) ? '' : ` /mute ${p.name} hides what they write${net.hears ? ' and say' : ''}.`}`); } });
  }
  function turnOn(on) { net.setChat(on); if (!on) { out = []; failed = []; drop(() => true); if (open) show(false); } offer(); }
  $('chaton').onchange = () => turnOn($('chaton').checked); $('cover').onchange = () => { cover = $('cover').checked; store.set('cover', cover ? null : 'no'); redraw(); }; $('chatopen').onclick = () => show(true);
  hud.actions({ write: id => address(id), muted: id => muted.has(id), mute, report: id => report(id) });

  return { start(eng) { engine = eng; begun = true; mine = net.me?.id || 0; offer(); }, show, key, note, muted, get open() { return open; }, get lines() { return lines.map(l => ({ kind: l.kind, waits: !!l.waits, name: l.name, text: l.e.querySelector('.words').textContent, gone: l.e.classList.contains('gone') })); } };
}
