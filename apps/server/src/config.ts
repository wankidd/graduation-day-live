import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { DEFAULT_THRESHOLDS, type Thresholds } from "@gdl/shared";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
loadEnv({ path: resolve(root, ".env") });

export const ROOT = root;

export const env = {
  port: Number(process.env.PORT ?? 8787),
  apiKey: process.env.COINGECKO_API_KEY ?? "",
  apiTier: (process.env.API_TIER ?? "analyst") as "analyst" | "demo",
  cgBaseUrl: process.env.CG_BASE_URL ?? "https://pro-api.coingecko.com/api/v3",
  cgKeyHeader: process.env.CG_KEY_HEADER ?? "x-cg-pro-api-key",
  cgWsUrl: process.env.CG_WS_URL ?? "wss://stream.coingecko.com/v1",
  detectorMode: (process.env.DETECTOR_MODE ?? "replay") as "ws" | "poll" | "replay",
  networkId: process.env.NETWORK_ID ?? "solana",
  adminToken: process.env.ADMIN_TOKEN ?? "changeme",
  creditBudget: Number(process.env.CREDIT_BUDGET_DAILY ?? 25000),
  rpmLimit: Number(process.env.RPM_LIMIT ?? 400),
};

export function loadThresholds(): Thresholds {
  try {
    const raw = JSON.parse(readFileSync(resolve(root, "config/thresholds.json"), "utf8")) as Partial<Thresholds>;
    return { ...DEFAULT_THRESHOLDS, ...raw };
  } catch {
    return { ...DEFAULT_THRESHOLDS };
  }
}
