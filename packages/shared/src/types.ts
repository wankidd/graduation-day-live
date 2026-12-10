export type Source = "ws" | "poll" | "replay";

export type EventType =
  | "GRADUATION"
  | "WHALE_INFLOW"
  | "WHALE_OUTFLOW"
  | "LIQUIDITY_ADD"
  | "LIQUIDITY_REMOVE"
  | "LIQUIDITY_DRIFT"
  | "VOLUME_BURST"
  | "HOLDER_SPIKE"
  | "HOLDER_SHIFT";

export type Authority = "yes" | "no" | "unknown";

export interface Graduation {
  id: string;
  token: string;
  symbol: string | null;
  name: string | null;
  pool: string | null;
  fromPool: string | null;
  dex: string | null;
  graduatedAt: number;
  detectedAt: number;
  source: Source;
  facts: {
    reserveUsd: string | null;
    top10Pct: string | null;
    holdersCount: number | null;
    mintAuthority: Authority;
    freezeAuthority: Authority;
    gtScore: number | null;
  };
}

export interface Evidence {
  source: "ws" | "rest";
  channel?: "G2" | "G4" | "G5";
  endpoint?: string;
  path: string;
  value: string | number | null;
  at: string;
}

export interface BroadcastEvent {
  id: string;
  graduationId: string;
  pool: string;
  type: EventType;
  at: string;
  severity: 1 | 2 | 3;
  metrics: Record<string, number | string | null>;
  evidence: Evidence[];
  txHash?: string;
  replay?: { speed: number };
}

export interface Commentary {
  id: string;
  eventId: string;
  text: string;
  claims: { value: string | number; evidencePath: string }[];
  validated: boolean;
  fallbackUsed: boolean;
  model: string | null;
  audioUrl?: string;
}

export type RoundStatus =
  | "OPEN"
  | "CLOSED"
  | "SETTLING"
  | "SETTLED"
  | "VOID"
  | "FAILED_SETTLE";

export interface Round {
  id: string;
  graduationId: string;
  pool: string;
  token: string;
  kind: 0 | 1 | 2;
  thresholdBps: number;
  opensAt: number;
  closesAt: number;
  resolvesAt: number;
  baselineHash: string;
  status: RoundStatus;
  yes: number;
  no: number;
  outcome?: "YES" | "NO" | "VOID";
  snapshotHash?: string;
  createTx?: string;
  settleTx?: string;
  compressedClock?: { speed: number };
}

export interface Thresholds {
  WHALE_MIN_USD: number;
  WHALE_RESERVE_PCT: number;
  WHALE_COOLDOWN_S: number;
  LIQ_EVENT_PCT: number;
  LIQ_EVENT_COOLDOWN_S: number;
  LIQ_DRIFT_PCT: number;
  LIQ_DRIFT_UP_PCT: number;
  LIQ_DRIFT_COOLDOWN_S: number;
  VOL_BURST_X: number;
  VOL_BURST_MIN_USD: number;
  VOL_BURST_COOLDOWN_S: number;
  BUYER_SPIKE_MIN: number;
  BUYER_SPIKE_X: number;
  BUYER_SPIKE_COOLDOWN_S: number;
  HOLDER_SHIFT_COUNT_PCT: number;
  HOLDER_SHIFT_TOP10_PP: number;
  HOLDER_SHIFT_COOLDOWN_S: number;
}

export interface Candle {
  pool: string;
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ConnectionState {
  ws: "idle" | "connecting" | "open" | "retry";
  lastMs: number | null;
  note: string;
  degrade: 0 | 1 | 2 | 3;
}

export interface AppState {
  mode: "LIVE" | "REPLAY";
  replay?: { speed: number; recordedAt: string; fixture: string };
  spotlight: Graduation[];
  events: BroadcastEvent[];
  commentary: Commentary | null;
  round: Round | null;
  cohort: {
    graduates: number;
    resolved: number;
    held: number;
    heldPct: number | null;
    hours: number;
  };
  credits: { used: number; budget: number };
  waiting: boolean;
  candles: Candle[];
  connection: ConnectionState;
  lastRawGraduation?: unknown;
}

export interface FixtureRecord {
  t_ms: number;
  kind: "ws" | "rest";
  channel?: string;
  endpoint?: string;
  payload: unknown;
  status?: number;
  fetchedAt?: string;
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  WHALE_MIN_USD: 2000,
  WHALE_RESERVE_PCT: 0.02,
  WHALE_COOLDOWN_S: 8,
  LIQ_EVENT_PCT: 0.08,
  LIQ_EVENT_COOLDOWN_S: 30,
  LIQ_DRIFT_PCT: 0.12,
  LIQ_DRIFT_UP_PCT: 0.25,
  LIQ_DRIFT_COOLDOWN_S: 120,
  VOL_BURST_X: 3.0,
  VOL_BURST_MIN_USD: 1500,
  VOL_BURST_COOLDOWN_S: 180,
  BUYER_SPIKE_MIN: 30,
  BUYER_SPIKE_X: 2.0,
  BUYER_SPIKE_COOLDOWN_S: 180,
  HOLDER_SHIFT_COUNT_PCT: 0.25,
  HOLDER_SHIFT_TOP10_PP: 3,
  HOLDER_SHIFT_COOLDOWN_S: 300,
};
