import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { summary, authorize, exchange } from "./whoop.mjs";

process.umask(0o077);
const {
  VIEW_KEY,
  PASSCODE,
  OWNER_KEY,
  RELAY_KEY,
  ORIGIN = process.env.RENDER_EXTERNAL_URL,
  PORT = 3030,
  HOST = "127.0.0.1",
  DATA = "data",
} = process.env;
if (!PASSCODE) throw Error("Set PASSCODE in .env");
const keys = [VIEW_KEY, OWNER_KEY, RELAY_KEY];
if (keys.some((k) => !k || k.length < 24) || new Set(keys).size !== 3)
  throw Error("Generate three separate keys with setup.mjs");
const local = ORIGIN === "http://localhost:" + PORT;
if (
  !local &&
  (!ORIGIN?.startsWith("https://") || new URL(ORIGIN).origin !== ORIGIN)
)
  throw Error("Set HTTPS ORIGIN without a trailing slash");
mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(DATA + "/pulse.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS hr(t INTEGER PRIMARY KEY,bpm INTEGER); CREATE TABLE IF NOT EXISTS auth(id INTEGER PRIMARY KEY,token TEXT)",
);
const prune = () =>
  db.prepare("DELETE FROM hr WHERE t<?").run(Date.now() - 86400000);
prune();
setInterval(prune, 600000).unref();
const invites = new Map(),
  revoked = new Map(),
  tickets = new Map();
const sessions = new Map(),
  attempts = new Map();
const nonce = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(String(s)).digest();
const equal = (s, k) => timingSafeEqual(hash(s), hash(k));
// A signed pairing survives a cold start. Rotating VIEW_KEY invalidates all devices.
function signDevice(payload) {
  return createHmac("sha256", OWNER_KEY)
    .update("device-v1:" + VIEW_KEY + ":" + payload)
    .digest("hex");
}
function validDevice(token, now) {
  if (!token || revoked.has(token)) return false;
  const [until, id, signature] = token.split(".");
  return Number(until) > now && equal(signature, signDevice(until + "." + id));
}
const assets = {
  "/setup": ["index.html", "text/html"],
  "/manage": ["index.html", "text/html"],
  "/join": ["index.html", "text/html"],
  "/": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
const cookie = (value, seconds) =>
  "pulse=" +
  value +
  "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
  seconds +
  (local ? "" : "; Secure");
async function body(req, form = false) {
  let s = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    s += part;
    if (s.length > 2048) throw Error();
  }
  return form ? new URLSearchParams(s) : JSON.parse(s);
}
setInterval(() => {
  for (const map of [sessions, attempts, invites, revoked, tickets])
    for (const [id, v] of map) if (v.until < Date.now()) map.delete(id);
}, 60000).unref();
// Location never enters SQLite. A stop event supersedes in-flight fixes.
let location,
  latest = 0;
setInterval(() => {
  if (location && Date.now() - location.t >= 120000) location = undefined;
}, 1000).unref();
function issueInvite(now) {
  const invite = nonce();
  invites.set(invite, { until: now + 600000 });
  return ORIGIN + "/join#" + invite;
}
function limit(req, now, scope) {
  const ip = scope + req.socket.remoteAddress;
  let a = attempts.get(ip);
  if (!a || a.until < now) {
    a = { until: now + 60000, count: 0 };
    attempts.set(ip, a);
  }
  return a;
}
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-src https://www.google.com https://maps.google.com; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const send = (status, obj = {}) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  const redirect = (url) => {
    res.writeHead(303, { Location: url });
    res.end();
  };
  try {
    const { pathname: p, searchParams: q } = new URL(req.url, ORIGIN);
    const now = Date.now(),
      post = req.method === "POST";
    if (req.method === "GET" && Object.hasOwn(assets, p)) {
      const [file, type] = assets[p];
      res.setHeader("Content-Type", type + "; charset=utf-8");
      return res.end(readFileSync("web/" + file));
    }
    // Cross-origin entry verifies only the passcode. It cannot grant read access.
    if (post && p === "/entry") {
      if (req.headers.origin !== "https://anish.bio") return send(403);
      res.setHeader("Access-Control-Allow-Origin", "https://anish.bio");
      if (
        req.headers["content-type"]?.split(";")[0] !==
        "application/x-www-form-urlencoded"
      )
        return send(415);
      const a = limit(req, now, "entry");
      if (a.count >= 12 || tickets.size >= 256) return send(429);
      const pin = (await body(req, true)).get("pin");
      if (!pin || !equal(pin, PASSCODE)) {
        a.count++;
        return send(401);
      }
      const ticket = nonce();
      tickets.set(ticket, { until: now + 180000 });
      return send(200, { ticket });
    }
    if (!post && req.method !== "GET") return send(405);
    if (
      post &&
      req.headers["content-type"]?.split(";")[0] !== "application/json"
    )
      return send(415);
    if (post && p === "/api/location") {
      if (!equal(req.headers.authorization, "Bearer " + RELAY_KEY))
        return send(401);
      const { t, lat, lon, accuracy, stop } = await body(req);
      if (!Number.isSafeInteger(t) || t > now + 5000 || t < now - 120000)
        return send(422);
      if (
        stop !== true &&
        (![lat, lon, accuracy].every(Number.isFinite) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180 ||
          accuracy < 0)
      )
        return send(422);
      if (t > latest || (stop === true && t === latest)) {
        latest = t;
        location =
          stop === true
            ? undefined
            : { lat, lon, accuracy, t: Math.min(now, t) };
      }
      return send(200);
    }
    if (post && p === "/api/reading") {
      if (!equal(req.headers.authorization, "Bearer " + RELAY_KEY))
        return send(401);
      const { t, bpm } = await body(req);
      if (
        !Number.isSafeInteger(t) ||
        t > now + 5000 ||
        t < now - 30000 ||
        !Number.isInteger(bpm) ||
        bpm < 1 ||
        bpm > 300
      )
        return send(422);
      db.prepare("INSERT OR IGNORE INTO hr VALUES(?,?)").run(
        Math.min(now, t),
        bpm,
      );
      return send(200);
    }
    if (post && req.headers.origin !== ORIGIN) return send(403);
    const id = req.headers.cookie?.match(
        /(?:^|; *)pulse=([a-f0-9]{64})(?:;|$)/,
      )?.[1],
      session = sessions.get(id);
    const device = req.headers.cookie?.match(
      /(?:^|; *)billuDevice=([0-9]{13}\.[a-f0-9]{64}\.[a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const paired = validDevice(device, now);
    const pairingCookie = (token, ttl) =>
      cookie(token, ttl).replace(/^pulse=/, "billuDevice=");
    if (!post && p === "/paired") return send(200, { paired });
    if (post && p === "/forget") {
      if (paired) revoked.set(device, { until: Number(device.split(".")[0]) });
      sessions.delete(id);
      res.setHeader("Set-Cookie", [pairingCookie("", 0), cookie("", 0)]);
      return send(200);
    }
    // Generate the two links without retaining an owner session on this device.
    if (post && p === "/setup") {
      const a = limit(req, now, "setup");
      if (a.count >= 12 || invites.size > 10) return send(429);
      const { key, pin } = await body(req);
      if (
        typeof key !== "string" ||
        typeof pin !== "string" ||
        !equal(key, OWNER_KEY) ||
        !equal(pin, PASSCODE)
      ) {
        a.count++;
        return send(401);
      }
      return send(200, { links: [issueInvite(now), issueInvite(now)] });
    }
    if (post && p === "/login") {
      const a = limit(req, now, "login");
      if (a.count >= 12) return send(429);
      const { key, pin, ticket, invite } = await body(req);
      const invited =
        typeof invite === "string" && invites.get(invite)?.until > Date.now();
      const redeemed =
        typeof ticket === "string" && tickets.get(ticket)?.until > Date.now();
      if (redeemed) tickets.delete(ticket);
      const owner = equal(key, OWNER_KEY);
      if (
        (!redeemed && (typeof pin !== "string" || !equal(pin, PASSCODE))) ||
        (invite !== undefined
          ? !invited
          : !owner && !paired && !equal(key, VIEW_KEY))
      ) {
        a.count++;
        return send(401);
      }
      if (invited) invites.delete(invite);
      const sid = nonce(),
        ttl = owner ? 1800 : 43200;
      sessions.set(sid, { owner, until: now + ttl * 1000 });
      const cookies = [cookie(sid, ttl)];
      if (!owner && !paired) {
        const seconds = 90 * 86400;
        const payload = now + seconds * 1000 + "." + nonce();
        const token = payload + "." + signDevice(payload);
        cookies.push(pairingCookie(token, seconds));
      }
      res.setHeader("Set-Cookie", cookies);
      return send(200);
    }
    if (!session || session.until < now) return send(401);
    if (post && p === "/logout") {
      sessions.delete(id);
      res.setHeader("Set-Cookie", cookie("", 0));
      return send(200);
    }
    if (!post && p === "/api/pulse") {
      const rows = db
        .prepare("SELECT t,bpm FROM hr WHERE t>=? ORDER BY t")
        .all(now - 3600000);
      return send(200, {
        now,
        rows,
        location: location && now - location.t < 120000 ? location : undefined,
        last: db.prepare("SELECT t FROM hr ORDER BY t DESC LIMIT 1").get()?.t,
        owner: session.owner,
      });
    }
    if (!post && p === "/api/summary") return send(200, await summary(db));
    if (!session.owner) return send(403);
    if (post && p === "/api/invites") {
      if (invites.size >= 12) return send(429);
      return send(200, { url: issueInvite(now) });
    }
    if (!post && p === "/connect") {
      if (!process.env.WHOOP_CLIENT_SECRET || !process.env.WHOOP_CLIENT_ID)
        return send(503, { error: "Configure WHOOP in .env first" });
      session.state = nonce();
      return redirect(authorize(session.state));
    }
    if (!post && p === "/callback") {
      if (!session.state || session.state !== q.get("state") || !q.get("code"))
        return send(400);
      delete session.state;
      await exchange(db, {
        grant_type: "authorization_code",
        code: q.get("code"),
        redirect_uri: ORIGIN + "/callback",
      });
      return redirect("/");
    }
    send(404);
  } catch {
    return send(400, {
      error: "Request failed. Check configuration or reconnect.",
    });
  }
}).listen(Number(PORT), HOST, () => console.log("Pulse ready", ORIGIN));
