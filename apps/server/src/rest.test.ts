import { afterEach, describe, expect, it, vi } from "vitest";
import { CreditGuard } from "@gdl/shared";
import { log } from "./logger.js";
import { CgRest } from "./rest.js";

const PATH = "/onchain/networks/solana/new_pools?page=1";

function connectTimeoutLike(): TypeError {
  const cause = new Error("Connect Timeout Error (attempted address: 1.2.3.4:443, timeout: 10000ms)");
  cause.name = "ConnectTimeoutError";
  Object.assign(cause, { code: "UND_ERR_CONNECT_TIMEOUT" });
  const error = new TypeError("fetch failed");
  error.cause = cause;
  return error;
}

describe("CgRest connection failures", () => {
  const previousLevel = log.level;

  afterEach(() => {
    log.level = previousLevel;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("resolves fetch_failed when fetch rejects with ConnectTimeoutError and does not crash", async () => {
    log.level = "silent";
    const warn = vi.spyOn(log, "warn");
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      (async (input: RequestInfo | URL) => {
        urls.push(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
        throw connectTimeoutLike();
      }) as typeof fetch,
    );

    // floor(rpmLimit * 0.8) === 1, so the next get is rpm-limited only if restAttempt recorded this call.
    const credits = new CreditGuard(100, 2);
    const pause = vi.fn(async () => {});
    const rest = new CgRest(credits, undefined, pause);

    const crashes: string[] = [];
    const onUncaught = (err: Error) => {
      crashes.push(`uncaughtException:${err.name}`);
    };
    const onUnhandled = (reason: unknown) => {
      const name = reason instanceof Error ? reason.name : "unknown";
      crashes.push(`unhandledRejection:${name}`);
    };
    process.on("uncaughtException", onUncaught);
    process.on("unhandledRejection", onUnhandled);

    try {
      await expect(rest.get(PATH)).resolves.toEqual({
        status: 503,
        body: { error: "fetch_failed" },
      });
      expect(urls).toHaveLength(5);
      expect(urls.every((url) => url.endsWith(PATH))).toBe(true);
      expect(pause.mock.calls.map((call) => call[0])).toEqual([800, 1600, 3200, 6400]);
      expect(credits.used).toBe(0);
      expect(credits.restCalls).toBe(0);
      expect(warn).toHaveBeenCalledWith(
        expect.objectContaining({
          path: PATH,
          attempt: 5,
          err: expect.objectContaining({
            name: "TypeError",
            message: "fetch failed",
            cause: expect.objectContaining({ name: "ConnectTimeoutError", code: "UND_ERR_CONNECT_TIMEOUT" }),
          }),
        }),
        "rest_fetch_failed",
      );

      await expect(rest.get("/onchain/networks/solana/tokens/abc/info")).resolves.toEqual({
        status: 429,
        body: { error: "rpm_limited" },
      });
      expect(urls).toHaveLength(5);
      expect(credits.used).toBe(0);
      expect(credits.restCalls).toBe(0);

      await new Promise((resolve) => setImmediate(resolve));
      expect(crashes).toEqual([]);
    } finally {
      process.off("uncaughtException", onUncaught);
      process.off("unhandledRejection", onUnhandled);
    }
  });
});
