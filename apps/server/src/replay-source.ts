import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { FixtureRecord } from "@gdl/shared";
import type { Source, SourceHandlers } from "./source.js";

export class ReplaySource implements Source {
  readonly name = "replay";
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private readonly file: string,
    private readonly speed: number,
  ) {}

  async start(handlers: SourceHandlers): Promise<void> {
    const records = await loadFixture(this.file);
    this.stopped = false;
    await this.play(records, handlers);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private play(records: FixtureRecord[], handlers: SourceHandlers): Promise<void> {
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        if (this.stopped || i >= records.length) {
          resolve();
          return;
        }
        const rec = records[i]!;
        const prev = i === 0 ? 0 : records[i - 1]!.t_ms;
        const delay = Math.max(0, (rec.t_ms - prev) / this.speed);
        this.timer = setTimeout(() => {
          if (rec.kind === "ws") {
            const channel =
              rec.channel ??
              (typeof rec.payload === "object" && rec.payload && "c" in rec.payload
                ? String((rec.payload as { c?: string }).c)
                : "unknown");
            handlers.onWs(channel, rec.payload, rec.t_ms);
          } else if (rec.endpoint) {
            handlers.onRest(rec.endpoint, rec.payload, rec.t_ms);
          }
          i += 1;
          tick();
        }, delay);
      };
      tick();
    });
  }
}

export async function loadFixture(file: string): Promise<FixtureRecord[]> {
  const records: FixtureRecord[] = [];
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    records.push(JSON.parse(trimmed) as FixtureRecord);
  }
  return records;
}
