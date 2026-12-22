/** npm run setup: creates .env.local with a random admin password. Never overwrites an existing one. */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  console.log(".env.local is already there, so nothing was changed.");
} else {
  const text = readFileSync(".env.example", "utf8")
    .replace("ADMIN_USERNAME=", "ADMIN_USERNAME=diyacloset")
    .replace("ADMIN_PASSWORD=", `ADMIN_PASSWORD=${randomBytes(12).toString("base64url")}`)
    .replace("SESSION_SECRET=", `SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
  writeFileSync(".env.local", text, { mode: 0o600 });
  console.log("Done. Your admin login is in the file .env.local (ADMIN_USERNAME and ADMIN_PASSWORD).\nNow run: npm run dev");
}
