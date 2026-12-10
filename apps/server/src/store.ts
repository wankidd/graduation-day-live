import type {
  AppState,
  BroadcastEvent,
  Candle,
  Commentary,
  ConnectionState,
  Graduation,
} from "@gdl/shared";
import { env } from "./config.js";

const MAX_EVENTS = 50;

export const store: {
  mode: "LIVE" | "REPLAY";
  replay: AppState["replay"];
  graduations: Graduation[];
  events: BroadcastEvent[];
  commentary: Commentary | null;
  waiting: boolean;
  candles: Candle[];
  connection: ConnectionState;
  credits: { used: number; budget: number; degrade: 0 | 1 | 2 | 3 };
  lastRawGraduation?: unknown;
} = {
  mode: env.detectorMode === "replay" ? "REPLAY" : "LIVE",
  replay: undefined,
  graduations: [],
  events: [],
  commentary: null,
  waiting: true,
  candles: [],
  connection: { ws: "idle", lastMs: null, note: "boot", degrade: 0 },
  credits: { used: 0, budget: env.creditBudget, degrade: 0 },
};

export function upsertGraduation(g: Graduation): void {
  const i = store.graduations.findIndex((x) => x.id === g.id);
  if (i >= 0) store.graduations[i] = g;
  else store.graduations.unshift(g);
  store.waiting = false;
}

export function pushEvent(e: BroadcastEvent): void {
  store.events.unshift(e);
  if (store.events.length > MAX_EVENTS) store.events.length = MAX_EVENTS;
}

export function snapshot(): AppState {
  return {
    mode: store.mode,
    replay: store.replay,
    spotlight: store.graduations.slice(0, 2),
    events: store.events.slice(0, 20),
    commentary: store.commentary,
    round: null,
    cohort: { graduates: store.graduations.length, resolved: 0, held: 0, heldPct: null, hours: 24 },
    credits: store.credits,
    waiting: store.waiting && store.graduations.length === 0,
    candles: store.candles,
    connection: store.connection,
    lastRawGraduation: store.lastRawGraduation,
  };
}
