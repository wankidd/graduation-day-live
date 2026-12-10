import { describe, expect, it } from "vitest";
import {
  applyTrade,
  bucket5s,
  candlesForSpotlight,
  fromOhlcvList,
  ohlcvRows,
  splitFilmWindows,
} from "./candles.js";

describe("candles", () => {
  it("buckets trades into 5s candles", () => {
    const candles = [];
    applyTrade(candles, { pool: "p", tMs: 10_000, price: 1, volume: 10 });
    applyTrade(candles, { pool: "p", tMs: 12_000, price: 1.5, volume: 5 });
    applyTrade(candles, { pool: "p", tMs: 16_000, price: 1.2, volume: 1 });
    expect(bucket5s(12_000)).toBe(10);
    expect(candles).toHaveLength(2);
    expect(candles[0]?.high).toBe(1.5);
    expect(candles[0]?.volume).toBe(15);
    expect(candles[1]?.time).toBe(15);
  });

  it("updates a pool when a different pool is the latest candle", () => {
    const candles = [];
    applyTrade(candles, { pool: "a", tMs: 10_000, price: 1, volume: 1 });
    applyTrade(candles, { pool: "b", tMs: 10_000, price: 9, volume: 1 });
    applyTrade(candles, { pool: "a", tMs: 11_000, price: 2, volume: 1 });
    expect(candles).toHaveLength(2);
    expect(candles[0]?.high).toBe(2);
    expect(candles[0]?.close).toBe(2);
  });

  it("parses OHLCV lists", () => {
    const rows = fromOhlcvList("p", [[100, 1, 2, 0.5, 1.5, 9]]);
    expect(rows[0]?.close).toBe(1.5);
  });

  it("parses object OHLCV rows and millisecond timestamps", () => {
    const rows = fromOhlcvList("p", [
      { timestamp: 1_700_000_000_000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 3 },
    ]);
    expect(rows[0]?.time).toBe(1_700_000_000);
    expect(rows[0]?.close).toBe(1.5);
  });

  it("reads ohlcv_list from object or array data envelopes", () => {
    expect(ohlcvRows({ data: { attributes: { ohlcv_list: [[1, 1, 1, 1, 1, 1]] } } })).toHaveLength(1);
    expect(
      ohlcvRows({ data: [{ attributes: { ohlcv_list: [[1, 1, 1, 1, 1, 1], [2, 1, 1, 1, 1, 1]] } }] }),
    ).toHaveLength(2);
  });

  it("keeps spotlight candles even when live trades use fromPool", () => {
    const candles = [
      { pool: "from", time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { pool: "from", time: 2, open: 1, high: 2, low: 1, close: 2, volume: 1 },
    ];
    const hit = candlesForSpotlight(candles, { pool: "dest", fromPool: "solana_from", token: "mint" });
    expect(hit).toHaveLength(2);
  });

  it("prefers the longer related tape when the destination pool only has a stub", () => {
    const candles = [
      { pool: "dest", time: 9, open: 3, high: 3, low: 3, close: 3, volume: 1 },
      { pool: "from", time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { pool: "from", time: 2, open: 1, high: 2, low: 1, close: 2, volume: 1 },
      { pool: "from", time: 3, open: 2, high: 3, low: 2, close: 3, volume: 1 },
    ];
    const hit = candlesForSpotlight(candles, { pool: "dest", fromPool: "from", token: "mint" });
    expect(hit.map((c) => c.pool)).toEqual(["from", "from", "from"]);
  });

  it("does not paint another token when the spotlight pool has no bars", () => {
    const candles = [
      { pool: "other", time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { pool: "other", time: 2, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ];
    expect(candlesForSpotlight(candles, { pool: "missing", fromPool: null, token: "x" })).toHaveLength(0);
  });

  it("shows the full tape in every film window when there are too few bars to split", () => {
    const parts = splitFilmWindows([1, 2, 3], 4);
    expect(parts).toEqual([[1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3]]);
  });
});
