// The door: who one is (name, school, a face from a photo or one of three ready-made characters), and the way back in for those who have been here.
import { list as schools } from './schools.js';
import { store } from './net.js';
import { file } from './config.js';

const $ = i => document.getElementById(i), PHONE = matchMedia('(pointer:coarse)').matches;
let avatar = null; export const faces = () => avatar ||= import('./avatar.js').catch(e => { avatar = null; throw e; }), letFaces = () => avatar;      // several megabytes with what finds the face: only for those who want one

export async function createMenu(net, { onEnter, onSave, onCancel }) {
  const characters = await (await fetch(file('characters.json'))).json(), ready = id => characters.find(c => c.id === id), sameLook = (a, b) => JSON.stringify({ ...a, face: null }) === JSON.stringify({ ...b, face: null });
  const readyOf = look => look && !look.face && characters.find(c => sameLook(c.look, look) || c.look.body === look.body)?.id;
  const form = $('form'), name = $('name'), school = $('school'); let mode = 'new';
  // what the photo has become: file, base (whose body), look, face (bytes, or null while it is the one that the server already has), busy: the promise that makes it
  let own = {}, turnNo = 0, stopBust = null, live = null;

  for (const s of schools.all) school.add(new Option(s.name.includes(s.short) ? s.name : `${s.short}, ${s.name}`, s.id));
  for (const c of characters) {
    const l = document.createElement('label'); l.className = 'tile'; const i = Object.assign(document.createElement('input'), { type: 'radio', name: 'who', value: c.id }), p = document.createElement('span'), m = Object.assign(new Image(), { src: file(`portraits/${c.id}.jpg`), alt: '', draggable: false }), t = document.createElement('span');
    p.className = 'pic'; t.className = 'cap'; t.textContent = c.name; p.append(m); l.append(i, p, t); $('tiles').append(l);
    const b = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'body', value: c.id }), w = document.createElement('span'); w.textContent = c.name; b.append(r, w); $('bodies').append(b);
  }
  $('shoot').hidden = !PHONE;
  const who = () => form.elements.who.value, err = (id, words, field) => { $(id).textContent = words || ''; field?.toggleAttribute('aria-invalid', false); if (field) words ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid'); };

  // ---- the face
  async function bust(canvas, look, face) { stopBust?.(); stopBust = live = null; const no = ++turnNo, r = await (await faces()).portrait(canvas, look, face, { near: canvas.id === 'bust' }); const stop = typeof r === 'function' ? r : () => r?.stop?.(); if (no !== turnNo) stop(); else { stopBust = stop; live = r; } }
  const still = () => { turnNo++; stopBust?.(); stopBust = live = null; };
  // what the photo does not tell, or was read wrongly out of it: put right by hand, beside the photo
  async function tuner() { const { HAIR = [], GLASSES = [] } = await faces().catch(() => ({})), h = $('hairpick'), g = $('glasspick'); if (!h.options.length) { HAIR.forEach((s, i) => s && h.add(new Option(s.name, i))); g.add(new Option('None', 0)); GLASSES.forEach((s, i) => s && g.add(new Option(s.name, i))); } const l = own.look; $('tune').hidden = !l || !h.options.length; if (!l || !h.options.length) return; h.querySelector('[data-old]')?.remove(); if (!((l.hair | 0) > 1)) { const o = new Option('As it was', l.hair | 0); o.dataset.old = 1; h.add(o, 0); } h.value = l.hair | 0; g.value = l.glasses | 0; $('hairhue').value = '#' + (l.hairC || '2a2422'); $('glasshue').value = '#' + (l.glassC || '1b1b1d'); $('glasshue').disabled = !(l.glasses | 0); const w = [.92, 1, 1.1]; $('buildpick').value = String(w.reduce((a, b) => Math.abs(b - (l.wide || 1)) < Math.abs(a - (l.wide || 1)) ? b : a)); }
  let soon = 0; function tuned() { const me = own; if (!me.look) return; me.look = { ...me.look, hair: +$('hairpick').value, hairC: $('hairhue').value.slice(1), glasses: +$('glasspick').value, glassC: $('glasshue').value.slice(1), wide: +$('buildpick').value }; $('glasshue').disabled = !me.look.glasses; clearTimeout(soon); soon = setTimeout(async () => { const face = me.face || me.kept || null; try { if (live?.set) await live.set(me.look, face); else await bust($('bust'), me.look, face); const s = (await faces()).still; if (s && own === me) thumb(await s(me.look, face)); } catch (e) { console.warn(e); } }, 60); }
  for (const i of ['hairpick', 'hairhue', 'glasspick', 'glasshue', 'buildpick']) $(i).addEventListener('input', tuned);
  function thumb(from) { const c = $('ownthumb'), g = c.getContext('2d'), k = Math.max(c.width / from.width, c.height / from.height); g.clearRect(0, 0, c.width, c.height); g.drawImage(from, (c.width - from.width * k) / 2, (c.height - from.height * k) / 2, from.width * k, from.height * k); c.hidden = false; $('ownicon').style.display = 'none'; }
  function studio() {
    const on = who() === 'own'; $('studio').hidden = !on; $('panel').classList.toggle('photo', on); $('studio').classList.toggle('empty', !own.look && !own.busy); $('panel').classList.toggle('made', on && !!(own.look || own.busy)); $('couple').classList.toggle('one', !own.photo); tuner(); $('ask').hidden = !!(own.look || own.busy);
    $('bodies').hidden = !own.file; $('consentrow').hidden = !own.file; $('pick').textContent = own.look || own.busy ? 'Another photo' : 'Choose a photo'; $('shoot').hidden = !PHONE || !!(own.look || own.busy);
    if (on) for (const r of form.elements.body.length ? form.elements.body : []) r.checked = r.value === own.base;
  }
  function make(file, base) {
    const me = own = { file, base, look: null, face: null }; $('making').hidden = false; const bar = $('making').querySelector('i'); bar.style.transform = 'scaleX(.02)'; $('makesay').textContent = 'Opening the photo'; err('whoerr', ''); still(); $('bust').getContext('2d')?.clearRect(0, 0, 1e4, 1e4);
    const seen = c => { if (own !== me || !c) return; me.photo = c; const s = $('shown'); { const g = s.getContext('2d'); g.clearRect(0, 0, s.width, s.height); g.drawImage(c, 0, 0, s.width, s.height); } $('couple').classList.remove('one'); }, progress = (a, b) => { if (own !== me) return; const f = typeof a === 'number' ? a : b, t = typeof a === 'string' ? a : typeof b === 'string' ? b : ''; if (f >= 0) bar.style.transform = `scaleX(${Math.min(1, f)})`; if (t) $('makesay').textContent = t; };
    me.busy = (async () => {
      try { const got = await (await faces()).makeAvatar(file, { body: ready(base).look.body, onProgress: progress, onFound: seen }); if (own !== me) return; Object.assign(me, { look: got.look, face: got.face, picture: got.preview }); thumb(got.preview); bust($('bust'), got.look, got.face).catch(() => $('bust').getContext('2d')?.drawImage(got.preview, 0, 0, $('bust').width, $('bust').height)); }
      catch (e) { if (own !== me) return; console.warn(e); own = {}; $('ownthumb').hidden = true; $('ownicon').style.display = ''; err('whoerr', e?.message && !/import|module|fetch/i.test(e.message) ? e.message : 'The photo could not be turned into a character here. Try another one, or pick one of the three.'); }
      finally { if (own === me || !own.file) { $('making').hidden = true; me.busy = null; studio(); } }
    })(); studio();
  }
  const take = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; form.elements.who.value = 'own'; $('consent').checked = false; make(f, own.base || ready(own.last)?.id || characters[0].id); };
  $('file').addEventListener('change', take); $('camera').addEventListener('change', take); $('pick').onclick = () => $('file').click(); $('shoot').onclick = () => $('camera').click();
  $('tiles').addEventListener('change', () => { if (who() !== 'own') own.last = who(); err('whoerr', ''); studio(); if (who() === 'own') faces().catch(() => {}); });
  $('tiles').addEventListener('click', e => { if (e.target.value === 'own' && e.detail && !own.look && !own.busy) $('file').click(); });      // by hand only: the arrow keys pass over this choice too
  $('bodies').addEventListener('change', e => { if (own.file) make(own.file, e.target.value); });
  addEventListener('dragover', e => { if (!$('door').hidden) e.preventDefault(); }); addEventListener('drop', e => { if ($('door').hidden) return; e.preventDefault(); const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f && !form.hidden) take({ target: { files: [f] } }); });

  // ---- the form
  const clean = s => s.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  school.addEventListener('change', () => { school.classList.toggle('none', !school.value); if (school.value) err('schoolerr', '', school); }); name.addEventListener('input', () => { if ($('nameerr').textContent && clean(name.value)) err('nameerr', '', name); }); $('consent').addEventListener('change', () => err('whoerr', ''));
  function check() {
    const n = clean(name.value); let first = null; const bad = (id, words, field) => { err(id, words, field); if (words) first ||= field; };
    bad('nameerr', !n ? 'Please enter your name.' : [...n].length < 2 || [...n].length > 24 ? 'A name has 2 to 24 characters.' : '', name); bad('schoolerr', school.value ? '' : 'Please choose your school. Guests choose “Visiting”.', school);
    const w = who(); let words = '', at = form.elements.who[0]; if (!w) words = 'Please choose a character.'; else if (w === 'own' && !own.look) words = 'Choose a photo first, or pick one of the three characters.', at = $('pick'); else if (w === 'own' && own.file && !$('consent').checked) words = 'Please confirm that you may use this photo.', at = $('consent');
    err('whoerr', words); if (words) first ||= at; first?.focus(); first?.scrollIntoView({ block: 'nearest' }); return first ? null : { name: n, school: school.value };
  }
  const small = () => { try { const c = document.createElement('canvas'); c.width = 132; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#23394a'; g.fillRect(0, 0, 132, 176); g.drawImage($('ownthumb'), 0, 0, 132, 176); return c.toDataURL('image/jpeg', .82); } catch { return null; } };
  function busy(on, words) { const b = $('enter'); b.disabled = on; b.textContent = words || (mode === 'new' ? 'Enter campus' : 'Save'); }
  form.addEventListener('submit', async e => {
    e.preventDefault(); err('formerr', ''); if (who() === 'own' && own.busy) { busy(true, 'Making your character'); await own.busy; busy(false); } const base = check(); if (!base) return;
    const w = who(), mine = w === 'own', what = { ...base, look: mine ? own.look : ready(w).look }; if (mine ? own.file : mode !== 'new') what.face = mine ? own.face : null;
    busy(true, mode === 'new' ? 'One moment' : 'Saving'); store.set('picture', mine ? own.file ? small() : store.get('picture') : null);
    try { if (mode === 'new') await onEnter(what); else await onSave(what); still(); } catch (e) { err('formerr', e.message || 'That did not work. Please try again.'); if (e.status === 400 && /name/i.test(e.message)) err('nameerr', '', name), name.setAttribute('aria-invalid', 'true'); } finally { busy(false); }
  });
  $('cancel').onclick = () => { still(); onCancel(); };

  // ---- what the door shows
  function fill(p) {
    name.value = p?.name || ''; school.value = schools.has(p?.school) ? p.school : ''; school.classList.toggle('none', !school.value); own = {}; $('ownthumb').hidden = true; $('ownicon').style.display = ''; $('consent').checked = false; for (const [i, f] of [['nameerr', name], ['schoolerr', school], ['whoerr'], ['formerr']]) err(i, '', f);
    if (p?.look?.face) { own = { look: p.look, face: null }; const me = own; form.elements.who.value = 'own'; const pic = store.get('picture'); if (pic) { const i = new Image(); i.onload = () => thumb(i); i.src = pic; } net.face(p).then(b => { me.kept = b; return bust($('bust'), p.look, b); }).catch(() => {}); } else form.elements.who.value = readyOf(p?.look) || (p ? characters[0].id : '');
    if (p && !own.look) own.last = who(); studio();
  }
  function show(m, p) {
    mode = m; still(); $('form').hidden = m === 'back'; $('back').hidden = m !== 'back'; $('cancel').hidden = m === 'new'; $('have').hidden = m !== 'new'; $('mast').hidden = false; busy(false); err('backsay', '');
    if (m === 'back') {
      $('backname').textContent = p.name; $('backschool').textContent = schools.short(p.school); const c = $('backface'), g = c.getContext('2d'), i = new Image(), pic = p.look?.face ? store.get('picture') : null; g.clearRect(0, 0, c.width, c.height); i.onload = () => { const k = Math.max(c.width / i.width, c.height / i.height); g.drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); };
      if (pic || !p.look?.face) i.src = pic || file(`portraits/${readyOf(p.look) || characters[0].id}.jpg`); else net.face(p).then(b => bust(c, p.look, b)).catch(() => {});
    } else fill(p);
  }
  return { show, still, get mode() { return mode; }, get empty() { return !name.value.trim() && !who() && !own.file; }, say: w => err('backsay', w), warn: w => err('formerr', w) };
}
