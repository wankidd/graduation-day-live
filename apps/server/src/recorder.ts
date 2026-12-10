import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { FixtureRecord } from "@gdl/shared";

function stripSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/key|token|authorization|secret/i.test(k)) continue;
      out[k] = stripSecrets(v);
    }
    return out;
  }
  if (typeof value === "string" && /x_cg_|CG-[A-Za-z0-9]{8,}/.test(value)) {
    return value.replace(/x_cg_[^=&]+=[^&]+/g, "x_cg_stripped=1").replace(/CG-[A-Za-z0-9]{8,}/g, "CG-REDACTED");
  }
  return value;
}

export class Recorder {
  readonly started = Date.now();
  constructor(private readonly file: string) {
    mkdirSync(dirname(file), { recursive: true });
  }

  write(partial: Omit<FixtureRecord, "t_ms"> & { t_ms?: number }): void {
    const rec: FixtureRecord = {
      t_ms: partial.t_ms ?? Date.now() - this.started,
      kind: partial.kind,
      channel: partial.channel,
      endpoint: stripQuery(partial.endpoint),
      payload: stripSecrets(partial.payload),
      status: partial.status,
      fetchedAt: partial.fetchedAt ?? new Date().toISOString(),
    };
    appendFileSync(this.file, `${JSON.stringify(rec)}\n`, "utf8");
  }
}

function stripQuery(endpoint?: string): string | undefined {
  if (!endpoint) return endpoint;
  const [path] = endpoint.split("?");
  return path;
}
