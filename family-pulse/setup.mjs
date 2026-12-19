import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const key = () => randomBytes(24).toString("base64url");
writeFileSync(
  ".env",
  `ORIGIN=http://localhost:3030
PASSCODE=
VIEW_KEY=${key()}
RELAY_KEY=${key()}
OWNER_KEY=${key()}
WHOOP_CLIENT_ID=
WHOOP_CLIENT_SECRET=
`,
  { flag: "wx", mode: 0o600 },
);
console.log("Generated .env. Set PASSCODE before running. Keep it private.");
