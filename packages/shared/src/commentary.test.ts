import { describe, expect, it } from "vitest";
import { commentaryFromEvent, validateCommentary } from "./commentary.js";
import type { BroadcastEvent } from "./types.js";

const event: BroadcastEvent = {
  id: "e1",
  graduationId: "g1",
  pool: "p1",
  type: "WHALE_INFLOW",
  at: new Date().toISOString(),
  severity: 2,
  metrics: { vo: 4200, reservePct: 3.1 },
  evidence: [
    { source: "ws", channel: "G2", path: "vo", value: 4200, at: new Date().toISOString() },
    { source: "ws", channel: "G2", path: "ty", value: "b", at: new Date().toISOString() },
  ],
};

describe("commentary validator", () => {
  it("rejects fabricated numbers", () => {
    const r = validateCommentary("A whale bought $99999 of the token.", event);
    expect(r.ok).toBe(false);
  });

  it("rejects forecasts and imperatives", () => {
    expect(validateCommentary("This will moon after graduation.", event).ok).toBe(false);
    expect(validateCommentary("Buy now while liquidity holds.", event).ok).toBe(false);
  });

  it("accepts template grounded in evidence", () => {
    const c = commentaryFromEvent(event);
    expect(c.validated).toBe(true);
    expect(c.text).toContain("4200");
    expect(c.text).toContain("3.1");
  });
});
