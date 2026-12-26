// Who may come in: a version without a world for telephones says so to telephones and tablets before anything big is fetched. Everybody else goes on to the page, or with ?check=1 to the test of the device.
import { PHONES, TIERS, SERVER } from './config.js';
import { device } from './tier.js';
const $ = i => document.getElementById(i), ask = new URLSearchParams(location.search), { phone, tablet } = device();
if (!PHONES && (phone || tablet) && !(ask.has('anyway') && TIERS.includes(0))) {
  $('address').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, ''); $('anyway').hidden = !TIERS.includes(0); $('later').hidden = false; document.body.classList.add('later');
  fetch(SERVER + 'api/world').then(r => r.json()).then(({ online: n }) => { if (n) $('crowd').textContent = n > 1 ? `${n.toLocaleString('en-US')} people are there now.` : 'One person is there now.'; }).catch(() => {});
} else import(ask.has('check') ? './check.js' : './app.js');
