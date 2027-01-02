// The page: the door first, the world behind it. menu.js is the door, net.js the way to the others, hud.js what lies over the picture, day.js the settings for thumbs, touch.js the thumbs, loader.js brings the engine.
import { cooker, headCook, headBytes } from './headcook.js';
import { HEADS, LETTERS, LOCAL, SERVER, TIERS } from './config.js';
import { loadSchools } from './schools.js';
import { givesWay } from './turn.js';
import { base64, createNet, store } from './net.js';
import { createMenu, faces, letFaces } from './menu.js';
import { createHud } from './hud.js';
import { createChat } from './chat.js';
import { createMic } from './mic.js';
import { createDay } from './day.js';
import { createTouch } from './touch.js'; import { createRing } from './ring.js'; import { createPhoto } from './photo.js'; import { createSideways, free, hand, hold } from './sideways.js'; import { createMap } from './map.js'; import { createRate } from './rate.js';
import * as again from './again.js';
import { choose, less, numbers, pick, plan, report, send, spent, start } from './start.js';

const $ = i => document.getElementById(i), body = document.body.classList, COARSE = matchMedia('(pointer:coarse)').matches, canvas = $('canvas');
const wait = ms => new Promise(r => setTimeout(r, ms));
if (LETTERS) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: LETTERS }));

const photo = createPhoto({ before() { people(false); chat.show(false); if (day.open) settings(false); }, after() { if (stage === 'campus') { canvas.focus(); lookSoon(); } } });
const net = createNet(), hud = createHud(net, () => { touch.letGo(); notes(); }), day = createDay(), touch = createTouch(net), ring = createRing({ before() { people(false); chat.show(false); if (day.open) settings(false); touch.letGo(); }, after() { if (stage === 'campus') { canvas.focus(); lookSoon(); } } }), chat = createChat(net, hud, { muting: () => mic.muted(), ask: q => { people(false); ask(q); }, turned(on) { if (on) { day.show(false); people(false); } keys(); if (!on && stage === 'campus' && !$('ask1').open) { canvas.focus(); lookSoon(); } } });
const mic = createMic(net, hud, { store, say: w => chat.note(w), muted: () => chat.muted, ask: q => { people(false); ask(q); }, here: held => stage === 'campus' && !broken && !(held && (hud.sheet || document.body.classList.contains('quiet'))) });
const side = createSideways({ now: () => stage, turned() { keys(); if (side.on || stage !== 'campus') return; if (must) $('noteact').focus(); else if (!body.contains('quiet')) canvas.focus(); } });
const rate = createRate({ turned: () => notes() });
givesWay();      // before anything asks for a picture
let stage = 'door', engine = null, broken = null, news = '', old = false, away = false, world = null, letIn, last = ['', 0], waiting = null, unfit = null;      // unfit: what keeps this browser from drawing the campus at all, in words for the player; broken: the graphics card or the memory gave out, and the world is no longer there; waiting: who could not be registered yet because the server did not answer; news, old: what loader.js says while one walks; away: I have left, and my character walks by itself

// ---- the campus is fetched while the form is being filled in
const READY = 'Everything is here';      // the words of loader.js when it only waits for the player
function fetchWorld() {
  if (world || spent()) return; unfit = null; const go = new Promise(r => letIn = r);
  const say = (text, f) => { last = [text, f]; $('fetching').textContent = stage !== 'door' && stage !== 'edit' ? '' : f >= .999 || text === READY ? 'The campus is ready.' : text ? `Campus: ${text[0].toLowerCase()}${text.slice(1)}` : ''; $('loadsay').textContent = text; $('loadbar').firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, f || 0))})`; };
  world = start({ canvas, onProgress: say, go, quiet: () => !!menu.own.busy, onLost: afresh, onNews: (words, kind) => { news = words; old ||= kind === 'old'; day.hold(kind === 'light'); notes(); } }); choose().then(() => { $('lighter').textContent = again.came?.enter ? '' : plan.words; $('lighter').hidden = !$('lighter').textContent; });
  world.catch(e => { console.warn(e); world = null; if (less(e)) broken = e; if (e.unfit) { unfit = e.message; cannot(); } if (stage !== 'door') return void ($('fetching').textContent = ''); const again1 = less(e) && again.may(); reportable(!again1); $('fetching').textContent = again1 ? 'Loading with slightly less detail.' : unfit ? '' : e.message; if (less(e) && !typed()) afresh(e); });
}
const possible = async () => { if (!world && !spent()) { fetchWorld(); await Promise.race([world.catch(e => { if (!less(e)) throw e; }), wait(1200)]); } };      // a device that cannot draw it says so at once: nobody is registered in vain. But where memory gave out, enter() begins again by itself, and those words do not belong on the form
const cannot = () => { if (unfit && stage === 'door') menu.mode === 'back' ? menu.say(unfit) : menu.warn(unfit); };      // said where the player looks, before anything is filled in; the line below the form is out of sight in a low window
const typed = () => $('ask1').open || !(menu.mode === 'back' || menu.mode === 'new' && menu.empty);      // does the door hold something that would be lost with the page?

// ---- the graphics card has let go, or memory has run out (start.js has written it down, and the next start asks for less): the page begins again by itself and goes on where it was, at most twice in half an hour (again.js), then it says what helps
const WHY = { lost: 'The graphics card stopped. Reloading with slightly less detail.', card: 'Graphics memory is low. Reloading with slightly less detail.', memory: 'Memory is low. Reloading with slightly less detail.' };
const packed = () => waiting && { ...waiting, face: waiting.face && base64(waiting.face) };
async function afresh(e, byHand) {
  broken = e; if (stage === 'edit') return; /* enter() comes back to it */ if (stage === 'campus') { keys(); notes(); } const here = engine && !away && net.here; while (document.hidden) await new Promise(r => document.addEventListener('visibilitychange', r, { once: true }));      // a page that nobody sees may lie as it is
  const state = { why: e.why, words: e.away ? 'The graphics card stopped while you were away. Reloading the campus.' : WHY[e.why], enter: stage !== 'door', fresh: fresh && !here, place: here ? { x: here.x, y: here.y, h: here.heading } : engine ? null : again.came?.place, waiting: packed() };
  if ((byHand || again.may()) && again.go(state, byHand)) return; stopped(e);
}
function stopped(e) {
  const memory = e.why === 'memory'; stage = 'stopped'; body.add('at-door', 'quiet', 'stopped'); body.remove('loading', 'over'); chat.show(false); $('hud').hidden = $('tags').hidden = true; $('door').hidden = false; $('loading').hidden = true; keys(); net.leave();
  $('stoppedhead').textContent = e.why === 'lost' ? hand ? `Your ${hand} stopped drawing the campus` : 'Your graphics card stopped responding' : 'Not enough free memory'; $('stoppedsay').textContent = memory || hand && e.why !== 'lost' ? 'The campus needs more memory than this device has free right now.' : e.why === 'lost' ? `${hand ? 'It' : 'The graphics card'} stopped several times. This usually means it is low on memory.` : 'The campus needs more graphics memory than is free right now.';
  $('stoppedhelp').textContent = hand ? 'Close other apps and browser tabs, then try again.' : memory ? 'Close other programs, windows and tabs, then try again.' : 'Close anything else that uses the graphics card, such as games, video, 3D or AI programs and other browser windows, then try again.'; reportable(true); $('panel').scrollTop = 0; $('tryagain').focus();
}
$('tryagain').onclick = () => { $('tryagain').disabled = true; stage = 'loading'; afresh(broken, true); };
// "Send what went wrong": what is sent can be read before
function reportable(on) { on = on && again.faults().length > 0; $('report').hidden = !on; if (!on) return; const what = report(); $('reportwhat').textContent = JSON.stringify(what, null, 1).replace(/\n\s+(?=[\d.\]])/g, ' '); $('reportsend').hidden = $('reportall').hidden = false; $('reportsend').disabled = false; $('reportsay').textContent = 'The report contains the error message, the loading stage and time, the detail level, and the names of your graphics card, browser and system. It does not contain your name or character.'; }
$('reportsend').onclick = async () => { $('reportsend').disabled = true; $('reportsay').textContent = 'Sending.'; try { await send(report()); again.sent(); $('reportsend').hidden = $('reportall').hidden = true; $('reportsay').textContent = 'Report sent. Thank you.'; } catch (e) { $('reportsend').disabled = false; $('reportsay').textContent = e.message; } };

function helpKeys() {
  const rows = COARSE ? [['Left thumb', 'Move'], ['Right thumb', 'Look around'], ['Pinch', 'Change camera distance'], ['Hand button', 'Gestures'], ['Phone button', 'Take a photo'], ['Map button', 'Map and fast travel'], ['Eye button', 'Hide interface']] : [['W A S D', 'Move'], ['Mouse', 'Look around'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Interact, sit down'], ['Hold G', 'Gestures'], ['I', 'Wave'], ['0', 'Phone camera'], ['/', 'Chat'], ['V', 'Talk, once voice is on'], ['C or wheel', 'Camera distance'], ['Right mouse', 'Zoom'], ['M', 'Map and fast travel'], ['T', 'Time and weather'], ['Tab', 'People'], ['J', 'Hide interface'], ['Esc', 'Menu and settings']];
  $('keys').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
}

// ---- stages
function door(mode, over) { chat.show(false); if (!over) { free(); $('hud').hidden = true; hud.clear(false); } stage = over ? 'edit' : 'door'; body.toggle('at-door', !over); body.toggle('over', !!over); body.remove('loading'); body.add('quiet'); $('door').hidden = false; $('loading').hidden = true; $('panel').hidden = false; keys(); menu.show(mode, net.me || waiting || store.json('me')); $('panel').scrollTop = 0; if (over) $('name').focus(); else if (document.activeElement === canvas) $(mode === 'back' ? 'reenter' : 'name').focus(); /* whoever has left: the world is out of sight */ cannot(); }
function onTheWay(words) { stage = 'loading'; body.add('at-door', 'loading'); body.remove('over'); $('door').hidden = $('loading').hidden = false; $('fetching').textContent = ''; reportable(false); $('calm').textContent = words || ''; $('calm').hidden = !words; $('loadsay').textContent = last[0]; $('loadbar').classList.add('busy'); side.look(); }
async function enter() {
  if (broken || !engine) onTheWay(broken ? WHY[broken.why] : again.came?.words); if (broken) return afresh(broken);
  if (!engine) {
    if (spent()) return again.go({ enter: true, fresh, waiting: packed() }, true); /* something else went wrong after the card had been given some of the world: that needs the page anew */ fetchWorld(); letIn();
    try { engine = await world; chat.start(engine); } catch (e) { if (less(e)) return afresh(e); reportable(true); door(net.token && net.me && !waiting ? 'back' : menu.mode) /* whoever has just been registered is not registered again by the next try */; menu.mode === 'back' ? menu.say(e.message) : menu.warn(e.message); return; }
    crowdFor(engine.tier ?? plan.tier); if (HEADS) headCook(engine); else console.info('Heads made from photographs are switched off in this page (heads=0 in the address, or built with --no-heads): their owners are shown by their look.'); hud.start(engine); mic.start(engine); day.start(engine); touch.start(engine); ring.start(engine); photo.start(engine); map.start(engine); rate.start(engine); if (new URLSearchParams(location.search).get('fps')) import('./fps.js').then(m => m.show(engine)); dress(); spawn(); net.attach(engine, decode); letFaces()?.then(m => m.letGo?.(), () => {});
  } else { if (away && net.token) await Promise.race([net.whoAmI().catch(() => {}), wait(2500)]); dress(); if (away || waiting || !net.here) spawn(); }
  away = false;
  stage = 'campus'; body.remove('at-door', 'loading', 'over', 'quiet'); $('door').hidden = true; $('hud').hidden = false; must = false; rate.arrive(); keys(); canvas.focus(); if (net.token) net.enter(); else register(); notes(); if (!COARSE) look(); if (!history.state?.campus) history.pushState({ campus: true }, '');
}
// The browser's Back: it closes what lies over the campus, and then leads to the door, from which one is back at once. Without this a slip of the thumb would throw the whole campus away
addEventListener('popstate', () => {
  if (backing) { backing = false; if (stage === 'campus') history.pushState({ campus: true }, ''); return; } if (stage !== 'campus' && stage !== 'edit' || history.state?.campus) return; const over = stage === 'edit' || $('ask1').open || hud.open || day.open || chat.open || map.on; if (!over) return $('logout').click();
  history.pushState({ campus: true }, ''); if (stage === 'edit') return menuCancel(); if ($('ask1').open) return $('ask1').close(); map.close(); people(false); settings(false); chat.show(false);
});
const crowdFor = tier => { engine._on_crowd?.(...[[24, 3], [60, 6], [100, 8]][tier]); net.keep = [30, 60, 90][tier]; };      // how many of the others are drawn, how many of them with the full gait, how many faces are kept
function spawn() {      // where the character has walked to by itself since it was left; somebody new at the start; and where one stood when the page began again by itself
  const p = net.me, was = again.came?.place; if (was && [was.x, was.y].every(Number.isFinite)) { again.came.place = null; engine._on_clock(net.now()); engine._on_spawn(was.x, was.y, (was.h || 0) * 180 / Math.PI); fresh = false; return; } if (!p || ![p.x, p.y].every(Number.isFinite)) return; engine._on_clock(net.now());
  if (!fresh && !p.online && p.since && engine._on_wake) engine._on_wake(p.id, p.since, p.x, p.y, p.z, p.h || 0); else engine._on_spawn(p.x, p.y, (p.h || 0) * 180 / Math.PI); fresh = false;
}
let fresh = false, lookHint = false; function look() { if (lookHint || document.pointerLockElement || refused === 'known') return; lookHint = true; notes(); addEventListener('mousedown', () => { lookHint = false; notes(); }, { once: true }); }      // the browser gives the mouse away only on a click
const map = createMap({ thumbs: () => touch.on, before() { ring.close(); people(false); chat.show(false); if (day.open) settings(false); touch.letGo(); }, after() { if (stage === 'campus') canvas.focus(); } });
const lookSoon = () => setTimeout(() => { if (stage === 'campus' && !hud.sheet && !hud.open && !day.open && !chat.open && !touch.on && !ring.on && !COARSE) look(); }, 500);      // the engine takes the mouse back by itself after a list or a question; where the browser refuses that, a click is needed again
// A browser may refuse the mouse for good (some do inside another page). The view then turns while the button is held (onMouse in src/main.cpp), and that is said until it has been done once. Within a second or so after Esc every browser refuses: then the next click is enough
let refused = false, freed = -1e9, press = null; const REST = 1500, denied = () => { if (press && performance.now() - press.t < 1000 && press.t - freed > REST) refused ||= true; lookSoon(); }, ask4 = canvas.requestPointerLock;
if (ask4) canvas.requestPointerLock = (...how) => ask4.apply(canvas, how)?.catch?.(denied);      // the engine's own calls (GLFW) leave the promise alone
document.addEventListener('pointerlockerror', denied); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { freed = performance.now(); return; } refused = false; if (lookHint) { lookHint = false; notes(); } });
canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; press = { t: performance.now(), x: e.clientX, y: e.clientY }; if (refused) canvas.setPointerCapture(e.pointerId); /* or the engine never hears that the button was let go over something else */ }, true);
canvas.addEventListener('pointermove', e => { if (refused && refused !== 'known' && e.buttons & 1 && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 30) { refused = 'known'; lookHint = false; notes(); } });

// ---- what I look like
let worn = '', wornFace = null, myFace = null;      // wornFace: what the engine has, undefined: not known; myFace: the bytes, when the character was made on this device
// Beside a new head goes its light copy (docs/OWNHEADS.md), 40 KB instead of 300, for all who are more than some metres off. It is made here, on the device, in a tenth of a second; where that does not work or takes long the head goes alone
const withLite = async what => { if (!('face' in what)) return what; let lite = null; if (HEADS && what.face && headBytes(what.face)) lite = await Promise.race([cooker().lite(what.face), wait(3000)]).catch(e => { console.warn('no light head:', e.message); return null; }) || null; return { ...what, lite }; };
const decode = async b => { const h = headBytes(b); if (h && !HEADS) throw new Error('whole heads are switched off'); return h || (await faces()).decodeFace(b); };      // the engine reads a whole head by itself; where they are off its owner is shown by their look
async function dress() {
  const look = (net.me || waiting)?.look; if (!engine || !look) return; const j = JSON.stringify(look); if (j !== worn) { worn = j; engine.ccall('on_me', null, ['string'], [j]); }
  const key = myFace || look.face || null; if (key === wornFace) return; wornFace = key; if (!key) { engine._on_face(0, 0, 0); engine._on_head?.(0, 0, 0); return; }
  try { const bytes = myFace || await net.face(net.me), got = await decode(bytes); if (wornFace === key) net.giveFace(0, got); } catch (e) { console.warn(e); if (wornFace === key) wornFace = undefined; }
}

// ---- accounts
let closed = '';      // what the server says while it takes nobody in: it is there, so nothing is said of a lost connection
async function register() {      // a new character whose server did not answer: tried again until it does
  for (let k = 0; waiting && stage !== 'door'; k++) {
    let rest = 0; try { await net.join(waiting); waiting = null; closed = ''; dress(); net.enter(); notes(); return; } catch (e) { closed = e.told || ''; rest = e.told ? Math.min(120, e.after || 0) * (1000 + Math.random() * 500) : 0; if (e.status && e.status !== 429) { demand(e.message, 'Change', () => { door('new', true); menu.warn(e.message); }); return; } notes(); }
    await wait(Math.max(rest, Math.min(30000, 2500 * 1.5 ** k)));
  }
}
const menu = await loadSchools().then(() => createMenu(net, {
  async onEnter(what) {
    await possible(); hold(); what = await withLite(what); myFace = what.face || null; wornFace = undefined;
    try { await net.join(what); waiting = null; fresh = true; } catch (e) { if (e.status) { free(); throw e; } waiting = what; }
    await enter();
  },
  async onSave(what) {
    what = await withLite(what);
    if (waiting) { waiting = { ...waiting, ...what }; myFace = what.face || null; wornFace = undefined; } else { await net.change(what); if ('face' in what) { myFace = what.face; wornFace = undefined; } }
    store.set('me', JSON.stringify(waiting ? { name: waiting.name, school: waiting.school, look: waiting.look } : net.me)); if (engine && stage === 'edit') { if (!broken) await dress(); await enter(); } else door('back');
  },
  onCancel() { if (stage === 'edit') enter(); else door('back'); },
}));
$('reenter').onclick = () => { hold(); enter(); }; $('backedit').onclick = () => door('edit');
let backing = false; const goBack = () => { if (history.state?.campus) { backing = true; history.back(); } };      // takes back the entry that enter() has made
const called = () => `\u2068${(net.me || store.json('me'))?.name || 'Your character'}\u2069`;      // kept apart from the words around it, whichever way it is written
$('notme').onclick = () => ask({ head: 'Use a different character?', words: `${called()} will stay on campus. To use or delete this character later, you will need a code from another device that is signed in to it.`, yes: 'Remove from this device', async run() { net.forget(); myFace = null; worn = ''; door('new'); } });
$('have').onclick = () => ask({ head: 'Your character', words: 'On your other device, open the People list and choose “Use on another device.” Then enter the code here.', yes: 'Continue', field: true, async run(code) { await net.claim(code.replace(/[^a-z0-9]/gi, '').toUpperCase()); myFace = null; door('back'); } });
$('edit').onclick = () => { people(false); door('edit', true); };
$('logout').onclick = () => { goBack(); people(false); waiting = null; away = true; net.leave(); door(net.token ? 'back' : 'new'); crowd(); };
$('pair').onclick = () => ask({ head: 'Use on another device', words: 'On the other device, open this page, choose “I already have a character” and enter this code. It works once and expires in ten minutes.', yes: 'Done', only: true, code: () => net.pair() });
$('erase').onclick = $('backerase').onclick = () => ask({ head: 'Delete your character?', words: `${called()} and everything stored about them, including the face, will be deleted. If someone has reported this character, that report is kept for up to 30 days. This cannot be undone.`, yes: 'Delete', grave: true, async run() { if (net.token) await net.erase(); waiting = null; myFace = null; worn = ''; people(false); goBack(); door('new'); crowd(); } });

// ---- a question. run: what "yes" does; its words are shown when it fails
function ask({ head, words, yes, only, grave, field, code, pick, run }) {      // pick: [[value, words], ...], of which one is chosen
  const d = $('ask1'), y = $('askyes'), err = w => $('askerr').textContent = w || ''; $('askhead').textContent = head; $('askwords').textContent = words; y.textContent = yes; y.classList.toggle('grave', !!grave); y.disabled = false; $('askno').hidden = !!only; $('askno').textContent = 'Cancel'; $('askfield').hidden = !field; $('askinput').value = ''; $('askcode').hidden = true; err(''); $('askpick').hidden = !pick; $('askpick').replaceChildren(...(pick || []).map(([v, w], i) => { const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'pick', value: v, checked: !i }); l.append(r, ' ' + w); return l; }));
  d.querySelector('form').onsubmit = async e => { if (e.submitter === $('askno') || !run) return; e.preventDefault(); if (field && !$('askinput').value.trim()) return err('Enter the code.'); y.disabled = true; err(''); try { await run(pick ? $('askpick').querySelector(':checked').value : $('askinput').value); d.close(); } catch (x) { err(x.message); } y.disabled = false; };
  d.showModal(); if (grave) $('askno').focus(); if (code) code().then(c => { $('askcode').hidden = false; $('askcode').textContent = c.replace(/^(.{4})(.{4})$/, '$1 $2'); }, e => err(e.message)); keys(); d.onclose = keys;
}

// ---- what the line at the top says. demand: a line that has to be answered before one walks on; until then the page has the keys, and the mouse is free to answer it
let tryingSince = 0, must = false, making = false;
function line(words, label, act, stop = false, loud = stop, no) { hud.note(words, label, act, no); $('note').classList.toggle('loud', loud); /* to be seen with the interface hidden too */ if (must === stop) return; must = stop; if (stage !== 'campus') return; keys(); if (must) $('noteact').focus(); else canvas.focus(); }
const demand = (words, label, act) => line(words, label, act, true);
function notes() {
  if (stage === 'door' || stage === 'loading' || stage === 'stopped') return; const s = net.state; if (broken) return line('Reloading the campus.', '', null, false, true); if (making) return line('Preparing the graphics. This can take a minute.', '', null, false, true); if (old) return line(news, 'Load again', () => location.reload());
  if (s === 'elsewhere') return demand('You entered campus in another window.', 'Use this window', () => net.enter()); if (s === 'refused') return demand('This character no longer exists.', 'Make a new one', () => { net.forget(); door('new', true); });
  if (net.full && s !== 'on') return line('The campus is full right now. You are walking alone, and will join the others as soon as there is a place.'); if (waiting && closed) return line(closed);
  const since = s === 'trying' ? Date.now() - tryingSince : 0; if (waiting || since > (net.lost ? 2500 : 30000)) return line('Connection lost. You can keep exploring while we try to reconnect.', '', null, false, true); if (since > 5000) return line('Connecting to other people…'); /* the first try, which has not failed: a slow machine takes a while */ if (rate.says && !hud.sheet) return line(rate.says, 'Open settings', graphics, false, false, () => { rate.never(); canvas.focus(); lookSoon(); }); line(news || (lookHint && !hud.sheet ? refused ? 'Hold the mouse button and move to look around' : 'Click to look around' : ''));
}
net.on('state', s => { if (s === 'trying') { tryingSince ||= Date.now(); for (const t of [2600, 5100, 30100]) setTimeout(notes, t); } else tryingSince = 0; notes(); }); net.on('me', () => { if (stage === 'campus') dress(); });

// ---- the keyboard. This listener is older than the engine's and hears everything first
function keys() { const mine = side.look() || must || broken || stage !== 'campus' || (hud.open && !glance) || day.open || chat.open || $('ask1').open; engine?._on_keys(mine ? 0 : 1); if (mine) { if (document.pointerLockElement) document.exitPointerLock(); touch.letGo(); } body.toggle('quiet', mine); mine ? mic.rest() : mic.show(); }
let glance = false, down = 0; const writing = () => !!engine && engine.HEAPF32[(engine._on_state() >>> 2) + 11] > .5;
function settings(on) { if (on) { people(false); chat.show(false); } day.show(on); keys(); if (!on && stage === 'campus') canvas.focus(); }
function people(on, held) { if (hud.sheet) on = held = false; /* one thing at a time: not over the menu or the map */ if (on) { day.show(false); chat.show(false); } if (on === hud.open && !!held === glance) return; glance = !!held; hud.show(on, !held); keys(); if (on && !held) rate.says ? rate.help() : $('people').focus(); if (!on && stage === 'campus') { canvas.focus(); if (!held) lookSoon(); } }
addEventListener('keydown', e => {
  if (stage !== 'campus' || side.on || $('ask1').open) { if (stage !== 'loading' && e.target.closest?.('[data-keys]')) e.target.dispatchEvent(new CustomEvent('key', { detail: e, bubbles: true })); /* what stands at the door and listens itself: the head that can be turned */ if (e.key === 'Escape' && stage === 'edit' && !$('ask1').open) menuCancel(); if (stage !== 'loading') e.stopImmediatePropagation(); return; }
  if (chat.open) { e.stopImmediatePropagation(); chat.key(e); return; }      // whoever types does not walk
  if (writing()) return;      // the note of a flag has the keys, Tab and Esc too
  if (((e.metaKey || e.ctrlKey) && !/^(Meta|Control|Shift|Alt)$/.test(e.key)) || (e.altKey && /^(Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(e.code))) { e.stopImmediatePropagation(); return; }      // the browser's own: larger and smaller, load again, the address. In the engine the same letters change how much is drawn, or stop holding the frame rate
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && !must && !broken && !hud.sheet) { down = 0; chat.show(true, true); } return; }      // Firefox would search the page; and where "/" is Shift and 7 the engine would point
  if (e.key === 'Enter' && !e.repeat && !e.altKey && !must && !broken && !hud.sheet && !hud.open && !day.open && !document.activeElement?.closest?.('button,a,select,input,summary') && net.talks) { e.preventDefault(); e.stopImmediatePropagation(); chat.show(true); return; }
  if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (hud.open) { down = 0; people(false); } else { down = e.timeStamp; people(true, true); } return; }      // a tap opens the list, another closes it; held down it is only a glance, and one walks on meanwhile
  if (e.code === 'KeyV' && !e.altKey && !must && !broken && !hud.sheet && !day.open && (!hud.open || glance)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) mic.key(true); return; }
  if (day.open) { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); settings(false); } return; }
  if (!hud.open || glance) return; e.stopImmediatePropagation();
  if (e.key === 'Escape') { e.preventDefault(); people(false); } else if (/^Arrow(Up|Down)$/.test(e.key)) { const all = [...$('people').querySelectorAll('button,summary,input,select')].filter(b => b.offsetParent && !b.closest('.acts') && !b.matches('.more')), i = all.indexOf(document.activeElement?.closest('li')?.querySelector('.who') || document.activeElement); e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + all.length) % all.length].focus(); }
  else if (/^Arrow(Left|Right)$/.test(e.key)) { const all = [...document.activeElement?.closest?.('#people li')?.querySelectorAll('button') || []], i = all.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1); if (all[i]) { e.preventDefault(); all[i].focus(); } }      // along one row: message, more, mute, report
}, true);
addEventListener('keyup', e => { if (e.code === 'KeyV') mic.key(false); }, true);
addEventListener('keyup', e => { if (e.key !== 'Tab' || !down) return; const long = e.timeStamp - down > 350; down = 0; if (glance) people(!long, false); }, true);
addEventListener('blur', () => { if (glance) people(false); down = 0; });
const menuCancel = () => $('cancel').click();
const graphics = () => { people(true); rate.help(); }; $('rate').onclick = graphics;
$('pill').onclick = () => people(!hud.open); $('closepeople').onclick = () => people(false); $('dayopen').onclick = () => settings(!day.open); $('closeday').onclick = () => settings(false);
$('clearopen').onclick = () => { people(false); chat.show(false); if (day.open) settings(false); hud.clear(); canvas.focus(); lookSoon(); };
for (const l of ['canvas', 'touch']) $(l).addEventListener('pointerdown', () => { if (hud.open && !glance) people(false); if (day.open) settings(false); if (chat.open) chat.show(false); }, true);
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });      // Safari zooms the page with two fingers otherwise

// Another level wants other programs, and nothing is drawn until they are made: on Windows that can take a minute, and looked like a crash
let settling = 0; function settle() { let last = -1, n = 0; clearInterval(settling); settling = setInterval(() => { const f = numbers(engine)?.frames ?? n, was = making; making = f === last; last = f; if (!making && ++n > 4) clearInterval(settling); if (making !== was) notes(); }, 1000); }
// ---- how much is drawn. The world that was brought stays the one of its tier until the next visit; everything else changes at once
for (const o of [...$('detail').options]) if (o.value !== '' && !TIERS.includes(+o.value)) o.remove(); $('detail').value = store.get('tier') || ''; if ($('detail').selectedIndex < 0) $('detail').value = ''; $('detail').onchange = () => { const v = $('detail').value; pick(engine, v); if (v !== '' && engine) { crowdFor(+v); settle(); } $('detailsay').textContent = v === '' ? 'Applies on your next visit.' : +v > plan.tier ? 'Full detail on your next visit.' : ''; };

// ---- how many are there
let asked = 0; async function crowd() { if (stage !== 'door' || document.hidden) return; try { const w = await net.world(), all = w.all; $('crowd').textContent = w.online > 1 ? `${w.online.toLocaleString('en-US')} people are on campus now.` : w.online === 1 ? 'One person is on campus now.' : all === 1 ? 'One character lives there.' : all ? `${all.toLocaleString('en-US')} characters live there.` : ''; } catch { $('crowd').textContent = ''; if (asked++ < 3) setTimeout(crowd, 4000); } }
setInterval(crowd, 60000); document.addEventListener('visibilitychange', crowd);

helpKeys(); door(net.token && store.json('me') ? 'back' : 'new'); crowd();
if (again.came?.enter && (net.token || again.came.waiting)) {      // the page has begun again by itself, and nobody has to do anything
  const w = again.came.waiting; fresh = !!again.came.fresh; if (w) { waiting = { ...w, face: w.face ? Uint8Array.from(atob(w.face), c => c.charCodeAt(0)) : null }; myFace = waiting.face; wornFace = undefined; }
  onTheWay(again.came.words); if (net.token) await Promise.race([net.whoAmI().catch(() => {}), wait(2500)]); enter();
} else if (net.token) net.whoAmI().then(() => { if (stage === 'door' && menu.mode !== 'edit') door('back'); }, e => { if (e.status === 401 || e.status === 404) { const was = store.json('me'); net.forget(); if (stage === 'door') { store.set('me', was && JSON.stringify({ ...was, look: { ...was.look, face: null } })); door('new'); store.set('me', null); menu.warn('That character is no longer there. You can make a new one.'); } } });
if (navigator.connection?.saveData) addEventListener('focusin', fetchWorld, { once: true }); else requestAnimationFrame(() => setTimeout(fetchWorld, 60));
if (LOCAL) Object.assign(window, { morningside: { net, hud, menu, chat, mic, SERVER, get engine() { return engine; }, get stage() { return stage; } } });      // for the tests
