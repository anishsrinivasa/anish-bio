# Family Pulse

A single-person, read-only family dashboard and an iPhone relay. Independent of the static site in the parent directory. No personal measurements, secrets or accounts are shipped. This branch is public. Keep the runtime and private files outside the website's document root.

## Preview and run

Open web/index.html directly from disk for simulated data. Over HTTP the app never falls back to sample data.

From this directory with Node 24, no npm dependencies needed:

```sh
node --test test.mjs
node setup.mjs
node --env-file=.env server.mjs
```

Open http://localhost:3030 and use VIEW_KEY from .env. The server starts empty. setup.mjs refuses to overwrite existing keys. OWNER_KEY lets you connect WHOOP. RELAY_KEY only writes readings and positions. Give parents only VIEW_KEY through a private channel. The shared viewer key grants access to **both** heart rate and any location you share. Rotate it and restart to revoke all viewer sessions. Viewer cookies last seven days, owner cookies 30 minutes. A restart signs everyone out.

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
open FamilyPulse.xcodeproj
```

1. Select your signing team and a unique bundle identifier. Build and run on your physical iPhone (iOS 17+). Use the HTTPS origin without a trailing slash and RELAY_KEY. The relay keeps these in memory.
2. Enable HR Broadcast in WHOOP. Turn on Share heart rate and select your own device. Compare readings with WHOOP. The app accepts standard Bluetooth Heart Rate Service notifications and forwards at most one reading every five seconds.
3. Optionally enable Share my location while the app is visible. Allow location while using the app. The background indicator is enabled. The relay forwards new fixes at most once every 15 seconds. This works independently of WHOOP. A precise position is sensitive, and continuous GPS uses battery.
4. Open the dashboard on a second device. Test with the iPhone locked, then test disconnecting Bluetooth, disabling the network and switching sharing off. iOS may interrupt delivery. After force-quitting or restarting, reopen the relay and start sharing again.

The dashboard polls every five seconds. BPM blanks after 30 seconds without a fresh reading. Location shows coordinates, accuracy and age. Only the latest fix lives in server memory. Turning sharing off sends a clear request. If offline, a fix expires after two minutes. Opening Apple Maps sends that fix to Apple. Existing screenshots or map history cannot be revoked. No emergency detection or alerts.

## Optional WHOOP summary

Register an app in the [WHOOP developer dashboard](https://developer-dashboard.whoop.com/) with the exact redirect URI ORIGIN followed by /callback. Enable read:cycles, read:recovery and read:sleep. Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET privately in .env and restart. Sign in with OWNER_KEY, choose Connect WHOOP, approve the offline and read scopes, then sign out. Reconnect if refresh fails. To disconnect, revoke the app at WHOOP, remove its credentials, stop the server and remove the auth row from SQLite or discard the volume if you also want to delete all readings.

The summary uses WHOOP v2 and refreshes about every five minutes while viewed. Dates refer to sleep end or record updates. Missing scores stay blank. Live heart rate comes from the phone, independently of OAuth.

## Verification

Node tests cover access boundaries, stale uploads, out-of-order location after stop and summary parsing. Test OAuth with your own app and the native relay on your own hardware before relying on it for check-ins.
