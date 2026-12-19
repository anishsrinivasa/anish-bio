const {
  WHOOP_CLIENT_ID: client_id,
  WHOOP_CLIENT_SECRET: client_secret,
  ORIGIN = process.env.RENDER_EXTERNAL_URL,
} = process.env;
const base = "https://api.prod.whoop.com";
export function authorize(state) {
  return (
    base +
    "/oauth/oauth2/auth?" +
    new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: ORIGIN + "/callback",
      scope: "offline read:cycles read:sleep read:recovery",
      state,
    })
  );
}
let cache, pending;
export async function exchange(db, fields) {
  const r = await fetch(base + "/oauth/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, ...fields }),
    signal: AbortSignal.timeout(9000),
  });
  const v = await r.json();
  if (!r.ok || !v.access_token || !v.refresh_token || !v.expires_in)
    throw Error();
  const token = {
    access: v.access_token,
    refresh: v.refresh_token,
    expires: Date.now() + v.expires_in * 1000,
  };
  db.prepare("INSERT OR REPLACE INTO auth VALUES(1,?)").run(
    JSON.stringify(token),
  );
  cache = null;
  return token;
}
export function metrics(recoveries, sleeps, cycles) {
  const r = recoveries[0],
    s = sleeps.find((x) => !x.nap),
    c = cycles[0];
  const a = r?.score,
    b = s?.score?.stage_summary;
  const stages = [
    b?.total_light_sleep_time_milli,
    b?.total_slow_wave_sleep_time_milli,
    b?.total_rem_sleep_time_milli,
  ];
  return {
    recovery: a?.recovery_score,
    rest: a?.resting_heart_rate,
    hrv: a?.hrv_rmssd_milli,
    oxygen: a?.spo2_percentage,
    strain: c?.score?.strain,
    sleep: stages.every(Number.isFinite)
      ? Math.round(stages.reduce((a, b) => a + b) / 60000)
      : undefined,
    recoveryAt: r?.updated_at,
    sleepAt: s?.end,
    strainAt: c?.updated_at,
  };
}
async function load(db) {
  const row = db.prepare("SELECT token FROM auth WHERE id=1").get();
  if (!row) return { status: "Unlinked" };
  let token = JSON.parse(row.token);
  if (token.expires < Date.now() + 60000)
    token = await exchange(db, {
      grant_type: "refresh_token",
      refresh_token: token.refresh,
      scope: "offline",
    });
  const data = await Promise.all(
    ["recovery", "activity/sleep", "cycle"].map(async (path) => {
      const r = await fetch(base + "/developer/v2/" + path + "?limit=5", {
        headers: { Authorization: "Bearer " + token.access },
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error();
      return (await r.json()).records;
    }),
  );
  return { status: "Synced", ...metrics(...data) };
}
// Single flight prevents simultaneous rotation of a refresh token.
export async function summary(db) {
  if (cache?.until > Date.now()) return cache.value;
  pending ??= load(db)
    .catch(() => ({ status: "Sync unavailable" }))
    .then((value) => {
      cache = {
        value,
        until: Date.now() + (value.status === "Synced" ? 300000 : 30000),
      };
      return value;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
