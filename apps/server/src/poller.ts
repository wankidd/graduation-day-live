import { env } from "./config.js";
import { log } from "./logger.js";
import { bareId, type CgRest } from "./rest.js";
import type { SourceHandlers } from "./source.js";
import type { CreditGuard } from "@gdl/shared";

const DEX = new Set(["pumpswap", "meteora-damm-v2", "raydium"]);

export class PollSource {
  readonly name = "poll";
  private timer: ReturnType<typeof setInterval> | null = null;
  private seen = new Set<string>();
  private stopped = false;
  private handlers: SourceHandlers | null = null;

  constructor(
    private readonly rest: CgRest,
    private readonly credits: CreditGuard,
  ) {}

  async start(handlers: SourceHandlers): Promise<void> {
    this.handlers = handlers;
    this.stopped = false;
    const tick = async () => {
      if (this.stopped || !this.handlers) return;
      try {
        await this.poll(this.handlers);
      } catch (err) {
        log.warn({ err: (err as Error).message }, "poll_error");
      }
    };
    await tick();
    this.arm();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
  }

  private arm(): void {
    if (this.timer) clearInterval(this.timer);
    const ms = Number(process.env.POLL_NEWPOOLS_S ?? 20) * 1000 * this.credits.pollMultiplier();
    this.timer = setInterval(() => {
      if (this.handlers) this.poll(this.handlers).catch(() => undefined);
    }, ms);
  }

  private async poll(handlers: SourceHandlers): Promise<void> {
    const { status, body } = await this.rest.get(`/onchain/networks/${env.networkId}/new_pools?page=1`);
    if (status !== 200 || !body || typeof body !== "object") return;
    const data = (body as { data?: unknown[] }).data ?? [];
    const recentMin = Number(process.env.GRAD_RECENT_MIN ?? 15);
    const cutoff = Date.now() - recentMin * 60_000;
    for (const row of data) {
      const rec = row as {
        attributes?: { address?: string; pool_created_at?: string; name?: string };
        relationships?: { dex?: { data?: { id?: string } }; base_token?: { data?: { id?: string } } };
      };
      const dex = rec.relationships?.dex?.data?.id ?? "";
      if (!DEX.has(dex)) continue;
      const created = rec.attributes?.pool_created_at ? Date.parse(rec.attributes.pool_created_at) : 0;
      if (created && created < cutoff) continue;
      const tokenId = bareId(rec.relationships?.base_token?.data?.id);
      const pool = bareId(rec.attributes?.address);
      if (!tokenId || this.seen.has(tokenId)) continue;
      const info = await this.rest.get(`/onchain/networks/${env.networkId}/tokens/${tokenId}/info`);
      const attrs = (info.body as { data?: { attributes?: { launchpad_details?: { completed?: boolean; completed_at?: string; migrated_destination_pool_address?: string } } } })
        ?.data?.attributes;
      const details = attrs?.launchpad_details;
      if (!details?.completed) continue;
      const completedAt = details.completed_at ? Date.parse(details.completed_at) : created;
      if (completedAt && completedAt < cutoff) continue;
      this.seen.add(tokenId);
      const t = Math.floor((completedAt || Date.now()) / 1000);
      handlers.onWs(
        "OnchainNewToken",
        {
          c: "G4",
          ty: "launchpad_graduated",
          n: env.networkId,
          ta: tokenId,
          tn: null,
          tsy: null,
          pa: bareId(details.migrated_destination_pool_address) || pool,
          fpa: pool,
          t,
          source: "poll",
        },
        Date.now(),
      );
      log.info({ token: tokenId, pool, dex }, "poll_graduation");
    }
  }
}
