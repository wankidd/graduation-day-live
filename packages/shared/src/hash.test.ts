import { describe, expect, it } from "vitest";
import { canonicalJson, snapshotHash } from "./hash.js";

describe("canonical json", () => {
  it("sorts keys and strips whitespace", () => {
    expect(canonicalJson({ b: 1, a: "x" })).toBe('{"a":"x","b":1}');
  });

  it("changes hash when one character changes", () => {
    const a = snapshotHash({ v: 1, reserve_in_usd: "100.00" });
    const b = snapshotHash({ v: 1, reserve_in_usd: "100.01" });
    expect(a).not.toBe(b);
    expect(a).toHaveLength(64);
  });
});
