import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { ROOT, env } from "./config.js";
import { buildApp } from "./app.js";
import { startSources } from "./runtime.js";

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    minutes: { type: "string", default: "30" },
    out: { type: "string" },
  },
});

const minutes = Number(values.minutes ?? 30);
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = resolve(ROOT, values.out ?? `fixtures/live-${stamp}.jsonl`);

process.env.DETECTOR_MODE = env.apiTier === "demo" ? "poll" : "ws";
const app = await buildApp();
await app.listen({ port: env.port, host: "127.0.0.1" });
console.log(`recording ${minutes} min -> ${out}`);
await startSources({ recordPath: out });
setTimeout(() => {
  console.log("record window closed; stop with Ctrl+C or leave running");
}, minutes * 60_000);
