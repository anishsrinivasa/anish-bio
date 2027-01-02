// What a line in the bar means, before anything of it leaves the page (web/chat.js). Knows nothing of the page or the network, so that server/test/say.test.mjs can try it.
// The rule above all others: nothing that may have been meant for one person goes to everybody. A line that begins with "/" and is no command, or with a word such as "dm", is never sent to all: it is understood where it is clear, otherwise the bar stays open and says what was meant.

// Names as people type them: any case, with or without accents, one blank
export const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFKC').toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/\s+/g, ' ').trim();

const COMMANDS = { dm: 'dm', pm: 'dm', msg: 'dm', message: 'dm', w: 'dm', whisper: 'dm', tell: 'dm', t: 'dm', m: 'dm', r: 'r', reply: 'r', answer: 'r', mute: 'mute', ignore: 'mute', block: 'mute', unmute: 'unmute', unblock: 'unmute', report: 'report', help: 'help', h: 'help', all: 'all', say: 'all', everyone: 'all' };
const CLEAR = ['dm', 'pm', 'msg'];      // nobody begins a line to everybody with these
const TWICE = ['w', 'whisper', 'tell', 't', 'm', 'message'];      // these may begin one: whoever writes "tell Mei hi" is asked
const near = w => w !== 'dm' && w.length <= 3 && (w.length === 1 ? 'dm'.includes(w) : w.length === 2 ? w[0] === 'd' || w[1] === 'm' || w === 'md' : w.startsWith('dm') || w.endsWith('dm') || w[0] === 'd' && w[2] === 'm');      // one slip of the finger from "dm"

// Every name that the text begins with -> {who: [everybody of these names, the longest name first], rest: what follows the longest, rests: what follows for each id}, or null. "Mei how are you" may be for Mei or for Mei How: names are free, and somebody may wait under the longer one
export function named(text, people) {
  const all = (who, rest, had) => !who.length ? had : { who: [...had?.who || [], ...who], rest: had ? had.rest : rest, rests: new Map([...had?.rests || [], ...who.map(p => [p.id, rest])]) };
  const q = /^["\u201c\u201d\u201e\u00ab]\s*([^"\u201c\u201d\u00bb]+)["\u201c\u201d\u00bb][\s:,]*(.*)$/su.exec(text) || /^'([^']+)'[\s:,]+(.*)$/su.exec(text); if (q) { const who = people.filter(p => fold(p.name) === fold(q[1])); return all(who, q[2], null); }
  const ends = [...text.matchAll(/[\s:,]+|$/gu)].slice(0, 14).reverse(); let n = null; for (const e of ends) { const f = fold(text.slice(0, e.index)); if (f) n = all(people.filter(p => !n?.rests.has(p.id) && fold(p.name) === f), text.slice(e.index + e[0].length), n); }
  return n;
}
// Whose name begins like that, for Tab and for those who write only a first name
export const begins = (start, people) => { const f = fold(start); return people.filter(p => fold(p.name).startsWith(f)); };

// people: all who are known, {id, name, school, online}; slash: the bar was opened with "/"; from: id of whoever wrote to me last; bound: {prefix, id}, once it is settled who is meant.
// muted: has(id) says whether I have muted them.
// -> {do: 'nothing' | 'all' | 'dm' | 'choose' | 'stay' | 'mute' | 'unmute' | 'report' | 'help', to, text, who, all, words}; to choose between people of several names: also names, and rests, the text for each id
export function understand(line, { people = [], me = 0, slash = false, from = 0, bound = null, muted = new Set() } = {}) {
  const others = people.filter(p => p.id !== me), stay = words => ({ do: 'stay', words }), one = id => people.find(p => p.id === id), left = p => stay(`${p.name} is offline and cannot read messages.`);
  const send = (p, text) => !p ? stay('This person is no longer on campus.') : !p.online ? left(p) : text.trim() ? { do: 'dm', to: p.id, text: text.trim() } : { ...stay(`What do you want to say to ${p.name}?`), to: p.id };
  if (bound && line.startsWith(bound.prefix)) return send(one(bound.id), line.slice(bound.prefix.length));
  const raw = line.trim(); if (!raw) return { do: 'nothing' };
  const [, lead, tail] = /^([\s\p{P}\p{S}\p{Cf}]*)(.*)$/su.exec(raw), command = /^[\p{Cf}]*[/\\\uff0f\u2044\u2215\u29f8]/u.test(raw), body = tail.replace(/^7(?=\s?dm\b)/i, '').replace(/^([dp])\s+m(?=\s)/i, '$1m').replace(/^7$/, ''), [, first, gap, rest] = /^([\p{L}\p{M}]*)([\s:,.]*)(.*)$/su.exec(body), word = first.toLowerCase();
  const kind = Object.hasOwn(COMMANDS, word) ? COMMANDS[word] : '', glued = /^(dm|pm|msg)(?=[\p{L}"'\u201c])/iu.exec(body), stuck = !kind && glued ? named(body.slice(glued[0].length), others) : null;
  // whom do the words after the command mean? all: they may just as well be for everybody
  const to = (text, all, act) => {
    const n = named(text, others), can = p => act === 'unmute' ? muted.has(p.id) : p.online || act, whole = act && n ? n.who.filter(p => !n.rests.get(p.id)) : [], fit = whole.length ? whole : n?.who, here = fit?.filter(can).sort((a, b) => a.name.length - b.name.length); if (n && !here.length) return all ? { do: 'choose', who: [], text: n.rest, all } : act ? stay(`${fit[0].name} is not muted.`) : left(n.who[0]);
    if (n && act) return here.length === 1 ? { do: act, to: here[0].id } : { do: 'choose', who: here, act };
    if (n && new Set(n.who.map(p => fold(p.name))).size > 1) { const names = [...new Set(here.map(p => p.name))], away = n.who.find(p => !here.some(q => fold(q.name) === fold(p.name))); return { do: 'choose', who: here, text: n.rest, rests: n.rests, all, ...all ? {} : { names, words: away ? `${away.name} is offline and cannot read messages. Did you mean ${names.join(' or ')}?` : '' } }; }
    if (n) return here.length === 1 && !all ? send(here[0], n.rest) : { do: 'choose', who: here, text: n.rest, all };
    if (all) return null; if (named(text, people)) return stay('That is you.'); const start = text.split(/[\s:,]/u)[0], some = start ? begins(start, others).filter(can) : [];
    if (!text) return stay(act ? `Whom? /${act} name` : 'To whom? /dm name message'); if (some.length && some.length <= 8) return { do: 'choose', who: some, text: text.slice(start.length).trim(), act, guess: true };
    return stay(`Nobody here is called \u201c${start.slice(0, 24)}\u201d. Nothing was sent. For one person: /dm name message${command ? '' : '. For everyone, begin with another word'}`);
  };
  if (command) {
    if (stuck) return to(body.slice(glued[0].length)); if (kind === 'dm') return to(rest); if (kind === 'help') return { do: 'help' }; if (kind === 'all') return rest.trim() ? { do: 'all', text: rest.trim() } : stay('/all message');
    if (kind === 'r') return from ? { ...send(one(from), rest), reply: true } : stay('Nobody has written to you yet. For one person: /dm name message'); if (kind) return to(rest, false, kind);
    if (near(word) && gap && named(rest, others)) return to(rest); if (!word && !tail) return stay('/dm name message, or /help'); const n = named(body, others); return stay(n ? `For a private message: /dm ${n.who[0].name} message. Nothing was sent.` : `There is no \u201c/${(word || body).slice(0, 16)}\u201d. Nothing was sent. For one person: /dm name message. /help lists the rest.`);
  }
  if (CLEAR.includes(word)) return to(rest); if (stuck) return to(body.slice(glued[0].length));
  if (slash && ['mute', 'unmute', 'report'].includes(kind) && named(rest, others)) return to(rest, false, kind); if (slash && word === 'help' && !rest) return { do: 'help' };
  if (((TWICE.includes(word) && (slash || word === 'w' || word === 'whisper')) || near(word)) && gap) { const c = to(rest, raw); if (c) return c; }
  if (slash && kind === 'r' && one(from)?.online && gap) return { do: 'choose', who: [one(from)], text: rest, all: raw, reply: true };
  return { do: 'all', text: raw };
}
