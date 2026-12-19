const $ = (s) => document.querySelector(s);
const show = (s, v) => ($(s).textContent = v);
const manage = location.pathname === "/manage",
  joining = location.pathname === "/join";
let invite = joining ? location.hash.slice(1) : undefined;
if (joining) history.replaceState(null, "", "/join");
let ticket = new URLSearchParams(location.hash.slice(1)).get("entry");
if (ticket) history.replaceState(null, "", "/");
let mapPoint = "";
function updateMap(f) {
  const viewport = $("#viewport");
  const point = f ? [f.lat.toFixed(5), f.lon.toFixed(5)].join(",") : "";
  if (mapPoint === point) return;
  mapPoint = point;
  viewport.hidden = !f;
  if (!f) {
    viewport.replaceChildren();
    $("#map").removeAttribute("href");
    return;
  }
  $("#map").href =
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(point);
  const frame = document.createElement("iframe");
  frame.title = "Google Maps • latest reported position";
  frame.referrerPolicy = "no-referrer";
  frame.src = "https://www.google.com/maps?q=" + point + "&z=16&output=embed";
  viewport.replaceChildren(frame);
}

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
  show("#status", !recent ? "Offline" : live ? "● Live" : "No recent data");
  $("#status").classList.toggle("active", live);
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
  updateMap(valid ? f : null);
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
let paired = false;
function locked(reason = "") {
  $("main").hidden = $("#out").hidden = true;
  $("form").hidden = false;
  $("#pair").hidden = !ticket || paired;
  $("#forget").hidden = !paired;
  show(
    "#message",
    ticket && !paired ? "Pair this browser" : "billu monitor is locked",
  );
  show("#unlock", ticket && !paired ? "Pair and open" : "Unlock");
  show("form p[role=alert]", reason);
}
async function login() {
  const pin = ticket
    ? undefined
    : window.prompt("Enter the billu monitor password");
  if (!ticket && !pin) return locked();
  $("#unlock").disabled = true;
  try {
    const key = $("#device").value.trim();
    await api("/login", { key, pin, ticket, invite });
    ticket = null;
    $("#device").value = "";
    location.replace("/");
  } catch (error) {
    ticket = null;
    if (joining)
      return locked(
        error.status === 429
          ? "Try again in a minute."
          : "Check the password or ask for a fresh setup link.",
      );
    locked(
      error.status === 429
        ? "Try again in a minute."
        : "Sign-in failed. Check your password and pairing key.",
    );
    if (!paired) $("#pair").hidden = false;
  } finally {
    $("#unlock").disabled = false;
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  login();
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
    state = await api("/api/pulse");
    online = true;
    expires = Date.now() + 15000;
    offset = state.now - Date.now();
    $("main").hidden = false;
    $("#out").hidden = false;
    $("#invites").hidden = !state.owner;
    render();
    if (Date.now() > nextSync) {
      nextSync = Date.now() + 300000;
      api("/api/summary")
        .then(summary)
        .catch(() => summary({ status: "Offline" }));
    }
  } catch (r) {
    online = false;
    if (r.status === 401 || !state) {
      state = null;
      updateMap(null);
      $("main").hidden = $("#out").hidden = true;
      if (r.status === 401) return begin();
      locked("Server unavailable. Reload to retry.");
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

$("#forget").onclick = async () => {
  await api("/forget", {});
  location.reload();
};
async function begin() {
  try {
    paired = (await api("/paired")).paired;
    locked();
    if (paired) return login();
    $("#pair").hidden = false;
    show("#message", "Pair this browser");
    show("#unlock", "Pair and open");
    show(
      "form p[role=alert]",
      "Use the private VIEW_KEY from Render on this device.",
    );
  } catch {
    locked("Server unavailable. Reload to retry.");
  }
}
$("#generate").onclick = async () => {
  $("#generate").disabled = true;
  $("#share").hidden = true;
  show("#notice", "");
  try {
    const { url } = await api("/api/invites", {});
    $("#link").value = url;
    $("#share").hidden = false;
    show("#copy", "Copy link");
  } catch (e) {
    show(
      "#notice",
      e.status === 429
        ? "Too many active links. Wait 10 minutes."
        : "Sign in again to create a link.",
    );
  } finally {
    $("#generate").disabled = false;
  }
};
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#link").value);
    show("#copy", "Copied");
  } catch {
    $("#link").select();
    show("#notice", "Copy the selected link.");
  }
};
if (location.pathname === "/setup") {
  $("form").hidden = $("#pair").hidden = $("#setupPin").hidden = false;
  show("#message", "Set up both parents");
  show("label[for=device]", "Render OWNER_KEY");
  show("#unlock", "Create both private links");
  $("#device").required = $("#password").required = true;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    $("#unlock").disabled = true;
    try {
      const { links } = await api("/setup", {
        key: $("#device").value.trim(),
        pin: $("#password").value,
      });
      $("form").reset();
      $("form").hidden = true;
      $("#ready").hidden = false;
      links.forEach((url, i) => {
        const button = document.createElement("button"),
          input = document.createElement("input");
        input.readOnly = true;
        input.setAttribute("aria-label", "Parent " + (i + 1) + " link");
        input.value = url;
        button.textContent = "Copy link for parent " + (i + 1);
        button.onclick = async () => {
          try {
            await navigator.clipboard.writeText(url);
            button.textContent = "Copied link " + (i + 1);
          } catch {
            input.select();
            button.textContent = "Copy the selected link";
          }
        };
        $("#links").append(input, button);
      });
      const expires = new Date(Date.now() + 600000);
      show(
        "#until",
        "Use before " +
          expires.toLocaleTimeString() +
          ". Restarting the server expires unused links.",
      );
      setTimeout(() => {
        $("#links").replaceChildren();
        show("#until", "Links expired. Reload to create new ones.");
      }, 600000);
    } catch (err) {
      show(
        "form p[role=alert]",
        err.status === 429
          ? "Please wait before creating more links."
          : err.status === 401
            ? "Check the owner key and monitor password."
            : "Could not reach setup. Check the Render deployment.",
      );
    } finally {
      $("#unlock").disabled = false;
    }
  };
} else if (manage) {
  locked();
  $("#pair").hidden = false;
  show("#message", "Manage family access");
  show("label[for=device]", "Owner key");
  show(
    "form p[role=alert]",
    "Enter OWNER_KEY from Render, then the monitor password.",
  );
} else if (joining) {
  locked();
  if (/^[a-f0-9]{64}$/.test(invite)) login();
  else {
    show("#message", "Open the original setup link");
    $("#unlock").hidden = true;
  }
} else if (ticket) begin();
else poll();
