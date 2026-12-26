// The page: the door first, the world behind it. menu.js is the door, net.js the way to the others, hud.js what lies over the picture, day.js the settings for thumbs, touch.js the thumbs, loader.js brings the engine.
import { LOCAL, SERVER, TIERS } from './config.js';
import { loadSchools } from './schools.js';
import { createNet, store } from './net.js';
import { createMenu, faces, letFaces } from './menu.js';
import { createHud } from './hud.js';
import { createDay } from './day.js';
import { createTouch } from './touch.js';
import { choose, pick, plan, spent, start } from './start.js';

const $ = i => document.getElementById(i), body = document.body.classList, COARSE = matchMedia('(pointer:coarse)').matches, canvas = $('canvas');
const wait = ms => new Promise(r => setTimeout(r, ms));

const net = createNet(), hud = createHud(net), day = createDay(), touch = createTouch(net);
let stage = 'door', engine = null, lost = '', news = '', old = false, away = false, world = null, letIn, last = ['', 0], waiting = null;      // waiting: who could not be registered yet because the server did not answer; news, old: what loader.js says while one walks; away: I have left, and my character walks by itself

// ---- the campus is fetched while the form is being filled in
const READY = 'Everything is here';      // the words of loader.js when it only waits for the player
function fetchWorld() {
  if (world) return; if (spent()) return location.reload(); const go = new Promise(r => letIn = r);
  const say = (text, f) => { last = [text, f]; $('fetching').textContent = stage !== 'door' && stage !== 'edit' ? '' : f >= .999 || text === READY ? 'The campus is ready.' : text ? `Campus: ${text[0].toLowerCase()}${text.slice(1)}` : ''; $('loadsay').textContent = text; $('loadbar').firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, f || 0))})`; };
  world = start({ canvas, onProgress: say, go, onLost: words => { lost = words; notes(); }, onNews: (words, kind) => { news = words; old ||= kind === 'old'; day.hold(kind === 'light'); notes(); } }); choose().then(() => { $('lighter').textContent = plan.words; $('lighter').hidden = !plan.words; });
  world.catch(e => { console.warn(e); world = null; $('fetching').textContent = stage === 'door' ? e.message : ''; });
}
const possible = async () => { if (!world) { fetchWorld(); await Promise.race([world, wait(1200)]); } };      // a device that cannot draw it says so at once: nobody is registered in vain

function helpKeys() {
  const rows = COARSE ? [['Left thumb', 'walk'], ['Right thumb', 'look around'], ['Two fingers', 'camera nearer, up to first person']] : [['W A S D', 'walk'], ['Mouse', 'look around'], ['Shift', 'run'], ['Space', 'jump'], ['Wheel or C', 'camera, up to first person'], ['Tab', 'who is here'], ['Esc', 'settings']];
  $('keys').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
}

// ---- stages
function door(mode, over) { stage = over ? 'edit' : 'door'; body.toggle('at-door', !over); body.toggle('over', !!over); body.remove('loading'); body.add('quiet'); $('door').hidden = false; $('loading').hidden = true; $('panel').hidden = false; keys(); menu.show(mode, net.me || waiting || store.json('me')); $('panel').scrollTop = 0; if (over) $('name').focus(); }
async function enter() {
  if (!engine) {
    stage = 'loading'; body.add('loading'); $('loading').hidden = false; $('fetching').textContent = ''; $('loadsay').textContent = last[0]; $('loadbar').classList.add('busy'); fetchWorld(); if (!world) return; /* the page is being loaded anew */ letIn();
    try { engine = await world; } catch (e) { door(net.token && net.me && !waiting ? 'back' : menu.mode) /* whoever has just been registered is not registered again by the next try */; menu.mode === 'back' ? menu.say(e.message) : menu.warn(e.message); return; }
    crowdFor(engine.tier ?? plan.tier); const decode = async b => (await faces()).decodeFace(b); hud.start(engine); day.start(engine); touch.start(engine); if (new URLSearchParams(location.search).get('fps')) import('./fps.js').then(m => m.show(engine)); dress(); spawn(); net.attach(engine, decode); letFaces()?.then(m => m.letGo?.(), () => {});
  } else { if (away && net.token) await Promise.race([net.whoAmI().catch(() => {}), wait(2500)]); dress(); if (away || waiting || !net.here) spawn(); }
  away = false;
  stage = 'campus'; body.remove('at-door', 'loading', 'over', 'quiet'); $('door').hidden = true; $('hud').hidden = false; must = false; keys(); canvas.focus(); if (net.token) net.enter(); else register(); notes(); if (!COARSE) look();
}
const crowdFor = tier => { engine._on_crowd?.(...[[24, 3], [60, 6], [100, 8]][tier]); net.keep = [30, 60, 90][tier]; };      // how many of the others are drawn, how many of them with the full gait, how many faces are kept
function spawn() {      // where the character has walked to by itself since it was left; somebody new at the start
  const p = net.me; if (!p || ![p.x, p.y].every(Number.isFinite)) return; engine._on_clock(net.now());
  if (!fresh && !p.online && p.since && engine._on_wake) engine._on_wake(p.id, p.since, p.x, p.y, p.z, p.h || 0); else engine._on_spawn(p.x, p.y, (p.h || 0) * 180 / Math.PI); fresh = false;
}
let fresh = false, lookHint = false; function look() { if (lookHint || document.pointerLockElement) return; lookHint = true; notes(); addEventListener('mousedown', () => { lookHint = false; notes(); }, { once: true }); }      // the browser gives the mouse away only on a click
const lookSoon = () => setTimeout(() => { if (stage === 'campus' && !hud.open && !day.open && !touch.on && !COARSE) look(); }, 500);      // the engine takes the mouse back by itself after a list or a question; where the browser refuses that, a click is needed again
document.addEventListener('pointerlockerror', lookSoon); document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && lookHint) { lookHint = false; notes(); } });

// ---- what I look like
let worn = '', wornFace = null, myFace = null;      // wornFace: what the engine has, undefined: not known; myFace: the bytes, when the character was made on this device
async function dress() {
  const look = (net.me || waiting)?.look; if (!engine || !look) return; const j = JSON.stringify(look); if (j !== worn) { worn = j; engine.ccall('on_me', null, ['string'], [j]); }
  const key = myFace || look.face || null; if (key === wornFace) return; wornFace = key; if (!key) { engine._on_face(0, 0, 0); return; }
  try { const bytes = myFace || await net.face(net.me), got = await (await faces()).decodeFace(bytes); if (wornFace === key) net.giveFace(0, got); } catch (e) { console.warn(e); if (wornFace === key) wornFace = undefined; }
}

// ---- accounts
async function register() {      // a new character whose server did not answer: tried again until it does
  for (let k = 0; waiting && stage !== 'door'; k++) {
    try { await net.join(waiting); waiting = null; dress(); net.enter(); return; } catch (e) { if (e.status) { demand(e.message, 'Change', () => { door('new', true); menu.warn(e.message); }); return; } notes(); }
    await wait(Math.min(30000, 2500 * 1.5 ** k));
  }
}
const menu = await loadSchools().then(() => createMenu(net, {
  async onEnter(what) {
    await possible(); myFace = what.face || null; wornFace = undefined;
    try { await net.join(what); waiting = null; fresh = true; } catch (e) { if (e.status) throw e; waiting = what; }
    await enter();
  },
  async onSave(what) {
    if (waiting) { waiting = { ...waiting, ...what }; myFace = what.face || null; wornFace = undefined; } else { await net.change(what); if ('face' in what) { myFace = what.face; wornFace = undefined; } }
    store.set('me', JSON.stringify(waiting ? { name: waiting.name, school: waiting.school, look: waiting.look } : net.me)); if (engine && stage === 'edit') { await dress(); await enter(); } else door('back');
  },
  onCancel() { if (stage === 'edit') enter(); else door('back'); },
}));
$('reenter').onclick = () => enter(); $('backedit').onclick = () => door('edit');
const called = () => `\u2068${(net.me || store.json('me'))?.name || 'Your character'}\u2069`;      // kept apart from the words around it, whichever way it is written
$('notme').onclick = () => ask({ head: 'Somebody else?', words: `${called()} stays on campus as a character. To be ${called()} again, or to delete them later, you will need a code from a device that still knows them.`, yes: 'Forget on this device', async run() { net.forget(); myFace = null; worn = ''; door('new'); } });
$('have').onclick = () => ask({ head: 'Your character', words: 'On the device where you made it, open the list of people and choose “Use on another device”. Type the code here.', yes: 'Continue', field: true, async run(code) { await net.claim(code.replace(/[^a-z0-9]/gi, '').toUpperCase()); myFace = null; door('back'); } });
$('edit').onclick = () => { people(false); door('edit', true); };
$('logout').onclick = () => { people(false); waiting = null; away = true; net.leave(); door(net.token ? 'back' : 'new'); crowd(); };
$('pair').onclick = () => ask({ head: 'Use on another device', words: 'Open this page there, choose “I already have a character” and type this code. It works once, within ten minutes.', yes: 'Done', only: true, code: () => net.pair() });
$('erase').onclick = $('backerase').onclick = () => ask({ head: 'Delete your character?', words: `${called()} disappears from campus, with the face and everything stored about it. This cannot be undone.`, yes: 'Delete', grave: true, async run() { if (net.token) await net.erase(); waiting = null; myFace = null; worn = ''; people(false); door('new'); crowd(); } });

// ---- a question. run: what "yes" does; its words are shown when it fails
function ask({ head, words, yes, only, grave, field, code, run }) {
  const d = $('ask1'), y = $('askyes'), err = w => $('askerr').textContent = w || ''; $('askhead').textContent = head; $('askwords').textContent = words; y.textContent = yes; y.classList.toggle('grave', !!grave); y.disabled = false; $('askno').hidden = !!only; $('askno').textContent = 'Cancel'; $('askfield').hidden = !field; $('askinput').value = ''; $('askcode').hidden = true; err('');
  d.querySelector('form').onsubmit = async e => { if (e.submitter === $('askno') || !run) return; e.preventDefault(); if (field && !$('askinput').value.trim()) return err('Please type the code.'); y.disabled = true; err(''); try { await run($('askinput').value); d.close(); } catch (x) { err(x.message); } y.disabled = false; };
  d.showModal(); if (grave) $('askno').focus(); if (code) code().then(c => { $('askcode').hidden = false; $('askcode').textContent = c.replace(/^(.{4})(.{4})$/, '$1 $2'); }, e => err(e.message)); keys(); d.onclose = keys;
}

// ---- what the line at the top says. demand: a line that has to be answered before one walks on; until then the page has the keys, and the mouse is free to answer it
let tryingSince = 0, must = false;
function line(words, label, act, stop = false) { hud.note(words, label, act); if (must === stop) return; must = stop; if (stage !== 'campus') return; keys(); if (must) $('noteact').focus(); else canvas.focus(); }
const demand = (words, label, act) => line(words, label, act, true);
function notes() {
  if (stage === 'door' || stage === 'loading') return; const s = net.state; if (lost) return demand(lost, 'Load again', () => location.reload()); if (old) return line(news, 'Load again', () => location.reload());
  if (s === 'elsewhere') return demand('You went to campus in another window.', 'Come back here', () => net.enter()); if (s === 'refused') return demand('This character is no longer there.', 'Make a new one', () => { net.forget(); door('new', true); });
  if (net.full && s !== 'on') return line(net.full + ' You can walk on alone; we keep trying.');
  if (waiting || s === 'trying' && Date.now() - tryingSince > 2500) return line('The others cannot be reached at the moment. You can walk on; we keep trying.'); line(news || (lookHint ? 'Click to look around' : ''));
}
net.on('state', s => { if (s === 'trying') { tryingSince ||= Date.now(); setTimeout(notes, 2600); } else tryingSince = 0; notes(); }); net.on('me', () => { if (stage === 'campus') dress(); });

// ---- the keyboard. This listener is older than the engine's and hears everything first
function keys() { const mine = must || stage !== 'campus' || (hud.open && !glance) || day.open || $('ask1').open; engine?._on_keys(mine ? 0 : 1); if (mine) { if (document.pointerLockElement) document.exitPointerLock(); touch.letGo(); } body.toggle('quiet', mine); }
let glance = false, down = 0;
function settings(on) { if (on) people(false); day.show(on); keys(); if (!on && stage === 'campus') canvas.focus(); }
function people(on, held) { if (on) day.show(false); if (on === hud.open && !!held === glance) return; glance = !!held; hud.show(on, !held); keys(); if (on && !held) $('people').focus(); if (!on && stage === 'campus') { canvas.focus(); if (!held) lookSoon(); } }
addEventListener('keydown', e => {
  if (stage !== 'campus' || $('ask1').open) { if (e.key === 'Escape' && stage === 'edit' && !$('ask1').open) menuCancel(); if (stage !== 'loading') e.stopImmediatePropagation(); return; }
  if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (hud.open) { down = 0; people(false); } else { down = e.timeStamp; people(true, true); } return; }      // a tap opens the list, another closes it; held down it is only a glance, and one walks on meanwhile
  if (day.open) { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); settings(false); } return; }
  if (!hud.open || glance) return; e.stopImmediatePropagation();
  if (e.key === 'Escape') { e.preventDefault(); people(false); } else if (/^Arrow(Up|Down)$/.test(e.key)) { const all = [...$('people').querySelectorAll('button,summary')].filter(b => b.offsetParent), i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + all.length) % all.length].focus(); }
}, true);
addEventListener('keyup', e => { if (e.key !== 'Tab' || !down) return; const long = e.timeStamp - down > 350; down = 0; if (glance) people(!long, false); }, true);
addEventListener('blur', () => { if (glance) people(false); down = 0; });
const menuCancel = () => $('cancel').click();
$('pill').onclick = () => people(!hud.open); $('closepeople').onclick = () => people(false); $('dayopen').onclick = () => settings(!day.open); $('closeday').onclick = () => settings(false);
for (const l of ['canvas', 'touch']) $(l).addEventListener('pointerdown', () => { if (hud.open && !glance) people(false); if (day.open) settings(false); }, true);
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });      // Safari zooms the page with two fingers otherwise

// ---- how much is drawn. The world that was brought stays the one of its tier until the next visit; everything else changes at once
for (const o of [...$('detail').options]) if (o.value !== '' && !TIERS.includes(+o.value)) o.remove(); $('detail').value = store.get('tier') || ''; if ($('detail').selectedIndex < 0) $('detail').value = ''; $('detail').onchange = () => { const v = $('detail').value; pick(engine, v); if (v !== '' && engine) crowdFor(+v); $('detailsay').textContent = v === '' ? 'Chosen anew at the next visit.' : +v > plan.tier ? 'All of it at the next visit.' : ''; };

// ---- how many are there
let asked = 0; async function crowd() { if (stage !== 'door' || document.hidden) return; try { const w = await net.world(), all = w.all; $('crowd').textContent = w.online > 1 ? `${w.online.toLocaleString('en-US')} people are there now.` : w.online === 1 ? 'One person is there now.' : all === 1 ? 'One character lives there.' : all ? `${all.toLocaleString('en-US')} characters live there.` : ''; } catch { $('crowd').textContent = ''; if (asked++ < 3) setTimeout(crowd, 4000); } }
setInterval(crowd, 60000); document.addEventListener('visibilitychange', crowd);

helpKeys(); door(net.token && store.json('me') ? 'back' : 'new'); crowd();
if (net.token) net.whoAmI().then(() => { if (stage === 'door' && menu.mode !== 'edit') door('back'); }, e => { if (e.status === 401 || e.status === 404) { const was = store.json('me'); net.forget(); if (stage === 'door') { store.set('me', was && JSON.stringify({ ...was, look: { ...was.look, face: null } })); door('new'); store.set('me', null); menu.warn('That character is no longer there. You can make a new one.'); } } });
if (navigator.connection?.saveData) addEventListener('focusin', fetchWorld, { once: true }); else requestAnimationFrame(() => setTimeout(fetchWorld, 60));
if (LOCAL) Object.assign(window, { morningside: { net, hud, SERVER, get engine() { return engine; }, get stage() { return stage; } } });      // for the tests
