// How the engine is started on this device, for the page (app.js) and for "Test this device" (check.js): which detail, what went wrong the last time, and an eye on how it runs.
import * as tries from './tries.js';
import { TIERS } from './config.js';
const ask = new URLSearchParams(location.search), kept = () => { try { return localStorage.getItem('morningside.tier'); } catch { return null; } };
export const plan = { tier: 1, share: 1, gpu: '', speed: null, hand: false, words: '' };      // what it was started with; words: a line for the player when less is drawn than last time
let choosing = null, dead = false;

// ?tier= and the choice in the settings go before everything else, then what ran well the last time, then the trial. Nothing goes over what has failed here.
export function choose() {
  return choosing ||= (async () => {
    const T = await import('./tier.js'), fell = await tries.fallen(), guess = T.guessTier() || { tier: matchMedia('(pointer:coarse)').matches ? 0 : 1, most: 0, renderer: 'unknown' }, hand = ask.get('tier') || kept(); let want = null; if (ask.has('check') && !guess.soft) plan.speed = await T.trial();      // the test tells it in any case
    if (hand !== null && hand !== '') want = { tier: hand | 0, share: 1 }; else if (!(want = tries.good(guess.renderer))) { plan.speed ||= guess.soft ? null : await T.trial(); want = T.decide(guess, plan.speed, { width: innerWidth, height: innerHeight, ratio: devicePixelRatio || 1 }, TIERS); }
    want.tier = Math.max(TIERS[0], Math.min(TIERS.at(-1), want.tier)); const low = tries.low(); Object.assign(plan, tries.capped(want), { gpu: guess.renderer, hand: !!hand });
    if (fell || low?.told === false) { tries.told(); plan.words = low?.deaths > 2 ? 'The campus has stopped on this device several times. Closing other tabs and apps can help; a computer will do in any case.' : 'The campus was a bit much for this device last time, so it now comes with a little less detail.'; }
    return plan;
  })();
}

// -> the engine's module. Once the graphics card has held some of the world a second start needs the page anew: `spent` says so.
export const spent = () => dead;
export async function start({ canvas, go, onProgress, onLost, onNews }) {
  const [{ boot }] = await Promise.all([import('./loader.js'), choose()]); let far = ''; tries.begin({ tier: plan.tier, share: plan.share }); tries.running(plan); const t0 = performance.now();
  try {
    const engine = await boot({ canvas, tier: plan.tier, share: plan.share, go, onProgress, onNews, onStage(name) { tries.stage(far = name); }, onLost() { const away = document.hidden; dead = true; tries.lost(); onLost?.(away ? 'The graphics card has let go of the campus while the page was away.' : 'The campus was too much for the graphics of this device. It comes back with a little less detail.'); } });
    tries.stage('walk'); engine.loadSeconds = (performance.now() - t0) / 1000; watch(engine); return engine;
  } catch (e) { if (far && far !== 'download') dead = true; if (/graphics memory/.test(e.message)) { tries.down(plan); e = Error('The campus did not fit into the memory of this device. Please try again: it then comes with a little less detail.'); } tries.end(); throw e; }
}

// What the engine says of itself (docs/ONLINE.md); null from an engine without it
export function numbers(engine) { const p = engine._web_numbers?.() >>> 2; if (!p) return null; const h = engine.HEAPF32; return { frames: h[p], tier: h[p + 1], shown: [h[p + 2], h[p + 3]], drawn: [h[p + 4], h[p + 5]], share: h[p + 6], work: h[p + 7], goal: h[p + 8], triangles: h[p + 9], draws: h[p + 10], ms: h[p + 11] }; }
// Twenty seconds in sight: it holds. From then on what it has settled at is remembered for the next visit; two minutes in which it could only just keep up, and the next visit has one tier less.
function watch(engine) {
  let seconds = 0, hard = 0; setInterval(() => {
    if (document.hidden || dead) return; if (++seconds !== 20 && (seconds < 20 || seconds % 30)) return; const n = numbers(engine), tier = n?.tier ?? plan.tier; if (seconds > 20) hard = n && (n.work > 1 || n.goal < 60) ? hard + 1 : 0;
    tries.well(hard > 3 && tier > TIERS[0] && !plan.hand ? { tier: tier - 1, share: 1 } : { tier, share: Math.max(.5, Math.round((n?.share ?? plan.share) * 100) / 100) }, plan.gpu);
  }, 1000);
}
export function pick(engine, value) {      // by hand, in the settings: '' for automatic
  try { value === '' ? localStorage.removeItem('morningside.tier') : localStorage.setItem('morningside.tier', value); } catch { /* it is only not remembered */ } tries.picked(); plan.hand = value !== ''; if (value !== '' && engine) engine._web_tier?.(+value); }
