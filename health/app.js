const host = "https://billu-monitor.onrender.com";
const panel = document.querySelector("main"),
  button = document.querySelector("button"),
  link = document.querySelector("a");
function statusText(message, retry = false, direct = false) {
  panel.hidden = false;
  panel.querySelector("p").textContent = message;
  button.hidden = !retry;
  link.hidden = !direct;
}
async function unlock() {
  const pin = window.prompt("Enter the billu monitor password");
  if (!pin) return statusText("billu monitor is locked.", true);
  statusText("Opening billu monitor…");
  const slow = setTimeout(
    () => statusText("The server is waking up. This can take a minute."),
    6000,
  );
  try {
    const response = await fetch(host + "/entry", {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      body: new URLSearchParams({ pin }),
      signal: AbortSignal.timeout(95000),
    });
    if (response.status === 401) return statusText("Incorrect password.", true);
    if (response.status === 429)
      return statusText("Too many attempts. Try again in a minute.", true);
    if (!response.ok) throw Error();
    const { ticket } = await response.json();
    if (!/^[0-9a-f]{64}$/.test(ticket)) throw Error();
    location.replace(host + "/#entry=" + ticket);
  } catch {
    statusText(
      "Couldn’t reach the monitor. Try again or open it directly.",
      true,
      true,
    );
  } finally {
    clearTimeout(slow);
  }
}
button.onclick = unlock;
if (window === window.top) unlock();
