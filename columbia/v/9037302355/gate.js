// Who may come in: a version without a world for telephones says so to telephones and tablets before anything big is fetched. Everybody else goes on to the page, or with ?check=1 to the test of the device.
import { PHONES, TIERS, SERVER } from './config.js';
import { device } from './tier.js';
const $ = i => document.getElementById(i), ask = new URLSearchParams(location.search), { phone, tablet } = device();
try { const n = JSON.parse(sessionStorage.getItem('morningside.again')); if (n?.enter) { document.body.classList.add('loading'); $('loading').hidden = false; $('calm').textContent = n.words || ''; $('calm').hidden = !n.words; } } catch { /* nothing to go on with */ }      // the page has begun again by itself (again.js): the door is not shown in between
if (!PHONES && (phone || tablet) && !(ask.has('anyway') && TIERS.includes(0))) {
  $('address').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, ''); $('anyway').hidden = !TIERS.includes(0); $('later').hidden = false; document.body.classList.add('later');
  fetch(SERVER + 'api/world').then(r => r.json()).then(({ online: n }) => { if (n) $('crowd').textContent = n > 1 ? `${n.toLocaleString('en-US')} people are there now.` : 'One person is there now.'; }).catch(() => {});
} else import(ask.has('check') ? './check.js' : './app.js');
