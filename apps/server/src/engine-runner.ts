import {
  commentaryFromEvent,
  createEngineState,
  detect,
  getGraduation,
  type Graduation,
  type Thresholds,
} from "@gdl/shared";
import { publishCommentary, publishEvent, publishGraduation } from "./bus.js";
import { loadThresholds } from "./config.js";
import { pushEvent, store, upsertGraduation } from "./store.js";
import type { SourceHandlers } from "./source.js";

const state = createEngineState();
let thresholds: Thresholds = loadThresholds();
let onGraduation: ((g: Graduation) => void) | null = null;

export function setOnGraduation(fn: (g: Graduation) => void): void {
  onGraduation = fn;
}

export function setThresholds(next: Partial<Thresholds>): Thresholds {
  thresholds = { ...thresholds, ...next };
  return thresholds;
}

export function getThresholds(): Thresholds {
  return thresholds;
}

export function handlers(): SourceHandlers {
  return {
    onWs(channel, payload, tMs) {
      const ch = channel === "G2" || channel === "OnchainTrade" ? "G2"
        : channel === "G4" || channel === "OnchainNewToken" ? "G4"
        : channel === "G5" || channel === "OnchainPoolStats" ? "G5"
        : (payload as { c?: string })?.c === "G2" ? "G2"
        : (payload as { c?: string })?.c === "G4" ? "G4"
        : (payload as { c?: string })?.c === "G5" ? "G5"
        : undefined;
      run({ kind: "ws", channel: ch, payload, atMs: tMs, source: store.mode === "REPLAY" ? "replay" : "ws" });
    },
    onRest(endpoint, payload, tMs) {
      run({ kind: "rest", endpoint, payload, atMs: tMs, source: store.mode === "REPLAY" ? "replay" : "ws" });
    },
  };
}

function run(input: Parameters<typeof detect>[1]): void {
  const events = detect(state, input, thresholds);
  for (const event of events) {
    if (store.replay) event.replay = { speed: store.replay.speed };
    pushEvent(event);
    publishEvent(event);
    if (event.type === "GRADUATION") {
      const g = getGraduation(state, String(event.metrics.token ?? "")) ??
        getGraduation(state, event.pool);
      if (g) {
        upsertGraduation(g);
        publishGraduation(g);
        onGraduation?.(g);
      }
    } else {
      const g = getGraduation(state, event.pool);
      if (g) upsertGraduation(g);
    }
    const c = commentaryFromEvent(event);
    store.commentary = c;
    publishCommentary(c);
  }
  if (input.kind === "rest") {
    const token = input.endpoint?.split("/tokens/")[1]?.split("/")[0];
    const pool = input.endpoint?.split("/pools/")[1]?.split("/")[0]?.split("?")[0];
    const g = (token && getGraduation(state, token)) || (pool && getGraduation(state, pool));
    if (g) upsertGraduation(g);
  }
}

export { state as engineState };
