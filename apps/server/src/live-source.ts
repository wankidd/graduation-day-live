import WebSocket from "ws";
import type { Source, SourceHandlers } from "./source.js";
import { env } from "./config.js";
import { log } from "./logger.js";
import type { Recorder } from "./recorder.js";
import type { CreditGuard } from "@gdl/shared";

const CHANNELS = ["OnchainNewToken", "OnchainTrade", "OnchainPoolStats"] as const;
type Channel = (typeof CHANNELS)[number];

function identifier(channel: Channel): string {
  return JSON.stringify({ channel });
}

export class LiveSource implements Source {
  readonly name = "live";
  private ws: WebSocket | null = null;
  private handlers: SourceHandlers | null = null;
  private stopped = false;
  private attempt = 0;
  private lastMsg = Date.now();
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private confirmed = new Set<Channel>();
  private tradePools = new Set<string>();
  private statsPools = new Set<string>();
  onStatus?: (status: "connecting" | "open" | "retry", note: string) => void;

  constructor(
    private readonly credits: CreditGuard,
    private readonly recorder?: Recorder,
  ) {}

  setTradePools(pools: string[]): void {
    this.tradePools = new Set(pools.filter(Boolean));
    this.sendSetPools("OnchainTrade", [...this.tradePools]);
  }

  setStatsPools(pools: string[]): void {
    this.statsPools = new Set(pools.filter(Boolean));
    this.sendSetPools("OnchainPoolStats", [...this.statsPools]);
  }

  async start(handlers: SourceHandlers): Promise<void> {
    this.handlers = handlers;
    this.stopped = false;
    this.connect();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.watchdog) clearInterval(this.watchdog);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  private connect(): void {
    if (this.stopped) return;
    if (!env.apiKey) {
      this.onStatus?.("retry", "missing COINGECKO_API_KEY");
      return;
    }
    this.onStatus?.("connecting", "opening websocket");
    log.info({ url: env.cgWsUrl }, "ws_connect");
    const ws = new WebSocket(env.cgWsUrl, { headers: { [env.cgKeyHeader]: env.apiKey } });
    this.ws = ws;

    ws.on("open", () => {
      this.attempt = 0;
      this.lastMsg = Date.now();
      this.confirmed.clear();
      this.onStatus?.("open", "socket open, waiting welcome");
      this.armWatchdog();
    });

    ws.on("message", (raw) => {
      this.lastMsg = Date.now();
      this.handleFrame(String(raw));
    });

    ws.on("close", (code, reason) => {
      log.warn({ code, reason: reason.toString() }, "ws_close");
      this.scheduleReconnect();
    });

    ws.on("error", (err) => {
      log.warn({ err: err.message }, "ws_error");
    });
  }

  private handleFrame(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    const type = msg.type ?? msg.code;
    if (type === "ping" || type === 3000 || type === "welcome") {
      if (type === "welcome" || type === 3000) this.subscribeAll();
      return;
    }
    if (type === "confirm_subscription") {
      const ch = channelFromIdent(msg.identifier);
      if (ch) {
        this.confirmed.add(ch);
        if (ch === "OnchainNewToken") this.sendNewTokenFilter();
        if (ch === "OnchainTrade") this.sendSetPools("OnchainTrade", [...this.tradePools]);
        if (ch === "OnchainPoolStats") this.sendSetPools("OnchainPoolStats", [...this.statsPools]);
      }
      this.onStatus?.("open", `subscribed ${[...this.confirmed].join(",")}`);
      return;
    }
    if (msg.identifier && msg.message) {
      this.credits.wsMessage();
      const ch = channelFromIdent(msg.identifier) ?? "unknown";
      const payload = msg.message;
      this.recorder?.write({ kind: "ws", channel: ch, payload });
      this.handlers?.onWs(ch, payload, Date.now());
      return;
    }
    if (typeof msg.c === "string") {
      this.credits.wsMessage();
      this.recorder?.write({ kind: "ws", channel: String(msg.c), payload: msg });
      this.handlers?.onWs(String(msg.c), msg, Date.now());
    }
  }

  private subscribeAll(): void {
    for (const channel of CHANNELS) {
      this.send({ command: "subscribe", identifier: identifier(channel) });
    }
  }

  private sendNewTokenFilter(): void {
    const extra = process.env.NEWTOKEN_EVENT_TYPES;
    const event_types = extra
      ? extra.split(",").map((s) => s.trim()).filter(Boolean)
      : ["launchpad_graduated"];
    this.send({
      command: "message",
      identifier: identifier("OnchainNewToken"),
      data: JSON.stringify({
        network_ids: [env.networkId],
        event_types,
        action: "set_filter",
      }),
    });
    log.info({ event_types }, "g4_set_filter");
  }

  private sendSetPools(channel: "OnchainTrade" | "OnchainPoolStats", pools: string[]): void {
    if (!this.confirmed.has(channel)) return;
    const key = "network_id:pool_addresses";
    const action = pools.length ? "set_pools" : "unset_pools";
    const data = pools.length
      ? { [key]: pools.map((p) => `${env.networkId}:${p}`), action: "set_pools" }
      : { [key]: [], action: "unset_pools" };
    this.send({
      command: "message",
      identifier: identifier(channel),
      data: JSON.stringify(data),
    });
    log.info({ channel, pools: pools.length, action }, "ws_set_pools");
  }

  private send(obj: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private armWatchdog(): void {
    if (this.watchdog) clearInterval(this.watchdog);
    this.watchdog = setInterval(() => {
      if (Date.now() - this.lastMsg > 20_000) {
        log.warn("ws_pong_timeout");
        this.ws?.terminate();
      }
    }, 5000);
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    this.attempt += 1;
    const base = Math.min(30_000, 1000 * 2 ** Math.min(this.attempt - 1, 5));
    const delay = Math.round(base * (0.5 + Math.random()));
    this.onStatus?.("retry", `reconnect in ${delay}ms`);
    log.info({ delay, attempt: this.attempt }, "ws_reconnect");
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }
}

function channelFromIdent(ident: unknown): Channel | null {
  if (typeof ident !== "string") return null;
  try {
    const parsed = JSON.parse(ident) as { channel?: string };
    if (CHANNELS.includes(parsed.channel as Channel)) return parsed.channel as Channel;
  } catch {
    /* ignore */
  }
  return null;
}
