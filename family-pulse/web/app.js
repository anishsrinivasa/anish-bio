const $ = (s) => document.querySelector(s);
const show = (s, v) => ($(s).textContent = v);
const demo = location.protocol === "file:";
let state,
  minutes = 15,
  offset = 0,
  online = false,
  expires = 0;
function age(ms) {
  let s = Math.max(0, Math.floor(ms / 1000));
  return s < 60
    ? s + "s ago"
    : s < 3600
      ? Math.floor(s / 60) + " min ago"
      : Math.floor(s / 3600) + " hr ago";
}
function draw(rows, now) {
  const canvas = $("canvas"),
    c = canvas.getContext("2d"),
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = devicePixelRatio;
  canvas.width = w * d;
  canvas.height = h * d;
  c.scale(d, d);
  let values = rows.map((r) => r.bpm);
  const low = Math.max(0, Math.floor((Math.min(60, ...values) - 5) / 10) * 10),
    high = Math.ceil((Math.max(90, ...values) + 5) / 10) * 10;
  c.font = "12px system-ui";
  c.fillStyle = "#586e68";
  for (let i = 0; i <= 2; i++) {
    const y = 10 + (i * (h - 40)) / 2;
    c.fillText(Math.round(high - ((high - low) * i) / 2), 0, y + 4);
    c.fillStyle = "#e8edeb";
    c.fillRect(32, y, w - 35, 1);
    c.fillStyle = "#586e68";
  }
  for (let i = 0; i <= 3; i++) {
    const t = new Date(now - minutes * 60000 * (1 - i / 3));
    c.textAlign = i === 3 ? "right" : i === 0 ? "left" : "center";
    c.fillText(
      t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      32 + (i * (w - 35)) / 3,
      h - 2,
    );
  }
  c.strokeStyle = c.fillStyle = "#de574e";
  c.lineWidth = 2.2;
  c.lineJoin = "round";
  let prev;
  for (const r of rows) {
    const x = w - 3 - ((now - r.t) / (minutes * 60000)) * (w - 35),
      y = 10 + ((high - r.bpm) / (high - low)) * (h - 40);
    c.beginPath();
    if (prev && r.t - prev.t < 30000) {
      c.moveTo(prev.x, prev.y);
      c.lineTo(x, y);
      c.stroke();
    } else {
      c.arc(x, y, 2, 0, 7);
      c.fill();
    }
    prev = { x, y, t: r.t };
  }
  if (prev) {
    c.beginPath();
    c.arc(prev.x, prev.y, 4, 0, 7);
    c.fill();
  }
  show(
    "#avg",
    values.length
      ? "Avg " +
          Math.round(values.reduce((a, b) => a + b) / values.length) +
          " bpm"
      : "",
  );
}
function render() {
  if (!state) return;
  const now = Date.now() + offset;
  const recent = online && Date.now() < expires;
  const live = recent && now - state.last < 30000 && state.rows.length > 0;
  show(
    "#date",
    new Date(now).toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    }),
  );
  show(
    "#status",
    demo ? "Sample" : !recent ? "Offline" : live ? "● Live" : "No recent data",
  );
  $("#status").classList.toggle("active", live && !demo);
  show("#bpm", live ? state.rows.at(-1).bpm : "—");
  show(
    "#last",
    state.last ? "Last reading " + age(now - state.last) : "Waiting for relay",
  );
  draw(
    state.rows.filter((r) => r.t >= now - minutes * 60000),
    now,
  );
  const f = state.location;
  const valid = recent && f && now - f.t < 120000;
  show(
    "#fix",
    valid
      ? Math.abs(f.lat).toFixed(5) +
          "° " +
          (f.lat < 0 ? "S" : "N") +
          "\n" +
          Math.abs(f.lon).toFixed(5) +
          "° " +
          (f.lon < 0 ? "W" : "E")
      : "No recent location",
  );
  show(
    "#accuracy",
    valid
      ? "Estimated accuracy ±" + Math.ceil(f.accuracy) + " m"
      : "Sharing is off or the phone is offline.",
  );
  show("#age", valid ? "Updated " + age(now - f.t) : "");
  $("#map").hidden = !valid;
  if (valid)
    $("#map").href =
      "https://maps.apple.com/?ll=" +
      f.lat +
      "," +
      f.lon +
      "&q=Shared%20location";
  else $("#map").removeAttribute("href");
  $("#connect").hidden = !state.owner;
}
function summary(v) {
  show("#sync", v.status);
  $("#stats").replaceChildren();
  for (const [name, key, unit, at] of [
    ["Sleep", "sleep", "", "sleepAt"],
    ["Recovery", "recovery", "%"],
    ["Strain", "strain", " / 21", "strainAt"],
    ["Resting HR", "rest", " bpm"],
    ["HRV", "hrv", " ms"],
    ["Blood oxygen", "oxygen", "%"],
  ]) {
    let n = v[key],
      date = v[at || "recoveryAt"];
    const card = document.createElement("section");
    for (const [tag, txt] of [
      ["small", name],
      [
        "div",
        !Number.isFinite(n)
          ? "—"
          : key === "sleep"
            ? Math.floor(n / 60) + "h " + (n % 60) + "m"
            : Number(n.toFixed(1)) + unit,
      ],
      [
        "span",
        date
          ? new Date(date).toLocaleString([], {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : "Unavailable",
      ],
    ]) {
      let el = document.createElement(tag);
      el.textContent = txt;
      card.append(el);
    }
    $("#stats").append(card);
  }
}
async function api(path, data) {
  const r = await fetch(path, {
    signal: AbortSignal.timeout(12000),
    ...(data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {}),
  });
  if (!r.ok) throw r;
  return r.json();
}
$("form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/login", { key: $("#key").value.trim() });
    location.reload();
  } catch (r) {
    show(
      "form p",
      r.status === 429
        ? "Try again in a minute."
        : "Could not sign in. Check your key and connection.",
    );
  }
};
$("#out").onclick = async () => {
  document.body.hidden = true;
  try {
    await api("/logout", {});
    location.reload();
  } catch {
    document.body.hidden = false;
    show("#out", "Retry sign out");
  }
};
for (const [i, b] of document.querySelectorAll("#ranges button").entries())
  b.onclick = () => {
    $(".chosen").classList.remove("chosen");
    b.classList.add("chosen");
    minutes = [5, 15, 60][i];
    render();
  };
let nextSync = 0;
async function poll() {
  try {
    if (demo) {
      const now = Date.now(),
        t = Math.floor(now / 5000) * 5000;
      const rows = Array.from({ length: 720 }, (_, i) => {
        const k = t / 5000 - 719 + i;
        return {
          t: k * 5000,
          bpm: Math.round(
            74 +
              6 * Math.sin(k / 11) +
              3 * Math.cos(k / 3) +
              2 * Math.sin(k * 9) +
              16 * Math.max(0, Math.cos(k / 19)),
          ),
        };
      });
      state = {
        now,
        rows,
        last: t,
        location: { lat: 40.758, lon: -73.9855, accuracy: 14, t },
      };
      $("#demo").hidden = false;
      summary({
        status: "Sample data",
        sleep: 458,
        recovery: 84,
        strain: 9.2,
        rest: 57,
        hrv: 64,
        oxygen: 98,
        sleepAt: t,
        recoveryAt: t,
        strainAt: t,
      });
    } else state = await api("/api/pulse");
    online = true;
    expires = Date.now() + 15000;
    offset = state.now - Date.now();
    $("main").hidden = false;
    $("#out").hidden = demo;
    render();
    if (!demo && Date.now() > nextSync) {
      nextSync = Date.now() + 300000;
      api("/api/summary")
        .then(summary)
        .catch(() => summary({ status: "Offline" }));
    }
  } catch (r) {
    online = false;
    if (r.status === 401 || !state) {
      state = null;
      $("main").hidden = $("#out").hidden = true;
      $("form").hidden = false;
      if (r.status !== 401)
        show("form p", "Server unavailable. Reload to retry.");
      return;
    }
    render();
  }
  setTimeout(poll, 5000);
}
addEventListener("resize", render);
addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
setInterval(render, 1000);
poll();
