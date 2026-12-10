import { describe, expect, it } from "vitest";
import { CreditGuard } from "./credit.js";

describe("credit guard", () => {
  it("counts WS as 0.1 and REST as 1", () => {
    const g = new CreditGuard(100, 400);
    g.wsMessage();
    g.wsMessage();
    g.restSuccess();
    expect(g.used).toBe(1.2);
  });

  it("walks the 80/95/100 degrade ladder", () => {
    const g = new CreditGuard(100, 400);
    expect(g.degrade()).toBe(0);
    g.used = 80;
    expect(g.degrade()).toBe(1);
    expect(g.spotlightMax(2)).toBe(1);
    expect(g.dropTradeForNonSpotlight()).toBe(true);
    g.used = 95;
    expect(g.degrade()).toBe(2);
    expect(g.pollMultiplier()).toBe(2);
    g.used = 100;
    expect(g.degrade()).toBe(3);
    expect(g.allowNewWatch()).toBe(false);
  });
});
