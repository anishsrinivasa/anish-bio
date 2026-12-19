# billu monitor

A single-person, read-only family dashboard and an iPhone relay. Independent of the static site in the parent directory. No personal measurements, secrets or accounts are shipped. This branch is public. Keep the runtime and private files outside the website's document root.

## Quick start

[Deploy to Render](https://render.com/deploy?repo=https://github.com/anishsrinivasa/anish-bio/tree/family-pulse) using the branch blueprint. Enter PASSCODE privately in Render. The service creates the three random keys. Find them in the service Environment tab. Use https://billu-monitor.onrender.com in the relay. Open https://anish.bio/health/ and enter the family password in the native prompt (visible while typing). A single-use ticket expires after three minutes. For a new browser use the family setup link below or enter VIEW_KEY yourself. Only enter a key after checking that address.

The free service is for testing. Cold starts can interrupt uploads. Local SQLite data, including the WHOOP connection, can disappear on sleep, redeploy or restart. For long-term use attach persistent storage and set DATA to its writable mount path, or use the self-hosted instructions below. Keep automatic deployments off unless you trust changes to this branch.

## Automatic family pairing

For two parents, open https://billu-monitor.onrender.com/setup and enter OWNER_KEY and the monitor password. The server creates both links at once without opening an owner session. For a single link, visit https://billu-monitor.onrender.com/manage and enter OWNER_KEY privately, then the family password. Select Create setup link and Copy link for each parent separately. Send each link privately. Have them open it in their regular browser and enter the password. Afterwards bookmark https://anish.bio/health/ in that same browser. A private window or an in-app browser may not retain the pairing.

Each link is a secret until consumed. It expires after ten minutes or a server restart. Only share with someone who should see all shared readings and location. Rotate VIEW_KEY and restart to revoke all devices if necessary.

## Preview and run

The static /health/ page sends the password only to the configured HTTPS server. The server verifies the password and device pairing before returning live data. The local app can also be opened directly after setup.

From this directory with Node 24, no npm dependencies needed:

```sh
node --test test.mjs
node setup.mjs
# Edit .env and set PASSCODE to your chosen family passcode.
node --env-file=.env server.mjs
```

Open http://localhost:3030 and enter VIEW_KEY from .env plus PASSCODE. The server starts empty. setup.mjs refuses to overwrite existing keys. OWNER_KEY lets you connect WHOOP. RELAY_KEY only writes readings and positions. Give parents separate setup links and the passcode privately. Never share the owner or relay keys. The shared viewer key grants access to **both** heart rate and any location you share. Rotate it and restart to revoke all viewer sessions. Viewer sessions last 12 hours and owner sessions last 30 minutes. A separate HttpOnly pairing cookie lets viewers re-enter just the passcode for up to 90 days. Sign out and select Forget this device to remove pairing. Restarting clears sessions and unused invitations. Signed pairing cookies remain valid if the keys stay the same.

## Remote access

Use one always-on Node process with persistent private storage. Static hosting alone cannot run this server. Set ORIGIN in .env to your dedicated HTTPS origin without a trailing slash, for example https://health.example.org. Point DNS at your host. Keep the app on loopback behind a TLS reverse proxy. Example for Caddy on the same host:

```
health.example.org {
    reverse_proxy 127.0.0.1:3030
}
```

Either run the Node command above under a service manager or run these commands from this directory on the host after configuring .env:

```sh
docker build -t family-pulse .
docker run -d --name family-pulse --restart unless-stopped --env-file .env -p 127.0.0.1:3030:3030 -v pulse-data:/app/data family-pulse
```

Use a separate encrypted disk or volume. SQLite holds roughly 24 hours of readings and optional OAuth tokens in plaintext. Protect data files, backups and environment variables. Disable request logging of callback URLs, headers and bodies at the proxy and hosting provider. Do not expose port 3030 directly. Keep one replica because sessions, the current location and OAuth refresh coordination are in memory. Recreate the container after changing environment variables.

## iPhone

With Xcode and Homebrew installed on your Mac:

```sh
brew install xcodegen
cd ios
xcodegen generate
open BilluMonitor.xcodeproj
```

1. In Xcode Settings → Accounts add your Apple Account. Connect your unlocked iPhone by cable and trust the Mac. Select the BilluMonitor target → Signing & Capabilities → Automatically manage signing. Select your signing team and a unique bundle identifier. Select the phone as destination. Enable Settings → Privacy & Security → Developer Mode on the phone if prompted, restart and confirm. Run with Command-R. Use the HTTPS origin without a trailing slash and RELAY_KEY. The relay keeps these in memory.
2. In the WHOOP app look under More → Device Settings → Broadcast Heart Rate and switch it on. Bluetooth heart rate works without a WHOOP developer account. Turn on Share heart rate and select your own device. Compare readings with WHOOP. The app accepts standard Bluetooth Heart Rate Service notifications and forwards at most one reading every five seconds.
3. Optionally enable Share my location while the app is visible. Allow location while using the app. The background indicator is enabled. The relay forwards new fixes at most once every 15 seconds. This works independently of WHOOP. A precise position is sensitive, and continuous GPS uses battery.
4. Open the dashboard on a second device. Test with the iPhone locked, then test disconnecting Bluetooth, disabling the network and switching sharing off. iOS may interrupt delivery. After force-quitting or restarting, reopen the relay and start sharing again.

The dashboard polls every five seconds. BPM blanks after 30 seconds without a fresh reading. Location shows coordinates, accuracy and age. Only the latest fix lives in server memory. Turning sharing off sends a clear request. If offline, a fix expires after two minutes. Loading the embedded map sends the fix to Google. The pin updates in discrete steps with new positions. Existing screenshots or map history cannot be revoked. No emergency detection or alerts.

## Optional WHOOP summary

Register an app in the [WHOOP developer dashboard](https://developer-dashboard.whoop.com/) with the exact redirect URI ORIGIN followed by /callback. Enable read:cycles, read:recovery and read:sleep. Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET privately in .env and restart. On an unpaired browser sign in with OWNER_KEY and PASSCODE, choose Connect WHOOP, approve the offline and read scopes, then sign out. Reconnect if refresh fails. To disconnect, revoke the app at WHOOP, remove its credentials, stop the server and remove the auth row from SQLite or discard the volume if you also want to delete all readings.

The summary uses WHOOP v2 and refreshes about every five minutes while viewed. Dates refer to sleep end or record updates. Missing scores stay blank. Live heart rate comes from the phone, independently of OAuth.

## Verification

Node tests cover access boundaries, stale uploads, out-of-order location after stop and summary parsing. Test OAuth with your own app and the native relay on your own hardware before relying on it for check-ins.
