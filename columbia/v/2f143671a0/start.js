// How the engine is started on this device, for the page (app.js) and for "Test this device" (check.js): which detail, what went wrong the last time, and an eye on how it runs.
import * as tries from './tries.js';
import * as again from './again.js';
import { device } from './tier.js';
import { ITSELF, SERVER, SPACE, TIERS, withKey } from './config.js';
const ask = new URLSearchParams(location.search), kept = () => { try { return localStorage.getItem(SPACE + 'tier'); } catch { return null; } };
export const plan = { tier: 1, share: 1, more: false /* a quick telephone or a strong computer (tier.js) */, gpu: '', speed: null, hand: false, words: '' };      // what it was started with; words: a line for the player when less is drawn than last time
let choosing = null, dead = false;

// ?tier= and the choice in the settings go before everything else, then what ran well the last time, then the trial. Nothing goes over what has failed here.
export function choose() {
  return choosing ||= (async () => {
    const T = await import('./tier.js'), fell = await tries.fallen(), guess = T.guessTier() || { tier: matchMedia('(pointer:coarse)').matches ? 0 : 1, most: 0, renderer: 'unknown' }, hand = ask.get('tier') || kept(), size = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio || 1 }; let want = null; if (ask.has('check') && !guess.soft) plan.speed = await T.trial();      // the test tells it in any case
    if (hand !== null && hand !== '') { if (guess.phone && !guess.quick && !guess.soft) plan.speed ||= await T.trial(); want = { tier: hand | 0, share: 1, more: guess.phone ? guess.quick || !!T.decide(guess, plan.speed, size, TIERS).more : guess.strong > 1 || +hand === 0 && guess.strong >= 0 && !!T.decide(guess, plan.speed ||= await T.trial(), size, TIERS).more /* Light as sharp as Standard, also where the name of the card says nothing */ }; } else if (!(want = tries.good(guess.renderer, guess.strong > 0 || guess.hidden))) { if (!guess.soft && !plan.speed) { if (Math.min(guess.tier, guess.most)) import('./loader.js').then(m => m.ahead(TIERS.filter(t => t))).catch(() => {}); /* the two larger worlds share half of what one waits for */ plan.speed = await T.trial(); } want = T.decide(guess, plan.speed, size, TIERS); }
    if (hand === null || hand === '') want.tier = Math.min(ITSELF, want.tier);
    want.tier = Math.max(TIERS[0], Math.min(TIERS.at(-1), want.tier)); const low = tries.low(); Object.assign(plan, tries.capped(want), { gpu: guess.renderer, hand: !!hand });
    if (fell || low?.told === false) { tries.told(); plan.words = low?.deaths > 2 ? 'The campus has stopped on this device several times. Closing other programs and tabs can help.' : 'The campus stopped last time, so it is loading with slightly less detail.'; }
    return plan;
  })();
}

// -> the engine's module. Once the graphics card has held some of the world a second start needs the page anew: `spent` says so. What it throws, and what onLost is given later on, has a message for the player and in `why` the kind of trouble (loader.js)
export const spent = () => dead;
export const less = e => ['lost', 'card', 'memory'].includes(e?.why);      // would it be another thing with less detail?
export async function start({ canvas, go, quiet, onProgress, onLost, onNews }) {
  const [{ boot, told }] = await Promise.all([import('./loader.js'), choose()]); let far = 'start'; tries.begin({ tier: plan.tier, share: plan.share, more: plan.more }); tries.running(plan); const t0 = performance.now();
  const failed = e => {      // written down for the next start, and for "Send what went wrong"
    e = told(e); e.away = document.hidden; if (less(e)) dead = true; if (e.why === 'lost') tries.lost(); else if (less(e)) tries.down(plan);
    again.note({ words: clean(e.raw || e.message, 200), stage: far, tier: plan.tier, share: plan.share, took: Math.round((performance.now() - t0) / 100) / 10 }); tries.end(); return e;
  };
  try {
    const engine = await boot({ canvas, tier: plan.tier, share: plan.share, hand: device().phone ? plan.more ? 4 : 1 : plan.more ? 3 : 0 /* quality.cpp: inHand. Never 2: with twice the pixels and the crowd of Standard a real S25 Ultra made 4 pictures a second */, go, quiet, onProgress, onNews, onStage(name) { tries.stage(far = name); }, onLost(e) { dead = true; onLost?.(failed(e)); } });
    tries.stage(far = 'walk'); engine.loadSeconds = (performance.now() - t0) / 1000; watch(engine); return engine;
  } catch (e) { if (!['start', 'download'].includes(far)) dead = true; throw failed(e); }
}

// ---- "Send what went wrong": what the server is told, and only when the player presses the button. It must be exactly this (server/src/check.js)
export const clean = (s, most = 160) => String(s).replace(/\b(https?|blob|file):\S+/g, 'address').replace(/[^\x20-\x7e]/g, '?').slice(0, most) || 'unknown';
export function report() { return { v: 1, gpu: clean(plan.gpu), browser: browserKind(), faults: again.faults() }; }
export async function send(what) {      // -> nothing; throws words for the player
  const r = await fetch(SERVER + 'api/check', { method: 'POST', headers: withKey({ 'content-type': 'application/json' }), body: JSON.stringify(what) }).catch(() => { throw Error('The server cannot be reached. Please try again later.'); }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'The report could not be sent. Please try again later.'), { status: r.status });
}
// What a browser calls itself, cut down to its family, its version and the kind of system
export function browserKind(ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1) {
  const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || /Macintosh/.test(ua) && touch ? 'iPad' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'other';
  for (const [name, find] of [['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Edge', /Edg(?:A|iOS)?\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[.\d]* .*Safari/]]) { const m = find.exec(ua); if (m) return `${name} ${Math.min(999, +m[1])} on ${os}`; } return `Other 0 on ${os}`;
}

// What the engine says of itself (docs/ONLINE.md); null from an engine without it
export function numbers(engine) { const p = engine._web_numbers?.() >>> 2; if (!p) return null; const h = engine.HEAPF32; return { frames: h[p], tier: h[p + 1], shown: [h[p + 2], h[p + 3]], drawn: [h[p + 4], h[p + 5]], share: h[p + 6], work: h[p + 7], goal: h[p + 8], triangles: h[p + 9], draws: h[p + 10], ms: h[p + 11], slower: h[p + 12] > 0, beat: h[p + 13] }; }
// Twenty seconds in sight: it holds. From then on what it has settled at is remembered for the next visit; two minutes in which it could only just keep up, and the next visit has one tier less. Not a strong computer, which begins with Standard in any case: it may only have been on a battery
function watch(engine) {
  let seconds = 0, hard = 0; const strong = plan.more && !device().phone; setInterval(() => {
    if (document.hidden || dead) return; if (++seconds !== 20 && (seconds < 20 || seconds % 30)) return; const n = numbers(engine), tier = n?.tier ?? plan.tier; if (seconds > 20) hard = n && (n.work > 1 || n.slower) && !strong ? hard + 1 : 0;
    tries.well(hard > 3 && tier > TIERS[0] && !plan.hand ? { tier: tier - 1, share: 1, more: plan.more } : { tier, share: Math.max(.5, Math.round((n?.share ?? plan.share) * 100) / 100), more: plan.more }, plan.gpu);
  }, 1000);
}
export function pick(engine, value) {      // by hand, in the settings: '' for automatic
  try { value === '' ? localStorage.removeItem(SPACE + 'tier') : localStorage.setItem(SPACE + 'tier', value); } catch { /* it is only not remembered */ } tries.picked(); plan.hand = value !== ''; if (value !== '' && engine) engine._web_tier?.(+value); }
