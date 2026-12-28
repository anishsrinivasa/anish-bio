// Who may come in: a version without a world for telephones says so to telephones and tablets before anything big is fetched. Everybody else goes on to the page, or with ?check=1 to the test of the device.
import { PHONES, TIERS, SERVER } from './config.js';
import { device } from './tier.js';
import { back } from './back.js';
await back();
const $ = i => document.getElementById(i), ask = new URLSearchParams(location.search), { phone, tablet } = device();
try { const n = JSON.parse(sessionStorage.getItem('morningside.again')); if (n?.enter) { document.body.classList.add('loading'); $('loading').hidden = false; $('calm').textContent = n.words || ''; $('calm').hidden = !n.words; } } catch { /* nothing to go on with */ }      // the page has begun again by itself (again.js): the door is not shown in between
// A telephone or tablet that would only disappoint is told so before it fetches a hundred megabytes: no way to draw into light, 3 GB of memory or less, or a trial of the card (tier.js, two thirds of a second, once) that says fewer than 24 pictures a second with a quarter of the lines left out
async function strong() {
  try { if (localStorage.getItem('morningside.strong')) return true; } catch { /* then every time */ } const T = await import('./tier.js'), g = T.guessTier(); if (!g || (navigator.deviceMemory ?? 8) <= 3) return false;
  const s = g.soft ? null : await T.trial(), yes = !s || T.cost(0, s, { width: innerWidth, height: innerHeight, ratio: devicePixelRatio || 1 }, .75) < 41; if (yes) try { localStorage.setItem('morningside.strong', '1'); } catch { /* as above */ } return yes;      // what cannot be measured is let in: the engine has ways of its own
}
const small = phone || tablet, late = small && PHONES < (phone ? 2 : 1), way = ask.has('anyway') && TIERS.includes(0);
if (small && !way && (late || !await strong())) {
  if (!late) { const it = phone ? 'phone' : 'tablet'; $('laterhead').textContent = `The campus is a little too much for this ${it}`; $('latersay').textContent = `It is drawn on your own device, and this one has too little memory or speed for a good picture.`; $('laterback').firstChild.data = `Please come with a newer ${it}, a laptop or a desktop: `; }
  else if (PHONES) { $('laterhead').textContent = 'Phones come next'; $('latersay').textContent = 'The campus opens on laptops, desktop computers and tablets first. The version for phones follows soon.'; $('laterback').firstChild.data = 'Please come back with one of them: '; }
  $('address').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, ''); $('anyway').hidden = !TIERS.includes(0); $('later').hidden = false; document.body.classList.add('later');
  fetch(SERVER + 'api/world').then(r => r.json()).then(({ online: n }) => { if (n) $('crowd').textContent = n > 1 ? `${n.toLocaleString('en-US')} people are there now.` : 'One person is there now.'; }).catch(() => {});
} else import(ask.has('check') ? './check.js' : './app.js');
