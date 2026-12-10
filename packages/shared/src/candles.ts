import type { Candle } from "./types.js";

export function bucket5s(tMs: number): number {
  return Math.floor(tMs / 5000) * 5;
}

export function barePool(id: string | null | undefined): string {
  return (id ?? "").replace(/^solana[_:]/i, "").toLowerCase();
}

export function applyTrade(
  candles: Candle[],
  input: { pool: string; tMs: number; price: number; volume: number },
  max = 720,
): Candle | null {
  if (!Number.isFinite(input.price) || input.price <= 0) return null;
  const time = bucket5s(input.tMs);
  let last: Candle | undefined;
  for (let i = candles.length - 1; i >= 0; i--) {
    if (candles[i].pool === input.pool) {
      last = candles[i];
      break;
    }
  }
  if (last && last.time === time) {
    last.high = Math.max(last.high, input.price);
    last.low = Math.min(last.low, input.price);
    last.close = input.price;
    last.volume += Number.isFinite(input.volume) ? input.volume : 0;
    return last;
  }
  const candle: Candle = {
    pool: input.pool,
    time,
    open: last ? last.close : input.price,
    high: input.price,
    low: input.price,
    close: input.price,
    volume: Number.isFinite(input.volume) ? input.volume : 0,
  };
  candles.push(candle);
  if (candles.length > max) candles.splice(0, candles.length - max);
  return candle;
}

export function fromOhlcvList(pool: string, rows: unknown[]): Candle[] {
  const out: Candle[] = [];
  for (const row of rows) {
    const parsed = parseOhlcvRow(row);
    if (!parsed) continue;
    out.push({ pool, ...parsed });
  }
  return out.sort((a, b) => a.time - b.time);
}

export function ohlcvRows(body: unknown): unknown[] {
  if (!body || typeof body !== "object") return [];
  const data = (body as { data?: unknown }).data;
  const lists: unknown[][] = [];
  const take = (attrs: unknown) => {
    if (!attrs || typeof attrs !== "object") return;
    const list = (attrs as { ohlcv_list?: unknown }).ohlcv_list;
    if (Array.isArray(list)) lists.push(list);
  };
  if (Array.isArray(data)) {
    for (const row of data) take((row as { attributes?: unknown } | undefined)?.attributes);
  } else if (data && typeof data === "object") {
    take((data as { attributes?: unknown }).attributes);
  }
  if (!lists.length) return [];
  return lists.reduce((a, b) => (b.length > a.length ? b : a));
}

export function candlesForSpotlight(
  candles: Candle[],
  g?: { pool: string | null; fromPool?: string | null; token?: string | null } | null,
): Candle[] {
  if (!candles.length) return [];
  const byPool = groupByPool(candles);
  const prefer = [barePool(g?.pool), barePool(g?.fromPool), barePool(g?.token)].filter(Boolean);
  const preferred = prefer
    .map((id) => byPool.get(id))
    .filter((list): list is Candle[] => Boolean(list?.length));
  const filled = preferred.find((list) => list.length >= 8);
  if (filled) return filled.slice(-240);
  if (preferred.length) {
    return [...preferred].sort((a, b) => b.length - a.length || lastTime(b) - lastTime(a))[0].slice(-240);
  }
  return [];
}

export function splitFilmWindows<T>(all: T[], count = 4): T[][] {
  if (!all.length) return Array.from({ length: count }, () => []);
  if (all.length < count * 2) return Array.from({ length: count }, () => all);
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * all.length) / count);
    const end = Math.floor(((i + 1) * all.length) / count);
    return all.slice(start, Math.max(end, start + 1));
  });
}

function groupByPool(candles: Candle[]): Map<string, Candle[]> {
  const byPool = new Map<string, Candle[]>();
  for (const c of candles) {
    const key = barePool(c.pool) || c.pool;
    const list = byPool.get(key) ?? [];
    list.push(c);
    byPool.set(key, list);
  }
  for (const list of byPool.values()) list.sort((a, b) => a.time - b.time);
  return byPool;
}

function lastTime(rows: Candle[]): number {
  return rows.at(-1)?.time ?? 0;
}

function parseOhlcvRow(
  row: unknown,
): { time: number; open: number; high: number; low: number; close: number; volume: number } | null {
  let t: unknown;
  let o: unknown;
  let h: unknown;
  let l: unknown;
  let c: unknown;
  let v: unknown = 0;
  if (Array.isArray(row) && row.length >= 5) {
    [t, o, h, l, c, v] = row;
  } else if (row && typeof row === "object") {
    const r = row as Record<string, unknown>;
    t = r.timestamp ?? r.t ?? r.time;
    o = r.open ?? r.o;
    h = r.high ?? r.h;
    l = r.low ?? r.l;
    c = r.close ?? r.c;
    v = r.volume ?? r.v ?? 0;
  } else {
    return null;
  }
  const timeRaw = Number(t);
  const open = Number(o);
  const high = Number(h);
  const low = Number(l);
  const close = Number(c);
  if (![timeRaw, open, high, low, close].every((n) => Number.isFinite(n))) return null;
  const time = timeRaw > 1e12 ? Math.floor(timeRaw / 1000) : Math.floor(timeRaw);
  return { time, open, high, low, close, volume: Number(v) || 0 };
}
