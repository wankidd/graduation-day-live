import { env } from "./config.js";
import { log } from "./logger.js";
import type { Recorder } from "./recorder.js";
import type { CreditGuard } from "@gdl/shared";

export class CgRest {
  constructor(
    private readonly credits: CreditGuard,
    private readonly recorder?: Recorder,
    private readonly pause: (ms: number) => Promise<void> = sleep,
  ) {}

  async get(pathAndQuery: string, opts?: { priority?: boolean }): Promise<{ status: number; body: unknown }> {
    const allowed = this.credits.restAttempt();
    if (!allowed && !opts?.priority) {
      log.warn({ path: pathAndQuery }, "rest_skipped_rpm");
      return { status: 429, body: { error: "rpm_limited" } };
    }
    const url = `${env.cgBaseUrl.replace(/\/$/, "")}${pathAndQuery.startsWith("/") ? "" : "/"}${pathAndQuery}`;
    let attempt = 0;
    while (true) {
      try {
        const res = await fetch(url, {
          headers: { [env.cgKeyHeader]: env.apiKey, accept: "application/json" },
        });
        const text = await res.text();
        let body: unknown = text;
        try {
          body = JSON.parse(text);
        } catch {
          /* raw */
        }
        if (res.status === 429 || res.status >= 500) {
          attempt += 1;
          if (attempt > 4) return { status: res.status, body };
          const wait = Number(res.headers.get("retry-after")) * 1000 || Math.min(8000, 400 * 2 ** attempt);
          await this.pause(wait);
          continue;
        }
        if (res.ok) this.credits.restSuccess();
        const endpoint = pathAndQuery.split("?")[0] ?? pathAndQuery;
        this.recorder?.write({
          kind: "rest",
          endpoint,
          payload: body,
          status: res.status,
          fetchedAt: new Date().toISOString(),
        });
        return { status: res.status, body };
      } catch (err) {
        attempt += 1;
        log.warn({ err, path: pathAndQuery, attempt }, "rest_fetch_failed");
        if (attempt > 4) return { status: 503, body: { error: "fetch_failed" } };
        await this.pause(Math.min(8000, 400 * 2 ** attempt));
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function bareId(id: string | null | undefined): string {
  if (!id) return "";
  return id.replace(/^solana[_:]/i, "");
}
