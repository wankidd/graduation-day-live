import {
  applyTrade,
  fromOhlcvList,
  getGraduation,
  ohlcvRows,
  parseG2,
  type Candle,
  type Graduation,
  CreditGuard,
} from "@gdl/shared";
import { publish, publishGraduation } from "./bus.js";
import { env } from "./config.js";
import { engineState, handlers as engineHandlers, setOnGraduation } from "./engine-runner.js";
import { LiveSource } from "./live-source.js";
import { log } from "./logger.js";
import { PollSource } from "./poller.js";
import { Recorder } from "./recorder.js";
import { bareId, CgRest } from "./rest.js";
import type { Source, SourceHandlers } from "./source.js";
import { snapshot, store } from "./store.js";

const POLLS = new Map<string, ReturnType<typeof setInterval>>();
let live: LiveSource | null = null;
let rest: CgRest | null = null;
const credits = new CreditGuard(env.creditBudget, env.rpmLimit);
const candles: Candle[] = [];
const spotlight = new Set<string>();
const watch = new Set<string>();
let lastChartRefresh = 0;

export function getCredits(): CreditGuard {
  return credits;
}

export function getCandles(): Candle[] {
  return candles;
}

export async function startSources(opts?: { recordPath?: string }): Promise<void> {
  const recorder = opts?.recordPath ? new Recorder(opts.recordPath) : undefined;
  if (recorder) log.info({ file: opts?.recordPath }, "recording");
  rest = new CgRest(credits, recorder);
  const inner = engineHandlers();

  const wrapped: SourceHandlers = {
    onWs(channel, payload, tMs) {
      inner.onWs(channel, payload, tMs);
      ingestCandle(payload);
    },
    onRest(endpoint, payload, tMs) {
      inner.onRest(endpoint, payload, tMs);
    },
  };

  setOnGraduation((g) => {
    void onGraduation(g);
  });

  let source: Source;
  if (env.detectorMode === "poll") {
    source = new PollSource(rest, credits);
  } else {
    const ws = new LiveSource(credits, recorder);
    live = ws;
    ws.onStatus = (wsStatus, note) => {
      store.connection = { ws: wsStatus, lastMs: Date.now(), note, degrade: credits.degrade() };
      publish("status", snapshot());
    };
    source = ws;
  }

  store.mode = "LIVE";
  store.waiting = true;
  store.connection = { ws: "connecting", lastMs: null, note: "starting live ingest", degrade: 0 };
  publish("status", snapshot());
  await source.start(wrapped);

  setInterval(() => {
    store.credits = credits.snapshot();
    store.connection.degrade = credits.degrade();
    syncStoreCandles();
    publish("status", snapshot());
    void refreshCharts();
  }, 5000);
}

async function onGraduation(g: Graduation): Promise<void> {
  if (!rest) return;
  store.lastRawGraduation = { token: g.token, pool: g.pool, at: new Date().toISOString() };
  const pool = await resolvePool(g.token, g.pool);
  const fromPool = g.fromPool ? bareId(g.fromPool) : "";
  if (pool) await backfillChart(pool);
  const destBars = pool ? candles.filter((c) => c.pool === pool).length : 0;
  if (fromPool && fromPool !== pool && destBars < 8) await backfillChart(fromPool);
  await enrich(g.token, pool);
  if (pool) {
    const watching = await subscribePool(g.token, pool);
    if (watching) startPoolPolls(pool);
  }
  syncStoreCandles(pool ?? (fromPool || undefined));
  publish("status", snapshot());
}

async function resolvePool(token: string, pa: string | null): Promise<string | null> {
  if (pa) return bareId(pa);
  if (!rest) return null;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const info = await rest.get(`/onchain/networks/${env.networkId}/tokens/${token}/info`);
    const dest = (info.body as { data?: { attributes?: { launchpad_details?: { migrated_destination_pool_address?: string | null } } } })
      ?.data?.attributes?.launchpad_details?.migrated_destination_pool_address;
    if (dest) return bareId(dest);
    await sleep(3000);
  }
  const pools = await rest.get(`/onchain/networks/${env.networkId}/tokens/${token}/pools`);
  const rows = (pools.body as { data?: Array<{ attributes?: { address?: string }; relationships?: { dex?: { data?: { id?: string } } } }> })
    ?.data ?? [];
  const hit = rows.find((r) => r.relationships?.dex?.data?.id !== "pump-fun");
  return bareId(hit?.attributes?.address) || null;
}

async function enrich(token: string, pool: string | null): Promise<void> {
  if (!rest) return;
  const info = await rest.get(`/onchain/networks/${env.networkId}/tokens/${token}/info`);
  engineHandlers().onRest(
    `/onchain/networks/${env.networkId}/tokens/${token}/info`,
    info.body,
    Date.now(),
  );
  if (pool) {
    const p = await rest.get(
      `/onchain/networks/${env.networkId}/pools/${pool}?include=base_token,quote_token,dex`,
    );
    engineHandlers().onRest(`/onchain/networks/${env.networkId}/pools/${pool}`, p.body, Date.now());
    const g = getGraduation(engineState, token) ?? getGraduation(engineState, pool);
    if (g) publishGraduation(g);
  }
}

async function backfillChart(pool: string): Promise<void> {
  if (!rest) return;
  const parsed = await fetchOhlcv(pool);
  const others = candles.filter((c) => c.pool !== pool);
  const previous = candles.filter((c) => c.pool === pool);
  let best = parsed;
  if (parsed.length < 8) {
    candles.length = 0;
    candles.push(...others);
    await gapFill(pool);
    const traded = candles.filter((c) => c.pool === pool);
    best = [parsed, traded, previous].reduce((a, b) => (b.length > a.length ? b : a), parsed);
  }
  log.info({ pool, bars: best.length, ohlcv: parsed.length }, "chart_backfill");
  candles.length = 0;
  candles.push(...others, ...best);
  if (candles.length > 960) candles.splice(0, candles.length - 960);
  syncStoreCandles(pool);
  publish("status", snapshot());
}

async function refreshCharts(): Promise<void> {
  if (!rest || Date.now() - lastChartRefresh < 30_000) return;
  lastChartRefresh = Date.now();
  for (const g of store.graduations.slice(0, 2)) {
    const pool = g.pool ? bareId(g.pool) : "";
    const from = g.fromPool ? bareId(g.fromPool) : "";
    const destBars = pool ? candles.filter((c) => c.pool === pool).length : 0;
    if (pool && destBars < 8) {
      await backfillChart(pool);
      continue;
    }
    const fromBars = from ? candles.filter((c) => c.pool === from).length : 0;
    if (from && from !== pool && fromBars < 8) await backfillChart(from);
  }
}

async function fetchOhlcv(pool: string): Promise<Candle[]> {
  if (!rest) return [];
  const paths = [
    `/onchain/networks/${env.networkId}/pools/${pool}/ohlcv/minute?aggregate=1&limit=120&currency=usd`,
    `/onchain/networks/${env.networkId}/pools/${pool}/ohlcv/second?aggregate=1&limit=120&currency=usd`,
  ];
  let best: Candle[] = [];
  for (const path of paths) {
    const { status, body } = await rest.get(path, { priority: true });
    const parsed = fromOhlcvList(pool, ohlcvRows(body));
    log.info({ pool, status, path, bars: parsed.length }, "ohlcv_backfill");
    if (parsed.length > best.length) best = parsed;
    if (best.length >= 8) return best;
  }
  return best;
}

function syncStoreCandles(extraPool?: string): void {
  const pools = new Set<string>();
  for (const g of store.graduations.slice(0, 2)) {
    if (g.pool) pools.add(g.pool);
    if (g.fromPool) pools.add(g.fromPool);
  }
  if (extraPool) pools.add(extraPool);
  if (!pools.size) {
    store.candles = candles.slice(-240);
    return;
  }
  const out: Candle[] = [];
  for (const pool of pools) out.push(...candles.filter((c) => c.pool === pool).slice(-240));
  store.candles = out.length ? out : candles.slice(-240);
}

async function subscribePool(token: string, pool: string): Promise<boolean> {
  const maxSpot = credits.spotlightMax(Number(process.env.SPOTLIGHT_MAX ?? 2));
  if (spotlight.size < maxSpot) {
    spotlight.add(pool);
  } else if (credits.allowNewWatch() && watch.size < Number(process.env.WATCH_MAX ?? 10)) {
    watch.add(pool);
  } else {
    log.info({ pool }, "watch_dropped_budget");
    return false;
  }
  syncSubs();
  const spotMin = Number(process.env.SPOTLIGHT_MIN ?? 90) * 60_000;
  const watchMin = Number(process.env.WATCH_MIN ?? 75) * 60_000;
  setTimeout(() => {
    spotlight.delete(pool);
    watch.add(pool);
    syncSubs();
    log.info({ pool }, "spotlight_expired");
  }, spotMin);
  setTimeout(() => {
    watch.delete(pool);
    spotlight.delete(pool);
    stopPoolPolls(pool);
    syncSubs();
    log.info({ pool, token }, "watch_expired");
  }, watchMin);
  return true;
}

function syncSubs(): void {
  if (!live) return;
  const trade = [...spotlight];
  for (const g of store.graduations.slice(0, 2)) {
    if (g.fromPool) trade.push(bareId(g.fromPool));
  }
  live.setTradePools([...new Set(trade.filter(Boolean))]);
  live.setStatsPools([...new Set([...spotlight, ...watch])]);
}

function startPoolPolls(pool: string): void {
  stopPoolPolls(pool);
  const restRef = rest;
  if (!restRef) return;
  const reserveMs = Number(process.env.RESERVE_POLL_S ?? 30) * 1000 * credits.pollMultiplier();
  const liqMs = Number(process.env.LIQ_POLL_S ?? 15) * 1000 * credits.pollMultiplier();
  const a = setInterval(() => {
    void restRef.get(`/onchain/networks/${env.networkId}/pools/${pool}`).then((r) => {
      engineHandlers().onRest(`/onchain/networks/${env.networkId}/pools/${pool}`, r.body, Date.now());
    });
  }, reserveMs);
  const b = setInterval(() => {
    void restRef
      .get(`/onchain/networks/${env.networkId}/pools/${pool}/liquidity_events`)
      .then((r) => {
        engineHandlers().onRest(
          `/onchain/networks/${env.networkId}/pools/${pool}/liquidity_events`,
          r.body,
          Date.now(),
        );
      });
  }, liqMs);
  POLLS.set(pool, a);
  POLLS.set(`${pool}:liq`, b);
}

function stopPoolPolls(pool: string): void {
  for (const key of [pool, `${pool}:liq`]) {
    const t = POLLS.get(key);
    if (t) clearInterval(t);
    POLLS.delete(key);
  }
}

function ingestCandle(payload: unknown): void {
  const t = parseG2(payload);
  if (!t) return;
  const price = Number(t.pu);
  const vol = Number(t.vo);
  const rawT = Number(t.t);
  const tMs = !Number.isFinite(rawT)
    ? Date.now()
    : rawT > 1e12
      ? rawT
      : rawT > 1e9
        ? rawT * 1000
        : Date.now();
  const pool = bareId(t.pa);
  const candle = applyTrade(candles, { pool, tMs, price, volume: vol });
  if (candle) {
    syncStoreCandles(pool);
    publish("candle", candle);
  }
}

export async function watchToken(token: string): Promise<void> {
  const t = Date.now();
  engineHandlers().onWs(
    "OnchainNewToken",
    {
      c: "G4",
      ty: "launchpad_graduated",
      n: env.networkId,
      ta: token,
      tn: null,
      tsy: null,
      pa: null,
      t: Math.floor(t / 1000),
    },
    t,
  );
}

export async function gapFill(pool: string): Promise<void> {
  if (!rest) return;
  const { body } = await rest.get(`/onchain/networks/${env.networkId}/pools/${pool}/trades`, { priority: true });
  const rows = (body as { data?: Array<{ attributes?: Record<string, unknown> }> })?.data ?? [];
  const prints: Array<{ ty: string; vo: number; pu: number; t: number; tx?: string }> = [];
  for (const row of rows) {
    const a = row.attributes ?? {};
    const vo = Number(a.volume_in_usd);
    const pu = Number(a.price_to_in_usd ?? a.price_from_in_usd);
    const t = a.block_timestamp ? Date.parse(String(a.block_timestamp)) : Date.now();
    if (!Number.isFinite(vo) || !Number.isFinite(pu) || !Number.isFinite(t)) continue;
    prints.push({
      ty: a.kind === "sell" ? "s" : "b",
      vo,
      pu,
      t,
      tx: typeof a.tx_hash === "string" ? a.tx_hash : undefined,
    });
  }
  prints.sort((a, b) => a.t - b.t);
  for (const p of prints) {
    engineHandlers().onWs(
      "OnchainTrade",
      { c: "G2", pa: pool, ty: p.ty, vo: p.vo, pu: p.pu, t: p.t, tx: p.tx },
      Date.now(),
    );
    upsertSecond(pool, p.t, p.pu, p.vo);
  }
}

/** One candle per real trade second. Distinct from the live 5s tape so a short print list still spreads. */
function upsertSecond(pool: string, tMs: number, price: number, volume: number): void {
  if (!(price > 0)) return;
  const time = Math.floor(tMs / 1000);
  for (let i = candles.length - 1; i >= 0; i--) {
    const c = candles[i];
    if (c.pool !== pool || c.time !== time) continue;
    c.high = Math.max(c.high, price);
    c.low = Math.min(c.low, price);
    c.close = price;
    c.volume += Number.isFinite(volume) ? volume : 0;
    return;
  }
  let open = price;
  for (let i = candles.length - 1; i >= 0; i--) {
    if (candles[i].pool === pool) {
      open = candles[i].close;
      break;
    }
  }
  candles.push({
    pool,
    time,
    open,
    high: price,
    low: price,
    close: price,
    volume: Number.isFinite(volume) ? volume : 0,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
