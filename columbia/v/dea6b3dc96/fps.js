// ?fps=1: a line in the corner that says how it runs. It asks the engine four times a second and costs nothing else.
import { NAMES } from './tier.js';
import { numbers } from './start.js';
export function show(engine) {
  const box = document.createElement('div'); box.id = 'fps'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left,0px));top:calc(8px + env(safe-area-inset-top,0px));z-index:9;pointer-events:none;padding:3px 9px;background:rgba(12,24,34,.62);color:#f6f1e6;font:400 13px/1.4 ui-monospace,Menlo,Consolas,monospace;white-space:pre;font-variant-numeric:tabular-nums'; document.body.append(box);
  let was = null, at = 0, slow = 0, last = 0; const each = t => { if (last) slow = Math.max(slow, t - last); last = t; requestAnimationFrame(each); }; requestAnimationFrame(each);
  setInterval(() => {
    if (document.hidden) { was = null; last = 0; return; } const n = numbers(engine), t = performance.now(); if (!n) { box.textContent = 'this engine tells nothing'; return; }
    if (was) { const f = (n.frames - was.frames) * 1000 / (t - at); box.textContent = `${f.toFixed(0).padStart(3)} pictures a second, longest wait ${slow.toFixed(0)} ms\n${NAMES[n.tier] || n.tier}: ${n.drawn.join(' x ')} drawn, ${n.shown.join(' x ')} shown (${Math.round(n.share * 100)} %)${n.work ? ', detail -' + n.work : ''}${n.slower ? `, holds ${n.goal}` : ''}\n${(n.triangles / 1e6).toFixed(2)} million triangles, ${n.draws} draws, page ${n.ms.toFixed(1)} ms`; } was = n; at = t; slow = 0;
  }, 1000);
  return box;
}
