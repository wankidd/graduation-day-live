import type {
  BroadcastEvent,
  EventType,
  Evidence,
  Graduation,
  Source,
  Thresholds,
} from "./types.js";
import { DEFAULT_THRESHOLDS } from "./types.js";
import { parseG2, parseG4, parseG5, poolRestSchema, tokenInfoRestSchema } from "./schemas.js";
import { shortId } from "./hash.js";

export interface DetectInput {
  kind: "ws" | "rest";
  channel?: "G2" | "G4" | "G5";
  endpoint?: string;
  payload: unknown;
  atMs: number;
  source?: Source;
}

export interface StatsSnap {
  atMs: number;
  m5by: number;
  m5vol: number;
  m30vol: number;
}

export interface EngineState {
  reserveUsd: Record<string, number>;
  reserveHistory: Record<string, Array<{ atMs: number; usd: number }>>;
  lastCooldown: Record<string, number>;
  statsHistory: Record<string, StatsSnap[]>;
  graduationByToken: Record<string, Graduation>;
  graduationByPool: Record<string, Graduation>;
  seenTokens: Set<string>;
  seenTx: Set<string>;
}

export function createEngineState(): EngineState {
  return {
    reserveUsd: {},
    reserveHistory: {},
    lastCooldown: {},
    statsHistory: {},
    graduationByToken: {},
    graduationByPool: {},
    seenTokens: new Set(),
    seenTx: new Set(),
  };
}

function iso(atMs: number): string {
  return new Date(atMs).toISOString();
}

function n(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function cooled(state: EngineState, key: string, atMs: number, cooldownS: number): boolean {
  const last = state.lastCooldown[key];
  if (last !== undefined && atMs - last < cooldownS * 1000) return true;
  return false;
}

function markCooldown(state: EngineState, key: string, atMs: number): void {
  state.lastCooldown[key] = atMs;
}

function authorityFrom(value: string | null | undefined): Graduation["facts"]["mintAuthority"] {
  if (value === undefined) return "unknown";
  if (value === null || value === "" || value === "0") return "no";
  return "yes";
}

function makeEvent(partial: Omit<BroadcastEvent, "id"> & { id?: string }): BroadcastEvent {
  const id =
    partial.id ??
    shortId(`${partial.type}:${partial.pool}:${partial.at}:${partial.txHash ?? ""}`);
  return { ...partial, id };
}

function ev(
  source: Evidence["source"],
  path: string,
  value: string | number | null,
  atMs: number,
  extra?: Partial<Evidence>,
): Evidence {
  return { source, path, value, at: iso(atMs), ...extra };
}

export function detect(
  state: EngineState,
  input: DetectInput,
  thresholds: Thresholds = DEFAULT_THRESHOLDS,
): BroadcastEvent[] {
  const out: BroadcastEvent[] = [];
  if (input.kind === "ws" && (input.channel === "G4" || looksG4(input.payload))) {
    out.push(...detectGraduation(state, input, thresholds));
  }
  if (input.kind === "ws" && (input.channel === "G2" || looksG2(input.payload))) {
    out.push(...detectWhale(state, input, thresholds));
  }
  if (input.kind === "ws" && (input.channel === "G5" || looksG5(input.payload))) {
    out.push(...detectStats(state, input, thresholds));
  }
  if (input.kind === "rest" && input.endpoint) {
    out.push(...ingestRest(state, input, thresholds));
  }
  return out;
}

function looksG4(p: unknown): boolean {
  return typeof p === "object" && p !== null && (p as { c?: string }).c === "G4";
}
function looksG2(p: unknown): boolean {
  return typeof p === "object" && p !== null && (p as { c?: string }).c === "G2";
}
function looksG5(p: unknown): boolean {
  return typeof p === "object" && p !== null && (p as { c?: string }).c === "G5";
}

function detectGraduation(state: EngineState, input: DetectInput, _t: Thresholds): BroadcastEvent[] {
  const parsed = parseG4(input.payload);
  if (!parsed || parsed.ty !== "launchpad_graduated") return [];
  const token = parsed.ta;
  if (state.seenTokens.has(token)) return [];
  state.seenTokens.add(token);

  const graduatedAt = n(parsed.t);
  const atMs = graduatedAt > 1e12 ? graduatedAt : graduatedAt * 1000;
  const eventAt = atMs || input.atMs;
  const id = shortId(`${token}:${graduatedAt}`);
  const pool = parsed.pa ?? null;
  const graduation: Graduation = {
    id,
    token,
    symbol: parsed.tsy ?? null,
    name: parsed.tn ?? null,
    pool,
    fromPool: parsed.fpa ?? null,
    dex: null,
    graduatedAt,
    detectedAt: input.atMs,
    source: input.source ?? (input.kind === "ws" ? "ws" : "replay"),
    facts: {
      reserveUsd: null,
      top10Pct: null,
      holdersCount: null,
      mintAuthority: "unknown",
      freezeAuthority: "unknown",
      gtScore: null,
    },
  };
  state.graduationByToken[token] = graduation;
  if (pool) state.graduationByPool[pool] = graduation;

  return [
    makeEvent({
      graduationId: id,
      pool: pool ?? "",
      type: "GRADUATION",
      at: iso(eventAt),
      severity: 3,
      metrics: {
        token,
        name: graduation.name,
        symbol: graduation.symbol,
        pool,
        fromPool: graduation.fromPool,
        graduatedAt,
      },
      evidence: [
        ev("ws", "ty", parsed.ty, eventAt, { channel: "G4" }),
        ev("ws", "ta", parsed.ta, eventAt, { channel: "G4" }),
        ev("ws", "tn", parsed.tn ?? null, eventAt, { channel: "G4" }),
        ev("ws", "tsy", parsed.tsy ?? null, eventAt, { channel: "G4" }),
        ev("ws", "pa", parsed.pa ?? null, eventAt, { channel: "G4" }),
        ev("ws", "fpa", parsed.fpa ?? null, eventAt, { channel: "G4" }),
        ev("ws", "t", graduatedAt, eventAt, { channel: "G4" }),
      ],
    }),
  ];
}

function detectWhale(state: EngineState, input: DetectInput, th: Thresholds): BroadcastEvent[] {
  const parsed = parseG2(input.payload);
  if (!parsed) return [];
  const vo = n(parsed.vo);
  const pool = parsed.pa;
  const tx = parsed.tx;
  if (tx && state.seenTx.has(tx)) return [];
  if (tx) state.seenTx.add(tx);

  const tMs = n(parsed.t) > 1e11 ? n(parsed.t) : input.atMs;
  const reserve = state.reserveUsd[pool];
  const usdOk = vo >= th.WHALE_MIN_USD;
  const pctOk = reserve === undefined ? true : vo >= th.WHALE_RESERVE_PCT * reserve;
  if (!usdOk || !pctOk) return [];

  const inflow = parsed.ty === "b" || parsed.ty === "buy";
  const type: EventType = inflow ? "WHALE_INFLOW" : "WHALE_OUTFLOW";
  const cdKey = `${pool}:${type}`;
  if (cooled(state, cdKey, tMs, th.WHALE_COOLDOWN_S)) return [];
  markCooldown(state, cdKey, tMs);

  const grad = state.graduationByPool[pool];
  const reservePct = reserve ? (vo / reserve) * 100 : null;

  return [
    makeEvent({
      graduationId: grad?.id ?? "unknown",
      pool,
      type,
      at: iso(tMs),
      severity: 2,
      txHash: tx,
      metrics: {
        vo,
        reserveUsd: reserve ?? null,
        reservePct: reservePct !== null ? Math.round(reservePct * 10) / 10 : null,
        side: inflow ? "inflow" : "outflow",
        wallet: parsed.va ?? null,
        priceUsd: parsed.pu ?? null,
      },
      evidence: [
        ev("ws", "ty", parsed.ty, tMs, { channel: "G2" }),
        ev("ws", "vo", vo, tMs, { channel: "G2" }),
        ev("ws", "pa", pool, tMs, { channel: "G2" }),
        ev("ws", "tx", tx ?? null, tMs, { channel: "G2" }),
        ...(reserve !== undefined
          ? [ev("rest", "reserve_in_usd", reserve, tMs, { endpoint: "pool" })]
          : []),
      ],
    }),
  ];
}

function detectStats(state: EngineState, input: DetectInput, th: Thresholds): BroadcastEvent[] {
  const parsed = parseG5(input.payload);
  if (!parsed) return [];
  const pool = parsed.pa;
  const tSec = n(parsed.t);
  const atMs = tSec > 1e12 ? tSec : tSec * 1000 || input.atMs;
  const m5vol = n(parsed.m5?.bvo) + n(parsed.m5?.svo);
  const m30vol = n(parsed.m30?.bvo) + n(parsed.m30?.svo);
  const m5by = n(parsed.m5?.by);
  const snap: StatsSnap = { atMs, m5by, m5vol, m30vol };
  const hist = (state.statsHistory[pool] ??= []);
  const prev = [...hist].reverse().find((s) => atMs - s.atMs >= 60_000);
  hist.push(snap);
  if (hist.length > 40) hist.shift();

  const out: BroadcastEvent[] = [];
  const grad = state.graduationByPool[pool];
  const graduationId = grad?.id ?? "unknown";

  const remainder = m30vol - m5vol;
  const baseline = remainder > 0 ? remainder / 5 : 0;
  if (
    m5vol >= th.VOL_BURST_MIN_USD &&
    baseline > 0 &&
    m5vol >= th.VOL_BURST_X * baseline &&
    !cooled(state, `${pool}:VOLUME_BURST`, atMs, th.VOL_BURST_COOLDOWN_S)
  ) {
    markCooldown(state, `${pool}:VOLUME_BURST`, atMs);
    const x = Math.round((m5vol / baseline) * 10) / 10;
    out.push(
      makeEvent({
        graduationId,
        pool,
        type: "VOLUME_BURST",
        at: iso(atMs),
        severity: 2,
        metrics: { m5vol, m30vol, x, baseline: Math.round(baseline * 100) / 100 },
        evidence: [
          ev("ws", "m5.bvo", parsed.m5?.bvo ?? null, atMs, { channel: "G5" }),
          ev("ws", "m5.svo", parsed.m5?.svo ?? null, atMs, { channel: "G5" }),
          ev("ws", "m30.bvo", parsed.m30?.bvo ?? null, atMs, { channel: "G5" }),
          ev("ws", "m30.svo", parsed.m30?.svo ?? null, atMs, { channel: "G5" }),
          ev("ws", "x", x, atMs, { channel: "G5" }),
        ],
      }),
    );
  }

  if (
    prev &&
    m5by >= th.BUYER_SPIKE_MIN &&
    m5by >= th.BUYER_SPIKE_X * prev.m5by &&
    prev.m5by > 0 &&
    !cooled(state, `${pool}:HOLDER_SPIKE`, atMs, th.BUYER_SPIKE_COOLDOWN_S)
  ) {
    markCooldown(state, `${pool}:HOLDER_SPIKE`, atMs);
    const x = Math.round((m5by / prev.m5by) * 10) / 10;
    out.push(
      makeEvent({
        graduationId,
        pool,
        type: "HOLDER_SPIKE",
        at: iso(atMs),
        severity: 1,
        metrics: { m5by, prevBy: prev.m5by, x },
        evidence: [
          ev("ws", "m5.by", m5by, atMs, { channel: "G5" }),
          ev("ws", "prev.m5.by", prev.m5by, prev.atMs, { channel: "G5" }),
        ],
      }),
    );
  }

  return out;
}

function detectLiquidityEvents(
  state: EngineState,
  input: DetectInput,
  th: Thresholds,
  endpoint: string,
): BroadcastEvent[] {
  const payload = input.payload as { data?: unknown };
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const pool = endpoint.split("/pools/")[1]?.split("/")[0]?.split("?")[0] ?? "";
  const out: BroadcastEvent[] = [];
  const reserve = state.reserveUsd[pool];
  const grad = state.graduationByPool[pool];
  for (const row of rows) {
    const attrs = (row as { attributes?: Record<string, unknown> }).attributes ?? {};
    const kind = String(attrs.kind ?? "");
    const vol = Number(attrs.volume_in_usd);
    const tx = typeof attrs.tx_hash === "string" ? attrs.tx_hash : undefined;
    if (tx && state.seenTx.has(tx)) continue;
    if (tx) state.seenTx.add(tx);
    if (!Number.isFinite(vol)) continue;
    const type: EventType | null = kind === "remove" ? "LIQUIDITY_REMOVE" : kind === "add" ? "LIQUIDITY_ADD" : null;
    if (!type) continue;
    if (reserve !== undefined && vol < th.LIQ_EVENT_PCT * reserve) continue;
    if (cooled(state, `${pool}:${type}`, input.atMs, th.LIQ_EVENT_COOLDOWN_S)) continue;
    markCooldown(state, `${pool}:${type}`, input.atMs);
    out.push(
      makeEvent({
        graduationId: grad?.id ?? "unknown",
        pool,
        type,
        at: iso(input.atMs),
        severity: kind === "remove" ? 3 : 2,
        txHash: tx,
        metrics: { volumeUsd: vol, kind },
        evidence: [
          ev("rest", "kind", kind, input.atMs, { endpoint }),
          ev("rest", "volume_in_usd", vol, input.atMs, { endpoint }),
          ev("rest", "tx_hash", tx ?? null, input.atMs, { endpoint }),
        ],
      }),
    );
  }
  return out;
}

function ingestRest(state: EngineState, input: DetectInput, th: Thresholds): BroadcastEvent[] {
  const endpoint = input.endpoint ?? "";
  const out: BroadcastEvent[] = [];

  if (endpoint.includes("/liquidity_events")) {
    out.push(...detectLiquidityEvents(state, input, th, endpoint));
  } else if (
    endpoint.includes("/pools/") &&
    !endpoint.includes("/ohlcv") &&
    !endpoint.includes("/trades")
  ) {
    const parsed = poolRestSchema.safeParse(input.payload);
    if (parsed.success) {
      const attrs = parsed.data.data.attributes;
      const reserveRaw = attrs?.reserve_in_usd;
      const reserve = reserveRaw == null ? null : Number(reserveRaw);
      const pool =
        parsed.data.data.attributes?.address ??
        parsed.data.data.id ??
        endpoint.split("/pools/")[1]?.split("?")[0] ??
        "";
      const dex = parsed.data.data.relationships?.dex?.data?.id ?? null;
      const grad = state.graduationByPool[pool] ?? Object.values(state.graduationByPool)[0];
      if (grad && dex && !grad.dex) grad.dex = dex;
      if (pool && reserve !== null && Number.isFinite(reserve)) {
        const hist = (state.reserveHistory[pool] ??= []);
        const fiveMinAgo = hist.filter((h) => input.atMs - h.atMs >= 5 * 60 * 1000).at(-1);
        state.reserveUsd[pool] = reserve;
        hist.push({ atMs: input.atMs, usd: reserve });
        if (grad) grad.facts.reserveUsd = String(reserveRaw);
        if (fiveMinAgo) {
          const change = (reserve - fiveMinAgo.usd) / fiveMinAgo.usd;
          const drop = change <= -th.LIQ_DRIFT_PCT;
          const jump = change >= th.LIQ_DRIFT_UP_PCT;
          if (
            (drop || jump) &&
            !cooled(state, `${pool}:LIQUIDITY_DRIFT`, input.atMs, th.LIQ_DRIFT_COOLDOWN_S)
          ) {
            markCooldown(state, `${pool}:LIQUIDITY_DRIFT`, input.atMs);
            const changePct = Math.round(change * 1000) / 10;
            out.push(
              makeEvent({
                graduationId: grad?.id ?? "unknown",
                pool,
                type: "LIQUIDITY_DRIFT",
                at: iso(input.atMs),
                severity: drop ? 3 : 2,
                metrics: {
                  reserveUsd: reserve,
                  prevReserveUsd: fiveMinAgo.usd,
                  changePct,
                },
                evidence: [
                  ev("rest", "reserve_in_usd", reserve, input.atMs, { endpoint }),
                  ev("rest", "prev.reserve_in_usd", fiveMinAgo.usd, fiveMinAgo.atMs, { endpoint }),
                  ev("rest", "changePct", changePct, input.atMs, { endpoint }),
                ],
              }),
            );
          }
        }
      }
    }
  }

  if (endpoint.includes("/tokens/") && endpoint.includes("/info")) {
    const parsed = tokenInfoRestSchema.safeParse(input.payload);
    if (parsed.success) {
      const attrs = parsed.data.data.attributes;
      const dest = attrs?.launchpad_details?.migrated_destination_pool_address;
      const token = endpoint.split("/tokens/")[1]?.split("/")[0] ?? "";
      const grad = state.graduationByToken[token];
      if (grad) {
        if (!grad.pool && dest) {
          grad.pool = dest;
          state.graduationByPool[dest] = grad;
        }
        if (attrs?.gt_score != null) grad.facts.gtScore = attrs.gt_score;
        if (attrs?.holders?.count != null) grad.facts.holdersCount = attrs.holders.count;
        const top10 = attrs?.holders?.distribution_percentage?.top_10;
        if (top10 != null) grad.facts.top10Pct = String(top10);
        grad.facts.mintAuthority = authorityFrom(attrs?.mint_authority);
        grad.facts.freezeAuthority = authorityFrom(attrs?.freeze_authority);
        if (attrs?.name && !grad.name) grad.name = attrs.name;
        if (attrs?.symbol && !grad.symbol) grad.symbol = attrs.symbol;
      }
    }
  }

  return out;
}

export function getGraduation(state: EngineState, tokenOrPool: string): Graduation | undefined {
  return state.graduationByToken[tokenOrPool] ?? state.graduationByPool[tokenOrPool];
}
