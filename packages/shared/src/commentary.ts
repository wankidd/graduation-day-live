import type { BroadcastEvent, Commentary } from "./types.js";
import { shortId } from "./hash.js";

const BANNED =
  /\bwill\s+(pump|moon|dump|rise|fall|go)\b|\bgoing to\b|\bshould\b|\bbuy now\b|\bsell now\b|\btarget\b|\bprice\s+(target|prediction)\b|\bguarantee\b|\b\d+x\b|\bfinancial advice\b|\balpha\b|\bgem\b|\b100x\b|\brug\b|\bscam\b/i;

const NUMBER = /(?<![A-Za-z])(?:\$)?(\d+(?:\.\d+)?)(k|m|%)?/gi;

export interface Claim {
  value: string | number;
  evidencePath: string;
}

export function extractNumbers(text: string): { raw: string; n: number; suffix: string }[] {
  const out: { raw: string; n: number; suffix: string }[] = [];
  const re = new RegExp(NUMBER.source, NUMBER.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = Number(m[1]);
    const suffix = (m[2] ?? "").toLowerCase();
    out.push({ raw: m[0], n, suffix });
  }
  return out;
}

function evidenceValues(event: BroadcastEvent): { path: string; n: number; raw: string | number | null }[] {
  const vals: { path: string; n: number; raw: string | number | null }[] = [];
  for (const e of event.evidence) {
    if (e.value == null) continue;
    const n = typeof e.value === "number" ? e.value : Number(e.value);
    if (Number.isFinite(n)) vals.push({ path: e.path, n, raw: e.value });
  }
  for (const [k, v] of Object.entries(event.metrics)) {
    if (v == null) continue;
    const n = typeof v === "number" ? v : Number(v);
    if (Number.isFinite(n)) vals.push({ path: `metrics.${k}`, n, raw: v });
  }
  return vals;
}

function nearlyEqual(a: number, b: number): boolean {
  if (a === b) return true;
  const scale = Math.max(1, Math.abs(b));
  return Math.abs(a - b) / scale < 0.011 || Math.abs(a - b) < 0.15;
}

export function validateCommentary(
  text: string,
  event: BroadcastEvent,
): { ok: boolean; reason?: string; claims: Claim[] } {
  if (BANNED.test(text)) return { ok: false, reason: "banned_pattern", claims: [] };
  if (text.split(/\s+/).filter(Boolean).length > 28) {
    return { ok: false, reason: "too_long", claims: [] };
  }
  const nums = extractNumbers(text);
  const ev = evidenceValues(event);
  const claims: Claim[] = [];
  for (const num of nums) {
    let n = num.n;
    if (num.suffix === "k") n *= 1000;
    if (num.suffix === "m") n *= 1_000_000;
    const match = ev.find((e) => {
      if (num.suffix === "%") return nearlyEqual(n, e.n) || nearlyEqual(n, e.n * 100);
      return nearlyEqual(n, e.n);
    });
    if (!match) return { ok: false, reason: `unfounded_number:${num.raw}`, claims };
    claims.push({ value: num.raw, evidencePath: match.path });
  }
  return { ok: true, claims };
}

export function templateFor(event: BroadcastEvent): string {
  const m = event.metrics;
  switch (event.type) {
    case "GRADUATION":
      return `${m.name ?? m.symbol ?? "A token"} graduated. Destination pool is on the recorded payload.`;
    case "WHALE_INFLOW": {
      const pct = m.reservePct;
      const vo = m.vo;
      if (pct != null && vo != null) {
        return `A single inflow of $${vo} just landed, ${pct}% of the pool's liquidity.`;
      }
      return `A single inflow of $${vo} just landed.`;
    }
    case "WHALE_OUTFLOW":
      return `A single outflow of $${m.vo} left the pool.`;
    case "VOLUME_BURST":
      return `Volume in the last five minutes is ${m.x} times the previous half hour.`;
    case "HOLDER_SPIKE":
      return `Unique buyers in five minutes reached ${m.m5by}, ${m.x} times the prior reading.`;
    case "LIQUIDITY_DRIFT":
      return `Pool liquidity moved ${m.changePct}% versus five minutes earlier.`;
    case "LIQUIDITY_ADD":
      return `Liquidity add of $${m.volumeUsd} hit the pool.`;
    case "LIQUIDITY_REMOVE":
      return `Liquidity remove of $${m.volumeUsd} hit the pool.`;
    case "HOLDER_SHIFT":
      return `Holder count or top-10 share shifted on the recorded token-info payload.`;
    default:
      return `An on-chain event was recorded from CoinGecko data.`;
  }
}

export function commentaryFromEvent(
  event: BroadcastEvent,
  opts?: { text?: string; model?: string | null; fallback?: boolean },
): Commentary {
  const text = opts?.text ?? templateFor(event);
  const v = validateCommentary(text, event);
  if (v.ok) {
    return {
      id: shortId(`c:${event.id}:${text}`),
      eventId: event.id,
      text,
      claims: v.claims,
      validated: true,
      fallbackUsed: opts?.fallback ?? !opts?.text,
      model: opts?.model ?? null,
    };
  }
  const fallback = templateFor(event);
  const fv = validateCommentary(fallback, event);
  return {
    id: shortId(`c:${event.id}:${fallback}`),
    eventId: event.id,
    text: fallback,
    claims: fv.claims,
    validated: fv.ok,
    fallbackUsed: true,
    model: opts?.model ?? null,
  };
}
