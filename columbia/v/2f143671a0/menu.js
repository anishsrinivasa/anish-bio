// The door: who one is (name, school, a head from a photo or one of three ready-made characters), and the way back in for those who have been here.
import { list as schools } from './schools.js';
import { store } from './net.js';
import { dealt, loaded, outfit, portrait, readyOf as known } from './looks.js';
import { file, HEADS, PHOTOS } from './config.js';

const $ = i => document.getElementById(i), PHONE = matchMedia('(pointer:coarse)').matches;
let avatar = null, room = null; export const faces = () => avatar ||= import('./avatar.js').catch(e => { avatar = null; throw e; });      // for the older kind of face ("FACE" 1): whoever has one, or meets one
export const isHead = b => b?.length > 8 && b[0] === 72 && b[1] === 69 && b[2] === 65 && b[3] === 68;      // a whole head ("HEAD" 2, docs/OWNHEADS.md) in its place
export const letFaces = () => { avatar?.then(m => m.letGo?.(), () => {}); room?.then(r => r.letGo(), () => {}); };      // the walk begins: all of this memory is for the campus now

export async function createMenu(net, { onEnter, onSave, onCancel }) {
  const characters = await loaded, deal = dealt() /* which outfit of each of them the tiles show, and one gets */, ready = id => characters.find(c => c.id === id), wear = c => outfit(c, deal[c.id]);
  const readyOf = look => known(look)?.c.id;
  const form = $('form'), name = $('name'), school = $('school'); let mode = 'new';
  // what the photo has become: file, base (whose body they said is theirs, null: not said), look, face (bytes, or null while it is the one that the server already has), busy: the promise that makes it, or true while web/ownhead/door.js does; old: made the older way
  let own = {}, turnNo = 0, stopBust = null, live = null; const neutral = characters.find(c => c.id === 'nonbinary') || characters[0];      // whose body somebody has until they say which is theirs: a photo is not asked

  for (const s of schools.all) school.add(new Option(s.name.includes(s.short) ? s.name : `${s.short}, ${s.name}`, s.id));
  for (const c of characters) {
    const l = document.createElement('label'); l.className = 'tile'; const i = Object.assign(document.createElement('input'), { type: 'radio', name: 'who', value: c.id }), p = document.createElement('span'), m = Object.assign(new Image(), { src: portrait(c, deal[c.id]), alt: '', draggable: false }), t = document.createElement('span');
    p.className = 'pic'; t.className = 'cap'; t.textContent = c.name; p.append(m); l.append(i, p, t); $('tiles').append(l);
    const b = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'body', value: c.id }), w = document.createElement('span'); w.textContent = c.name; b.append(r, w); $('bodies').append(b);
  }
  $('shoot').hidden = !PHONE;
  const who = () => form.elements.who.value, err = (id, words, field) => { $(id).textContent = words || ''; field?.toggleAttribute('aria-invalid', false); if (field) words ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid'); };

  // ---- the head. Everything that makes and shows it (web/ownhead, the bodies, the maker itself) is fetched when a photo has been chosen, or when somebody comes back with such a head; nobody else loads a byte of it
  const bring = () => room ||= import('./ownhead/door.js').then(m => m.openRoom($('room'), { characters, neutral, onWrong(words, broken, code) { if (broken && own.file) return makeOld(own.file, own.base); own = {}; $('ownthumb').hidden = true; $('ownicon').style.display = ''; err('whoerr', words); if (code === 'mixed') $('whoerr').append(' ', m.reload()); studio(); $('whoerr').scrollIntoView({ block: 'center' }); }, onSaid(id) { own.base = id; }, onChange(got) { if (!own.file && !own.whole || own.old) return; own.look = got?.look || null; own.face = got?.face || null; own.busy = !got; if (got) thumb(got.picture); studio(); } })).catch(e => { room = null; throw e; });
  async function bust(canvas, look, face) { stopBust?.(); stopBust = live = null; const no = ++turnNo, r = await (await faces()).portrait(canvas, look, face, { near: canvas.id === 'bust' }); const stop = typeof r === 'function' ? r : () => r?.stop?.(); if (no !== turnNo) stop(); else { stopBust = stop; live = r; } }
  const still = () => { turnNo++; stopBust?.(); stopBust = live = null; room?.then(r => r.stop(), () => {}); };
  // what the photo does not tell, or was read wrongly out of it: put right by hand, beside the photo
  async function tuner() { if (!own.look || own.whole || own.file && !own.old) { $('tune').hidden = true; return; } const { HAIR = [], GLASSES = [] } = await faces().catch(() => ({})), h = $('hairpick'), g = $('glasspick'); if (!h.options.length) { HAIR.forEach((s, i) => s && h.add(new Option(s.name, i))); g.add(new Option('None', 0)); GLASSES.forEach((s, i) => s && g.add(new Option(s.name, i))); } const l = own.whole || !own.old && own.file ? null : own.look; $('tune').hidden = !l || !h.options.length; if (!l || !h.options.length) return; h.querySelector('[data-old]')?.remove(); if (!((l.hair | 0) > 1)) { const o = new Option('Original', l.hair | 0); o.dataset.old = 1; h.add(o, 0); } h.value = l.hair | 0; g.value = l.glasses | 0; $('hairhue').value = '#' + (l.hairC || '2a2422'); $('glasshue').value = '#' + (l.glassC || '1b1b1d'); $('glasshue').disabled = !(l.glasses | 0); const w = [.92, 1, 1.1]; $('buildpick').value = String(w.reduce((a, b) => Math.abs(b - (l.wide || 1)) < Math.abs(a - (l.wide || 1)) ? b : a)); }
  let soon = 0; function tuned() { const me = own; if (!me.look) return; me.look = { ...me.look, hair: +$('hairpick').value, hairC: $('hairhue').value.slice(1), glasses: +$('glasspick').value, glassC: $('glasshue').value.slice(1), wide: +$('buildpick').value }; const k = +$('skinpick').value / 100; $('skinpick').setAttribute('aria-valuetext', k ? k > 0 ? 'lighter' : 'darker' : 'as in the photo'); $('glasshue').disabled = !me.look.glasses; clearTimeout(soon); soon = setTimeout(async () => { let face = me.face || me.kept || null; try { if (face && k !== (me.tone || 0)) { me.plain ||= { face, skin: me.look.skin }; const n = await (await faces()).toned?.(me.plain.face, me.plain.skin, k); if (own !== me) return; if (n) { me.tone = k; face = me.face = n.face; me.look = { ...me.look, skin: n.skin }; } } if (live?.set) await live.set(me.look, face); else await bust($('bust'), me.look, face); const s = (await faces()).still; if (s && own === me) thumb(await s(me.look, face)); } catch (e) { console.warn(e); } }, 60); }
  for (const i of ['hairpick', 'hairhue', 'glasspick', 'glasshue', 'buildpick', 'skinpick']) $(i).addEventListener('input', tuned);
  function thumb(from) { const c = $('ownthumb'), g = c.getContext('2d'), k = Math.max(c.width / from.width, c.height / from.height); g.clearRect(0, 0, c.width, c.height); g.drawImage(from, (c.width - from.width * k) / 2, (c.height - from.height * k) / 2, from.width * k, from.height * k); c.hidden = false; $('ownicon').style.display = 'none'; }
  const ownTile = () => { if (!PHOTOS) $('tiles').querySelector('.own').hidden = !(own.whole || own.look); };      // only for who has such a head already
  function studio() {
    const on = who() === 'own', large = on && !own.old && !!(own.file || own.whole), there = !!(own.look || own.busy), toggle = (e, c, is) => $(e).classList.toggle(c, is); $('studio').hidden = !on; toggle('panel', 'photo', on); toggle('panel', 'large', large); toggle('studio', 'large', large); toggle('studio', 'empty', !there); toggle('panel', 'made', on && !large && there); toggle('couple', 'one', !own.photo); tuner(); $('ask').hidden = there || !PHOTOS; ownTile();
    $('room').hidden = !large; $('bodies').hidden = $('bodyask').hidden = large || !own.file; $('consentrow').hidden = !own.file; $('pick').textContent = there ? 'Another photo' : 'Choose a photo'; $('pick').hidden = !PHOTOS; $('shoot').hidden = !PHOTOS || !PHONE || there;
    if (on) for (const r of $('bodies').querySelectorAll('input')) r.checked = r.value === own.base;
  }
  // What a whole head needs (web/ownhead). Where that is missing, or its files do not come, the older way (avatar.js) still makes a face: fetched only then
  const able = HEADS && typeof OffscreenCanvas !== 'undefined' && typeof DecompressionStream !== 'undefined' && (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();
  $('heavy').hidden = !able;
  function make(file, base) {
    if (!able) return makeOld(file, base); still(); told++; $('better').hidden = true; const me = own = { file, base, busy: true, look: null, face: null }; $('making').hidden = true; err('whoerr', ''); studio();
    bring().then(r => { if (own === me) r.make(file, base); }, e => { console.warn(e); if (own === me) makeOld(file, base); });
  }
  function makeOld(file, base) {
    const me = own = { file, base, old: true, look: null, face: null }; $('making').hidden = false; $('skinpick').value = 0; const bar = $('making').querySelector('i'); bar.style.transform = 'scaleX(.02)'; $('makesay').textContent = 'Opening the photo'; err('whoerr', ''); still(); $('bust').getContext('2d')?.clearRect(0, 0, 1e4, 1e4);
    const seen = c => { if (own !== me || !c) return; me.photo = c; const s = $('shown'); { const g = s.getContext('2d'); g.clearRect(0, 0, s.width, s.height); g.drawImage(c, 0, 0, s.width, s.height); } $('couple').classList.remove('one'); }, progress = (a, b) => { if (own !== me) return; const f = typeof a === 'number' ? a : b, t = typeof a === 'string' ? a : typeof b === 'string' ? b : ''; if (f >= 0) bar.style.transform = `scaleX(${Math.min(1, f)})`; if (t) $('makesay').textContent = t; };
    me.busy = (async () => {
      try { const got = await (await faces()).makeAvatar(file, { body: (ready(base) || neutral).look.body, onProgress: progress, onFound: seen }); if (own !== me) return; Object.assign(me, { look: got.look, face: got.face, picture: got.preview }); thumb(got.preview); bust($('bust'), got.look, got.face).catch(() => $('bust').getContext('2d')?.drawImage(got.preview, 0, 0, $('bust').width, $('bust').height)); }
      catch (e) { if (own !== me) return; console.warn(e); own = {}; $('ownthumb').hidden = true; $('ownicon').style.display = ''; err('whoerr', e?.message && !/import|module|fetch/i.test(e.message) ? e.message : 'This photo could not be used. Try another one, or pick one of the three characters.'); }
      finally { if (own === me || !own.file) { $('making').hidden = true; me.busy = null; studio(); } }
    })(); studio();
  }
  const take = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; form.elements.who.value = 'own'; $('consent').checked = false; make(f, own.base || null); };
  $('file').addEventListener('change', take); $('camera').addEventListener('change', take); $('pick').onclick = () => $('file').click(); $('shoot').onclick = () => $('camera').click();
  $('tiles').addEventListener('change', () => { if (who() !== 'own') own.last = who(); err('whoerr', ''); studio(); if (who() === 'own' && $('ask').checkVisibility?.()) $('pick').scrollIntoView({ block: 'nearest' }); });
  $('tiles').addEventListener('click', e => { if (PHOTOS && e.target.value === 'own' && e.detail && !own.look && !own.busy) $('file').click(); });      // by hand only: the arrow keys pass over this choice too
  ownTile(); $('bodies').addEventListener('change', e => { if (own.file) makeOld(own.file, e.target.value); });
  addEventListener('dragover', e => { if (!$('door').hidden) e.preventDefault(); }); addEventListener('drop', e => { if ($('door').hidden) return; e.preventDefault(); if (!PHOTOS) return; const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f && !form.hidden) take({ target: { files: [f] } }); });

  // ---- the form
  const clean = s => s.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  school.addEventListener('change', () => { school.classList.toggle('none', !school.value); if (school.value) err('schoolerr', '', school); }); name.addEventListener('input', () => { if ($('nameerr').textContent && clean(name.value)) err('nameerr', '', name); }); $('consent').addEventListener('change', () => err('whoerr', ''));
  function check() {
    const n = clean(name.value); let first = null; const bad = (id, words, field) => { err(id, words, field); if (words) first ||= field; };
    bad('nameerr', !n ? 'Please enter your name.' : [...n].length < 2 || [...n].length > 24 ? 'A name has 2 to 24 characters.' : '', name); bad('schoolerr', school.value ? '' : 'Please choose your school. Guests choose “Visitor.”', school);
    const w = who(); let words = '', at = form.elements.who[0]; if (!w) words = 'Please choose a character.'; else if (w === 'own' && !own.look) words = 'Choose a photo first, or pick one of the three characters.', at = $('pick'); else if (w === 'own' && own.file && !$('consent').checked) words = 'Please confirm this for your photo, or pick one of the three characters.', at = $('consent');
    err('whoerr', words); if (words) first ||= at; first?.focus(); first?.scrollIntoView({ block: 'nearest' }); return first ? null : { name: n, school: school.value };
  }
  const small = () => { try { const c = document.createElement('canvas'); c.width = 132; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#23394a'; g.fillRect(0, 0, 132, 176); g.drawImage($('ownthumb'), 0, 0, 132, 176); return c.toDataURL('image/jpeg', .82); } catch { return null; } };
  function busy(on, words) { const b = $('enter'); b.disabled = on; b.textContent = words || (mode === 'new' ? 'Enter campus' : 'Save'); }
  form.addEventListener('submit', async e => {
    e.preventDefault(); err('formerr', ''); if (who() === 'own' && own.file && !own.base) { err('whoerr', 'Please choose a body type.'); if (own.old) $('bodies').querySelector('input').focus(); else (await room)?.ask(); return; } if (who() === 'own' && (own.file || own.whole)) { busy(true, 'Making your character'); if (!own.old && room) try { await (await room).settled(); } catch { /* it has been told */ } if (own.old) await own.busy; busy(false); } const base = check(); if (!base) return;
    const w = who(), mine = w === 'own', what = { ...base, look: mine ? own.look : wear(ready(w)) }; if (mine ? own.file || own.face : mode !== 'new') what.face = mine ? own.face : null;
    busy(true, mode === 'new' ? 'One moment' : 'Saving'); store.set('picture', mine ? own.file || own.face ? small() : store.get('picture') : null);
    try { if (mode === 'new') await onEnter(what); else await onSave(what); still(); } catch (e) { err('formerr', e.message || 'That did not work. Please try again.'); if (e.status === 400 && /name/i.test(e.message)) err('nameerr', '', name), name.setAttribute('aria-invalid', 'true'); } finally { busy(false); }
  });
  $('cancel').onclick = () => { still(); onCancel(); };

  // Hair is laid by the maker, so a whole head from before keeps the hair of its day: whoever has one is told, small, under their picture, until they put it away. Heads of today come with a light copy (look.lite), where the server knows of such (world.lite)
  let told = 0; async function better(p) {
    const no = ++told, line = $('better'); line.hidden = true; const id = p?.look?.face; if (!id || !able || p.look.lite || store.get('hair') === String(id)) return; if (mode === 'back') $('reenter').before(line); else $('tiles').after(line);
    try { if (!(await net.world()).lite || !isHead(await net.face(p)) || no !== told || own.file) return; } catch { return; } line.hidden = false; $('betterno').onclick = () => { line.hidden = true; store.set('hair', String(id)); (mode === 'back' ? $('reenter') : $('pick')).focus(); };
  }

  // ---- what the door shows
  function fill(p) {
    name.value = p?.name || ''; school.value = schools.has(p?.school) ? p.school : ''; school.classList.toggle('none', !school.value); own = {}; $('ownthumb').hidden = true; $('ownicon').style.display = ''; $('consent').checked = false; for (const [i, f] of [['nameerr', name], ['schoolerr', school], ['whoerr'], ['formerr']]) err(i, '', f);
    if (p?.look?.face) { own = { look: p.look, face: null }; $('skinpick').value = 0; form.elements.who.value = 'own'; const pic = store.get('picture'); if (pic) { const i = new Image(); i.onload = () => thumb(i); i.src = pic; } net.face(p).then(async b => { if (own.look !== p.look || own.file) return; if (!isHead(b)) { own.kept = b; return bust($('bust'), p.look, b); } if (!HEADS) return bust($('bust'), p.look, null); own.whole = true; studio(); await (await bring()).show(p.look, b); }).catch(e => console.warn(e)); } else { const k = known(p?.look); if (k) { deal[k.c.id] = k.n; const m = form.querySelector(`input[value=${k.c.id}] + .pic img`); if (m) m.src = portrait(k.c, k.n); } /* who comes back keeps what they have on, and the tile shows it */ form.elements.who.value = k?.c.id || (p ? characters[0].id : ''); }
    if (p && !own.look) own.last = who(); studio();
  }
  function show(m, p) {
    mode = m; still(); $('form').hidden = m === 'back'; $('back').hidden = m !== 'back'; $('cancel').hidden = m === 'new'; $('have').hidden = m !== 'new'; $('mast').hidden = false; busy(false); err('backsay', '');
    if (m === 'back') {
      $('backname').textContent = p.name; $('backschool').textContent = schools.short(p.school); const c = $('backface'), g = c.getContext('2d'), i = new Image(), pic = p.look?.face ? store.get('picture') : null; g.clearRect(0, 0, c.width, c.height); i.onload = () => { const k = Math.max(c.width / i.width, c.height / i.height); g.drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); };
      if (pic || !p.look?.face) { const k = known(p.look) || { c: characters[0], n: 0 }; i.src = pic || portrait(k.c, k.n); } else net.face(p).then(async b => { if (!isHead(b) || !HEADS) return bust(c, p.look, isHead(b) ? null : b); const m = await import('./ownhead/show.js'), s = await m.still(b, { look: p.look, width: c.width, height: c.height }).catch(async () => (await faces()).still(p.look, null, { width: c.width, height: c.height })); if (mode === 'back') g.drawImage(s, 0, 0); }).catch(() => {});
    } else fill(p); better(p);
  }
  return { show, still, get own() { return own; }, get mode() { return mode; }, get empty() { return !name.value.trim() && !who() && !own.file; }, say: w => err('backsay', w), warn: w => err('formerr', w) };
}
