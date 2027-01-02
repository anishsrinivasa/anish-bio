// Who may come in: a version without a world for telephones says so to telephones and tablets before anything big is fetched. Everybody else goes on to the page, or with ?check=1 to the test of the device.
import { LOCKED, PHONES, TIERS, SERVER, key, loseKey, withKey } from './config.js';
import { device } from './tier.js';
// A version for trying: without the right key there is nothing here but one sentence. Whether the server is there at all is for the page to find out
const shut = () => { loseKey(); const p = document.createElement('p'); p.id = 'private'; p.textContent = 'This is a private preview. Please open it with the link you were given.'; p.style.cssText = 'margin:0;padding:24px;min-height:100vh;display:grid;place-content:center;text-align:center;font-size:20px'; document.body.replaceChildren(p); };
const wrong = LOCKED && (!key || await fetch(SERVER + 'api/world', { headers: withKey(), cache: 'no-store' }).then(r => r.status === 401, () => false)); if (wrong) shut();
const $ = i => document.getElementById(i), ask = new URLSearchParams(location.search), { phone, tablet } = device();
if (!wrong) try { const n = JSON.parse(sessionStorage.getItem('morningside.again')); if (n?.enter) { document.body.classList.add('loading'); $('loading').hidden = false; $('calm').textContent = n.words || ''; $('calm').hidden = !n.words; } } catch { /* nothing to go on with */ }      // the page has begun again by itself (again.js): the door is not shown in between
if (wrong) ; else if (!PHONES && (phone || tablet) && !(ask.has('anyway') && TIERS.includes(0))) {
  $('address').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, ''); $('anyway').hidden = !TIERS.includes(0); $('later').hidden = false; document.body.classList.add('later');
  fetch(SERVER + 'api/world', { headers: withKey() }).then(r => r.json()).then(({ online: n }) => { if (n) $('crowd').textContent = n > 1 ? `${n.toLocaleString('en-US')} people are on campus now.` : 'One person is on campus now.'; }).catch(() => {});
} else await import(ask.has('check') ? './check.js' : './app.js');      // waited for, so that index.html hears of it when something does not arrive
