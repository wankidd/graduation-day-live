/**
 * VERIFY: Analyst WebSocket welcome + OnchainNewToken subscribe.
 * Connects, waits for welcome/confirm, then exits. Does not sit on the stream.
 */
import { config } from "dotenv";
import { resolve } from "node:path";
import WebSocket from "ws";

config({ path: resolve(process.cwd(), ".env") });

const url = process.env.CG_WS_URL ?? "wss://stream.coingecko.com/v1";
const header = process.env.CG_KEY_HEADER ?? "x-cg-pro-api-key";
const key = process.env.COINGECKO_API_KEY ?? "";
if (!key) {
  console.error("COINGECKO_API_KEY missing");
  process.exit(1);
}

const ws = new WebSocket(url, { headers: { [header]: key } });
const ident = JSON.stringify({ channel: "OnchainNewToken" });
let welcome = false;
let confirmed = false;

const timer = setTimeout(() => {
  console.error(JSON.stringify({ welcome, confirmed, error: "timeout" }));
  ws.close();
  process.exit(1);
}, 12000);

ws.on("open", () => {
  console.log("ws_open");
});

ws.on("message", (raw) => {
  const msg = JSON.parse(String(raw)) as Record<string, unknown>;
  const type = msg.type ?? msg.code;
  if (type === "welcome" || type === 3000) {
    welcome = true;
    ws.send(JSON.stringify({ command: "subscribe", identifier: ident }));
    console.log("welcome", type);
  }
  if (type === "confirm_subscription") {
    confirmed = true;
    ws.send(
      JSON.stringify({
        command: "message",
        identifier: ident,
        data: JSON.stringify({
          network_ids: ["solana"],
          event_types: ["launchpad_graduated"],
          action: "set_filter",
        }),
      }),
    );
    console.log("confirm_subscription");
    clearTimeout(timer);
    ws.close();
    console.log("ws verify ok");
    process.exit(0);
  }
});

ws.on("error", (err) => {
  console.error(err.message);
  process.exit(1);
});
