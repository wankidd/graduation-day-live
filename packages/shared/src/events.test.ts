import { describe, expect, it } from "vitest";
import { createEngineState, detect } from "./events.js";
import { DEFAULT_THRESHOLDS } from "./types.js";

const TOKEN = "GradDemoToken111111111111111111111111111";
const POOL = "GradDemoPool11111111111111111111111111111";
const T0 = 1_733_654_400;

function gradState() {
  const state = createEngineState();
  detect(state, {
    kind: "ws",
    channel: "G4",
    payload: {
      c: "G4",
      ty: "launchpad_graduated",
      n: "solana",
      ta: TOKEN,
      tn: "Demo Grad",
      tsy: "DGRAD",
      pa: POOL,
      fpa: "PumpPool111",
      t: T0,
    },
    atMs: T0 * 1000,
  });
  detect(state, {
    kind: "rest",
    endpoint: `/onchain/networks/solana/pools/${POOL}`,
    payload: {
      data: {
        id: POOL,
        attributes: { reserve_in_usd: "135483.87", address: POOL },
        relationships: { dex: { data: { id: "pumpswap" } } },
      },
    },
    atMs: T0 * 1000 + 100,
  });
  return state;
}

describe("graduation", () => {
  it("creates one Graduation and dedupes by token", () => {
    const state = createEngineState();
    const payload = {
      c: "G4",
      ty: "launchpad_graduated",
      ta: TOKEN,
      tn: "Demo Grad",
      tsy: "DGRAD",
      pa: POOL,
      t: T0,
    };
    const a = detect(state, { kind: "ws", channel: "G4", payload, atMs: 1 });
    const b = detect(state, { kind: "ws", channel: "G4", payload, atMs: 2 });
    expect(a).toHaveLength(1);
    expect(a[0]?.type).toBe("GRADUATION");
    expect(b).toHaveLength(0);
  });

  it("handles pa == null", () => {
    const state = createEngineState();
    const ev = detect(state, {
      kind: "ws",
      channel: "G4",
      payload: { c: "G4", ty: "launchpad_graduated", ta: TOKEN, tn: null, tsy: null, pa: null, t: T0 },
      atMs: 1,
    });
    expect(ev[0]?.metrics.pool).toBeNull();
  });
});

describe("whale", () => {
  it("fires above USD and reserve pct, not just below", () => {
    const state = gradState();
    const below = detect(state, {
      kind: "ws",
      channel: "G2",
      payload: { c: "G2", pa: POOL, ty: "b", vo: 1999, t: T0 * 1000 + 2000, tx: "a" },
      atMs: T0 * 1000 + 2000,
    });
    expect(below).toHaveLength(0);
    const above = detect(state, {
      kind: "ws",
      channel: "G2",
      payload: { c: "G2", pa: POOL, ty: "b", vo: 4200, t: T0 * 1000 + 3000, tx: "b" },
      atMs: T0 * 1000 + 3000,
    });
    expect(above).toHaveLength(1);
    expect(above[0]?.type).toBe("WHALE_INFLOW");
    expect(above[0]?.metrics.reservePct).toBe(3.1);
  });

  it("uses USD-only rule when reserve is unknown", () => {
    const state = createEngineState();
    const ev = detect(state, {
      kind: "ws",
      channel: "G2",
      payload: { c: "G2", pa: "nopool", ty: "s", vo: 2500, t: 1, tx: "x" },
      atMs: 1,
    });
    expect(ev[0]?.type).toBe("WHALE_OUTFLOW");
  });

  it("respects cooldown per direction per pool", () => {
    const state = gradState();
    const a = detect(state, {
      kind: "ws",
      channel: "G2",
      payload: { c: "G2", pa: POOL, ty: "b", vo: 4200, t: T0 * 1000 + 1000, tx: "c1" },
      atMs: T0 * 1000 + 1000,
    });
    const b = detect(state, {
      kind: "ws",
      channel: "G2",
      payload: { c: "G2", pa: POOL, ty: "b", vo: 4300, t: T0 * 1000 + 2000, tx: "c2" },
      atMs: T0 * 1000 + 2000,
    });
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(0);
  });
});

describe("volume burst", () => {
  it("fires at 3.4x and not below threshold", () => {
    const state = gradState();
    const miss = detect(state, {
      kind: "ws",
      channel: "G5",
      payload: {
        c: "G5",
        pa: POOL,
        t: T0 + 10,
        m5: { bvo: 100, svo: 100 },
        m30: { bvo: 5000, svo: 5000 },
      },
      atMs: (T0 + 10) * 1000,
    });
    expect(miss.filter((e) => e.type === "VOLUME_BURST")).toHaveLength(0);
    const hit = detect(state, {
      kind: "ws",
      channel: "G5",
      payload: {
        c: "G5",
        pa: POOL,
        t: T0 + 20,
        m5: { bvo: 2000, svo: 1400 },
        m30: { bvo: 5000, svo: 3400 },
      },
      atMs: (T0 + 20) * 1000,
    });
    expect(hit.some((e) => e.type === "VOLUME_BURST")).toBe(true);
    expect(hit.find((e) => e.type === "VOLUME_BURST")?.metrics.x).toBe(3.4);
  });
});

describe("holder spike", () => {
  it("needs prior snapshot >= 60s earlier", () => {
    const state = gradState();
    detect(state, {
      kind: "ws",
      channel: "G5",
      payload: { c: "G5", pa: POOL, t: T0, m5: { by: 12, bvo: 10, svo: 10 }, m30: { bvo: 100, svo: 100 } },
      atMs: T0 * 1000,
    });
    const tooSoon = detect(state, {
      kind: "ws",
      channel: "G5",
      payload: { c: "G5", pa: POOL, t: T0 + 10, m5: { by: 13, bvo: 10, svo: 10 }, m30: { bvo: 100, svo: 100 } },
      atMs: (T0 + 10) * 1000,
    });
    expect(tooSoon.filter((e) => e.type === "HOLDER_SPIKE")).toHaveLength(0);
    const later = detect(state, {
      kind: "ws",
      channel: "G5",
      payload: { c: "G5", pa: POOL, t: T0 + 80, m5: { by: 36, bvo: 10, svo: 10 }, m30: { bvo: 100, svo: 100 } },
      atMs: (T0 + 80) * 1000,
    });
    expect(later.some((e) => e.type === "HOLDER_SPIKE")).toBe(true);
  });
});

describe("thresholds", () => {
  it("respects hot-changed WHALE_MIN_USD", () => {
    const state = gradState();
    const th = { ...DEFAULT_THRESHOLDS, WHALE_MIN_USD: 5000 };
    const ev = detect(
      state,
      {
        kind: "ws",
        channel: "G2",
        payload: { c: "G2", pa: POOL, ty: "b", vo: 4200, t: T0 * 1000 + 9000, tx: "hot" },
        atMs: T0 * 1000 + 9000,
      },
      th,
    );
    expect(ev).toHaveLength(0);
  });
});
