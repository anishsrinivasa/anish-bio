// The telephone of one's own: the engine holds it, looks through it and saves the picture (src/photo.cpp); here is the button that takes it out, and for thumbs the three things one does with it. 0, C, E and the left mouse button are the engine's own.
const $ = i => document.getElementById(i);

export function createPhoto({ before = () => 0, after = () => 0 } = {}) {
  const b = $('photoopen'), lay = $('photopads'); let engine = null, was = 0;
  const tap = (n, f) => { n.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); f(); }); n.addEventListener('click', e => { if (!e.detail) f(); }); n.addEventListener('contextmenu', e => e.preventDefault()); };
  function look() {      // the engine puts it away by itself too: when one flies, or opens the menu
    const is = engine._photo_state(); if (is !== was) { was = is; b.setAttribute('aria-pressed', is > 0); lay.hidden = !is; document.body.classList.toggle('photo', is > 0); } requestAnimationFrame(look);
  }
  tap(b, () => { if (!engine) return; if (!was) before(); engine._on_photo(0); after(); }); for (const n of lay.children) tap(n, () => engine?._on_photo(+n.dataset.photo));
  new ResizeObserver(() => document.documentElement.style.setProperty('--voice', ($('voiceopen').offsetWidth || 0) + 'px')).observe($('voiceopen'));
  return { start(eng) { if (!eng._on_photo) return; engine = eng; b.hidden = false; requestAnimationFrame(look); }, get on() { return was > 0; } };
}
