// How the engine is started on this device, for the page (app.js) and for "Test this device" (check.js): which detail, what went wrong the last time, and an eye on how it runs.
import * as tries from './tries.js';
import * as again from './again.js';
import { SERVER, TIERS } from './config.js';
const ask = new URLSearchParams(location.search), kept = () => { try { return localStorage.getItem('morningside.tier'); } catch { return null; } };
export const plan = { tier: 1, share: 1, gpu: '', speed: null, hand: false, words: '', phone: 0 /* 1 a telephone or tablet, 2 a quick telephone, 3 a quick tablet: loader.js */ };      // what it was started with; words: a line for the player when less is drawn than last time
let choosing = null, dead = false;

// ?tier= and the choice in the settings go before everything else, then what ran well the last time, then the trial. Nothing goes over what has failed here.
export function choose() {
  return choosing ||= (async () => {
    const T = await import('./tier.js'), fell = await tries.fallen(), guess = T.guessTier() || { tier: matchMedia('(pointer:coarse)').matches ? 0 : 1, most: 0, renderer: 'unknown' }, hand = ask.get('tier') || kept(); let want = null; if (guess.tablet) guess.tier = guess.most = 0; /* the world of the telephones with more pixels: what the memory of a tablet holds nobody knows yet */ if (ask.has('check') && !guess.soft) plan.speed = await T.trial();      // the test tells it in any case
    if (hand !== null && hand !== '') want = { tier: hand | 0, share: 1 }; else if (!(want = tries.good(guess.renderer))) { plan.speed ||= guess.soft ? null : await T.trial(); want = T.decide(guess, plan.speed, { width: innerWidth, height: innerHeight, ratio: devicePixelRatio || 1 }, TIERS); }
    const screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio || 1 }; plan.phone = !(guess.phone || guess.tablet) ? 0 : ask.has('fine') ? ask.get('fine') === '1' ? guess.tablet ? 3 : 2 : 1 : !tries.low() && (want.fine ?? T.quick(plan.speed, screen, guess.tablet)) ? guess.tablet ? 3 : 2 : 1;
    want.tier = Math.max(TIERS[0], Math.min(TIERS.at(-1), want.tier)); const low = tries.low(); Object.assign(plan, tries.capped(want), { gpu: guess.renderer, hand: !!hand });
    if (fell || low?.told === false) { tries.told(); plan.words = low?.deaths > 2 ? 'The campus has stopped on this device several times. Closing other programs, tabs and apps that use much memory can help.' : 'The campus was a bit much for this device last time, so it now comes with a little less detail.'; }
    return plan;
  })();
}

// -> the engine's module. Once the graphics card has held some of the world a second start needs the page anew: `spent` says so. What it throws, and what onLost is given later on, has a message for the player and in `why` the kind of trouble (loader.js)
export const spent = () => dead;
export const less = e => ['lost', 'card', 'memory'].includes(e?.why);      // would it be another thing with less detail?
export async function start({ canvas, go, onProgress, onLost, onNews }) {
  const [{ boot, told }] = await Promise.all([import('./loader.js'), choose()]); let far = 'start'; tries.begin({ tier: plan.tier, share: plan.share }); tries.running(plan); const t0 = performance.now();
  const failed = e => {      // written down for the next start, and for "Send what went wrong"
    e = told(e); e.away = document.hidden; if (less(e)) dead = true; if (e.why === 'lost') tries.lost(); else if (less(e)) tries.down(plan);
    again.note({ words: clean(e.raw || e.message, 200), stage: far, tier: plan.tier, share: plan.share, took: Math.round((performance.now() - t0) / 100) / 10 }); tries.end(); return e;
  };
  try {
    const engine = await boot({ canvas, tier: plan.tier, share: plan.share, phone: plan.phone, go, onProgress, onNews, onStage(name) { tries.stage(far = name); }, onLost(e) { dead = true; onLost?.(failed(e)); } });
    tries.stage(far = 'walk'); engine.loadSeconds = (performance.now() - t0) / 1000; watch(engine); return engine;
  } catch (e) { if (!['start', 'download'].includes(far)) dead = true; throw failed(e); }
}

// ---- "Send what went wrong": what the server is told, and only when the player presses the button. It must be exactly this (server/src/check.js)
export const clean = (s, most = 160) => String(s).replace(/\b(https?|blob|file):\S+/g, 'address').replace(/[^\x20-\x7e]/g, '?').slice(0, most) || 'unknown';
export function report() { return { v: 1, gpu: clean(plan.gpu), browser: browserKind(), faults: again.faults() }; }
export async function send(what) {      // -> nothing; throws words for the player
  const r = await fetch(SERVER + 'api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what) }).catch(() => { throw Error('The server cannot be reached at the moment. Please try again later.'); }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'The server did not take it. Please try again later.'), { status: r.status });
}
// What a browser calls itself, cut down to its family, its version and the kind of system
export function browserKind(ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1) {
  const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || /Macintosh/.test(ua) && touch ? 'iPad' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'other';
  for (const [name, find] of [['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Edge', /Edg(?:A|iOS)?\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[.\d]* .*Safari/]]) { const m = find.exec(ua); if (m) return `${name} ${Math.min(999, +m[1])} on ${os}`; } return `Other 0 on ${os}`;
}

// What the engine says of itself (docs/ONLINE.md); null from an engine without it
export function numbers(engine) { const p = engine._web_numbers?.() >>> 2; if (!p) return null; const h = engine.HEAPF32; return { frames: h[p], tier: h[p + 1], shown: [h[p + 2], h[p + 3]], drawn: [h[p + 4], h[p + 5]], share: h[p + 6], work: h[p + 7], goal: h[p + 8], triangles: h[p + 9], draws: h[p + 10], ms: h[p + 11] }; }
// Twenty seconds in sight: it holds. From then on what it has settled at is remembered for the next visit; two minutes in which it could only just keep up, and the next visit has one tier less.
function watch(engine) {
  let seconds = 0, hard = 0; setInterval(() => {
    if (document.hidden || dead) return; if (++seconds !== 20 && (seconds < 20 || seconds % 30)) return; const n = numbers(engine), tier = n?.tier ?? plan.tier; if (seconds > 20) hard = n && (n.work > 1 || n.goal < (plan.phone ? 30 : 60)) ? hard + 1 : 0;
    const fine = plan.phone > 1; tries.well(hard > 3 && tier > TIERS[0] && !plan.hand ? { tier: tier - 1, share: 1, fine } : { tier, share: Math.max(.5, Math.round((n?.share ?? plan.share) * 100) / 100), fine }, plan.gpu);
  }, 1000);
}
export function pick(engine, value) {      // by hand, in the settings: '' for automatic
  try { value === '' ? localStorage.removeItem('morningside.tier') : localStorage.setItem('morningside.tier', value); } catch { /* it is only not remembered */ } tries.picked(); plan.hand = value !== ''; if (value !== '' && engine) engine._web_tier?.(+value); }
