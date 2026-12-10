import type { BroadcastEvent, Commentary, Graduation } from "@gdl/shared";

export type SseName =
  | "status"
  | "graduation"
  | "event"
  | "commentary"
  | "candle"
  | "round"
  | "settlement"
  | "cohort";

type Handler = (name: SseName, data: unknown, id: number) => void;

const listeners = new Set<Handler>();
let seq = 0;

export function subscribe(handler: Handler): () => void {
  listeners.add(handler);
  return () => listeners.delete(handler);
}

export function publish(name: SseName, data: unknown): number {
  seq += 1;
  for (const h of listeners) h(name, data, seq);
  return seq;
}

export function publishGraduation(g: Graduation): void {
  publish("graduation", g);
}

export function publishEvent(e: BroadcastEvent): void {
  publish("event", e);
}

export function publishCommentary(c: Commentary): void {
  publish("commentary", c);
}
