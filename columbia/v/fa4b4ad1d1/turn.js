// Between two pictures the browser has to come to its other work: what arrives from the net, timers, clicks. Where pictures keep the page's thread busy without a pause (a slow card or processor), Chromium prefers the next picture that has been asked for already, and hands over what came for the others only every few pictures: a greeting to our server got through after twenty seconds.
// So a picture after a long one is asked for out of a task of its own: whatever has been waiting goes first. That holds for every loop in the page at once, for a single one that asks directly keeps the browser at its pictures. Below LONG everything is as it always was.
const LONG = 100;     // ms from one picture to the next, or of the loops in one: with a slow card they are done at once, and the thread stands still after them, until the card has caught up. Below that little waits, and the way round can cost the next beat of the screen: a fifth of the pictures at 50
let on = false;
export function givesWay() {
  if (on || typeof MessageChannel === 'undefined') return; on = true;
  const ask = window.requestAnimationFrame.bind(window), leave = window.cancelAnimationFrame.bind(window), later = new Map(), asked = new Map(), bell = new MessageChannel(); let at = 0, begun = 0, took = 0, before = 0 /* the whole of the last one: the loops of one picture come one after the other, and the first may be short */, ids = 0;
  const run = (f, own) => t => { if (t !== at) { before = Math.max(took, t - at); at = t; begun = performance.now(); } if (own) asked.delete(own); try { f(t); } finally { took = performance.now() - begun; } };      // t is the same for all that belongs to one picture
  bell.port1.onmessage = e => { if (!e.data) return bell.port2.postMessage(1); /* to the end of the row once more: it may have been rung at the beginning of a long picture, before what came during it */ const l = [...later]; later.clear(); for (const [id, f] of l) asked.set(id, ask(run(f, id))); };
  window.requestAnimationFrame = f => { if (before < LONG && performance.now() - begun < LONG) return ask(run(f)); const id = --ids; if (!later.size) bell.port2.postMessage(0); later.set(id, f); return id; };      // numbers below nought are ours
  window.cancelAnimationFrame = id => { if (id >= 0) return leave(id); later.delete(id); if (asked.has(id)) leave(asked.get(id)), asked.delete(id); };
}
