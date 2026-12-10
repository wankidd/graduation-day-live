import { createHash } from "node:crypto";

export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

export function shortId(input: string): string {
  return sha256Hex(input).slice(0, 16);
}

/** Canonical JSON: sorted keys, no whitespace, numbers left as received strings when already strings. */
export function canonicalJson(value: unknown): string {
  return stringifySorted(value);
}

function stringifySorted(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("non-finite number");
    return JSON.stringify(value);
  }
  if (typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => stringifySorted(v)).join(",")}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as object).sort();
    const body = keys
      .map((k) => `${JSON.stringify(k)}:${stringifySorted((value as Record<string, unknown>)[k])}`)
      .join(",");
    return `{${body}}`;
  }
  throw new Error(`cannot canonicalize ${typeof value}`);
}

export function snapshotHash(snapshot: unknown): string {
  return sha256Hex(canonicalJson(snapshot));
}
