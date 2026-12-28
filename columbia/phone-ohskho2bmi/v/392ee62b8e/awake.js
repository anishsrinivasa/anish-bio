// The screen of a telephone stays on while one walks, and for three minutes after the last touch: whoever stands still to look or to talk has not gone away, a telephone left on the table may sleep.
const LONG = 18e4; let lock = null, asking = false, last = 0, on = () => false;
async function see() {
  const want = on() && !document.hidden && performance.now() - last < LONG; if (!want) { lock?.release().catch(() => {}); lock = null; return; } if (lock || asking) return; asking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* the battery is low, or the browser does not want to */ } asking = false;
}
export function awake(walking) { if (!navigator.wakeLock) return; on = walking; for (const t of ['pointerdown', 'pointermove', 'keydown']) addEventListener(t, () => { last = performance.now(); if (!lock) see(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', see); setInterval(see, 5000); }
