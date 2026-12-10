import { env, ROOT } from "./config.js";
import { buildApp } from "./app.js";
import { startReplayIfNeeded } from "./replay-cli.js";
import { startSources } from "./runtime.js";
import { resolve } from "node:path";

const app = await buildApp();
const shutdown = async () => {
  try {
    await app.close();
  } finally {
    process.exit(0);
  }
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
await app.listen({ port: env.port, host: "127.0.0.1" });
app.log.info(`server on :${env.port} mode=${env.detectorMode}`);

if (env.detectorMode === "replay") {
  const fixture = process.env.FIXTURE ?? "demo-a";
  const speed = Number(process.env.REPLAY_SPEED ?? 10);
  await startReplayIfNeeded(fixture, speed);
} else {
  const recordPath = process.env.RECORD_OUT
    ? resolve(ROOT, process.env.RECORD_OUT)
    : undefined;
  await startSources({ recordPath });
}
