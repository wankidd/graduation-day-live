/**
 * VERIFY: Analyst key against GET /api/v3/ping
 * Endpoint confirmed by builder: https://pro-api.coingecko.com/api/v3/ping
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env") });

const base = process.env.CG_BASE_URL ?? "https://pro-api.coingecko.com/api/v3";
const header = process.env.CG_KEY_HEADER ?? "x-cg-pro-api-key";
const key = process.env.COINGECKO_API_KEY ?? "";
const url = `${base.replace(/\/$/, "")}/ping`;

if (!key) {
  console.error("COINGECKO_API_KEY missing in .env");
  process.exit(1);
}

const res = await fetch(url, { headers: { [header]: key } });
const text = await res.text();
let body: unknown;
try {
  body = JSON.parse(text);
} catch {
  body = text;
}

console.log(JSON.stringify({ url, status: res.status, body }, null, 2));
if (!res.ok) process.exit(1);
const says = typeof body === "object" && body && "gecko_says" in body ? (body as { gecko_says: string }).gecko_says : null;
if (!says) {
  console.error("unexpected ping body");
  process.exit(1);
}
console.log("ping ok");
