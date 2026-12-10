import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { ROOT, env } from "./config.js";
import { buildApp } from "./app.js";
import { handlers } from "./engine-runner.js";
import { ReplaySource } from "./replay-source.js";
import { store } from "./store.js";

function fixturePath(name: string): string {
  const file = name.endsWith(".jsonl") ? name : `${name}.jsonl`;
  const p1 = resolve(ROOT, "fixtures", file);
  if (existsSync(p1)) return p1;
  const p2 = resolve(ROOT, file);
  return p2;
}

export async function startReplayIfNeeded(name: string, speed: number): Promise<void> {
  const file = fixturePath(name);
  if (!existsSync(file)) {
    console.warn(`fixture not found: ${file}`);
    return;
  }
  store.mode = "REPLAY";
  store.replay = {
    speed,
    recordedAt: "2026-12-08 (hand-built from CoinGecko docs examples)",
    fixture: name,
  };
  const source = new ReplaySource(file, speed);
  await source.start(handlers());
}

async function main() {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      fixture: { type: "string", default: "demo-a" },
      speed: { type: "string", default: "10" },
    },
  });
  const speed = Number(values.speed ?? 10);
  process.env.DETECTOR_MODE = "replay";
  const app = await buildApp();
  await app.listen({ port: env.port, host: "127.0.0.1" });
  console.log(`replay server :${env.port} fixture=${values.fixture} speed=${speed}`);
  await startReplayIfNeeded(values.fixture ?? "demo-a", speed);
}

const isDirect = process.argv[1]?.includes("replay-cli");
if (isDirect) {
  await main();
}
