import { describe, expect, it } from "vitest";
import { parseG2, parseG4, parseG5 } from "./schemas.js";

describe("G4 schema", () => {
  it("parses launchpad_graduated with nulls and unordered keys", () => {
    const p = parseG4({
      t: 1733654400,
      pa: null,
      tsy: null,
      tn: null,
      ta: "Token111",
      n: "solana",
      ty: "launchpad_graduated",
      c: "G4",
    });
    expect(p?.ty).toBe("launchpad_graduated");
    expect(p?.pa).toBeNull();
    expect(p?.t).toBe(1733654400);
  });
});

describe("G2 schema", () => {
  it("parses trade with millisecond timestamp", () => {
    const p = parseG2({ c: "G2", pa: "Pool1", ty: "b", vo: "4200", t: 1733654400500, tx: "sig" });
    expect(p?.vo).toBe(4200);
    expect(p?.t).toBe(1733654400500);
  });
});

describe("G5 schema", () => {
  it("parses pool stats with second timestamp", () => {
    const p = parseG5({
      c: "G5",
      pa: "Pool1",
      t: 1733654400,
      m5: { bvo: 2000, svo: 1400, by: 36 },
      m30: { bvo: 5000, svo: 3400 },
    });
    expect(p?.m5?.by).toBe(36);
    expect(p?.t).toBe(1733654400);
  });
});
