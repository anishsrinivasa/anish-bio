// Where everything is. The page itself is plain files and may lie anywhere; the server with the accounts and the big files (the cooked world, what finds a face in a photo, the bodies for the portraits) may each be somewhere else.
// tools/publish.sh fills in the next line. Empty addresses mean "beside the page", which is how it is while one works on it. The names are those of this very version of the page: what they say is in the files never changes.
const BUILT = {"server": "https://campus.morningside.workers.dev/", "data": "https://campus.morningside.workers.dev/", "world": "https://anish.bio/columbia/world-0f0bf61285.json", "vision": "vision-6c3a525855/", "bodies": "bodies-b375f9a226/", "tiers": [1, 2], "phones": false};

const here = new URL('.', import.meta.url), page = new URL('.', location.href), local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), ask = new URLSearchParams(location.search), slash = s => s.endsWith('/') ? s : s + '/';
export const LOCAL = local;
export const SERVER = slash(local && ask.get('server') || BUILT.server || page.href);      // ?server= and ?data= only for trying things on one's own computer
export const DATA = slash(local && ask.get('data') || BUILT.data || here.href);
export const WORLD = BUILT.world;
export const TIERS = local && ask.get('tiers') ? [...ask.get('tiers')].map(Number) : BUILT.tiers;      // the details that this version has a world for, from the lightest on
export const PHONES = BUILT.phones && TIERS.includes(0);      // false: telephones and tablets are told that their version comes later (web/gate.js)
// How long the day is that everybody shares: false, twenty-four hours, New York's own; true, half an hour (docs/ONLINE.md). ?day=30 and ?day=24 choose for one visitor alone. The server knows nothing of it and sends nothing for it
export const SHORT_DAY = ask.has('day') ? ask.get('day') === '30' : true;
export const big = name => new URL(name, DATA).href;      // the address of a big file
export const file = name => { const m = /^(vision|bodies)\/(.*)$/.exec(name); return m ? big(BUILT[m[1]] + m[2]) : new URL(name, here).href; };      // the address of whatever belongs to the page
