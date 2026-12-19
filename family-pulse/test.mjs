import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { metrics } from "./whoop.mjs";
test("summary excludes naps and awake time", () => {
  const v = metrics(
    [{ score: { recovery_score: 81 } }],
    [
      { nap: true },
      {
        nap: false,
        score: {
          stage_summary: {
            total_light_sleep_time_milli: 60000,
            total_slow_wave_sleep_time_milli: 120000,
            total_rem_sleep_time_milli: 60000,
            total_awake_time_milli: 60000,
          },
        },
      },
    ],
    [{ score: { strain: 9 } }],
  );
  assert.equal(v.sleep, 4);
  assert.equal(v.recovery, 81);
  assert.equal(v.strain, 9);
});
test("family access, scoped keys, freshness and location revocation", async (t) => {
  const ORIGIN = "http://localhost:3509",
    DATA = mkdtempSync(tmpdir() + "/pulse-"),
    RELAY_KEY = "r".repeat(32),
    OWNER_KEY = "o".repeat(32),
    VIEW_KEY = "v".repeat(32);
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      PASSCODE: "testpin",
      ORIGIN,
      DATA,
      PORT: "3509",
      RELAY_KEY,
      OWNER_KEY,
      VIEW_KEY,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => {
    child.kill();
    rmSync(DATA, { recursive: true, force: true });
  });
  await once(child.stdout, "data");
  const request = (path, body, headers = {}) =>
    fetch("http://127.0.0.1:3509" + path, {
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        ...headers,
      },
    });
  assert.equal(
    (await request("/setup", { key: VIEW_KEY, pin: "testpin" })).status,
    401,
  );
  const setup = await request("/setup", { key: OWNER_KEY, pin: "testpin" });
  assert.equal(setup.headers.get("set-cookie"), null);
  const { links } = await setup.json();
  assert.equal(new Set(links).size, 2);
  for (const link of links) {
    const invite = new URL(link).hash.slice(1);
    assert.equal(
      (await request("/login", { invite, pin: "testpin" })).status,
      200,
    );
    assert.equal(
      (await request("/login", { invite, pin: "testpin" })).status,
      401,
    );
  }
  const relay = { authorization: "Bearer " + RELAY_KEY };
  assert.equal((await request("/api/pulse")).status, 401);
  assert.equal((await request("/.env")).status, 401);
  assert.equal((await request("/login", { key: RELAY_KEY })).status, 401);
  assert.equal(
    (
      await request(
        "/login",
        { key: VIEW_KEY },
        { origin: "https://example.org" },
      )
    ).status,
    403,
  );
  assert.equal((await request("/login", { key: VIEW_KEY })).status, 401);
  assert.equal((await request("/login", { pin: "testpin" })).status, 401);
  const login = await request("/login", { key: VIEW_KEY, pin: "testpin" });
  const paired = { cookie: login.headers.getSetCookie()[1].split(";")[0] };
  assert.equal((await request("/login", { pin: "wrong" }, paired)).status, 401);
  assert.equal(
    (await request("/login", { pin: "testpin" }, paired)).status,
    200,
  );
  const entry = (pin, origin = "https://anish.bio") =>
    fetch("http://127.0.0.1:3509/entry", {
      method: "POST",
      headers: { origin },
      body: new URLSearchParams({ pin }),
    });
  assert.equal((await entry("testpin", "https://other.example")).status, 403);
  assert.equal((await entry("wrong")).status, 401);
  const issue = await entry("testpin");
  assert.equal(
    issue.headers.get("access-control-allow-origin"),
    "https://anish.bio",
  );
  const { ticket } = await issue.json();
  assert.equal((await request("/login", { ticket }, paired)).status, 200);
  assert.equal((await request("/login", { ticket }, paired)).status, 401);
  const next = await (await entry("testpin")).json();
  assert.equal((await request("/login", next)).status, 401);
  await request("/forget", {}, paired);
  assert.equal(
    (await request("/login", { pin: "testpin" }, paired)).status,
    401,
  );
  const view = { cookie: login.headers.get("set-cookie").split(";")[0] };
  assert.equal((await request("/api/invites", {}, view)).status, 403);
  const admin = await request("/login", { key: OWNER_KEY, pin: "testpin" });
  const owner = { cookie: admin.headers.get("set-cookie").split(";")[0] };
  const { url } = await (await request("/api/invites", {}, owner)).json();
  const invite = new URL(url).hash.slice(1);
  assert.match(invite, /^[a-f0-9]{64}$/);
  assert.equal((await request("/login", { invite, pin: "wrong" })).status, 401);
  const redeemed = await request("/login", { invite, pin: "testpin" });
  assert.equal(redeemed.status, 200);
  assert.equal(
    (await request("/login", { invite, pin: "testpin" })).status,
    401,
  );
  const parent = { cookie: redeemed.headers.getSetCookie()[0].split(";")[0] };
  assert.equal((await request("/api/invites", {}, parent)).status, 403);
  const browser = { cookie: redeemed.headers.getSetCookie()[1].split(";")[0] };
  assert.equal(
    (await request("/login", { pin: "testpin" }, browser)).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/login",
        { pin: "testpin" },
        { cookie: browser.cookie.replace(/=./, "=9") },
      )
    ).status,
    401,
  );
  const pulse = async () =>
    (await request("/api/pulse", undefined, view)).json();
  assert.equal((await request("/connect", undefined, view)).status, 403);
  const now = Date.now(),
    reading = { t: now, bpm: 76 },
    fix = { t: now, lat: 30, lon: 50, accuracy: 12 };
  assert.equal((await request("/api/reading", reading, view)).status, 401);
  assert.equal(
    (await request("/api/reading", { ...reading, t: now - 60000 }, relay))
      .status,
    422,
  );
  assert.equal((await request("/api/reading", reading, relay)).status, 200);
  assert.deepEqual((await pulse()).rows, [reading]);
  const geo = (f) => request("/api/location", f, relay);
  assert.equal((await geo({ ...fix, lat: 91 })).status, 422);
  assert.equal((await geo({ ...fix, t: now - 125000 })).status, 422);
  await geo(fix);
  assert.deepEqual((await pulse()).location, fix);
  await geo({ t: now + 1, stop: true });
  await geo(fix);
  assert.equal((await pulse()).location, undefined);
  await request("/logout", {}, view);
  assert.equal((await request("/api/pulse", undefined, view)).status, 401);
});
