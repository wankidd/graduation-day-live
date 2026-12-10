import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { AppState, Authority, BroadcastEvent, Candle, Commentary, Graduation } from "@gdl/shared";
import { candlesForSpotlight } from "@gdl/shared/candles";
import { ChartPanel } from "./Chart";

const plateSrc = {
  field: "/plates/field.png",
  "live-tape": "/plates/live-tape.png",
  "ticker-rail": "/plates/ticker-rail.png",
  "candle-rail": "/plates/candle-rail.png",
  "trim-name-frame": "/plates/trim-name-frame.png",
  "trim-facts-frame": "/plates/trim-facts-frame.png",
  "trim-caption-frame-frame": "/plates/trim-caption-frame-frame.png",
  "trim-caption-frame-view": "/plates/trim-caption-frame-view.png",
  "trim-caption-frame-pin": "/plates/trim-caption-frame-pin.png",
} as const;

const ATTRIBUTION =
  "On-chain data provided by GeckoTerminal · Data provided by CoinGecko · Not financial advice.";

const CAPTION_WAITING = "Captions appear when CoinGecko payloads produce an event.";

const empty: AppState = {
  mode: "LIVE",
  spotlight: [],
  events: [],
  commentary: null,
  round: null,
  cohort: { graduates: 0, resolved: 0, held: 0, heldPct: null, hours: 24 },
  credits: { used: 0, budget: 25000 },
  waiting: true,
  candles: [],
  connection: { ws: "idle", lastMs: null, note: "", degrade: 0 },
};

const fieldStyle = { "--field": `url("${plateSrc.field}")` } as CSSProperties;

export function Overlay() {
  const [state, setState] = useState<AppState>(empty);
  const [mint, setMint] = useState("");
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const obs = params.has("obs");
  const admin = params.has("admin");
  const mute = params.has("mute");

  useEffect(() => {
    fetch("/api/state")
      .then(async (r) => {
        if (!r.ok) return;
        const next = parseJson<AppState>(await r.text());
        if (isState(next)) setState(next);
      })
      .catch(() => undefined);
    const es = new EventSource("/api/stream");
    es.addEventListener("status", (e) => {
      const next = parseJson<AppState>(eventData(e));
      if (isState(next)) setState(next);
    });
    es.addEventListener("graduation", (e) => {
      const g = parseJson<Graduation>(eventData(e));
      if (!g) return;
      setState((s) => ({
        ...s,
        waiting: false,
        spotlight: [g, ...s.spotlight.filter((x) => x.id !== g.id)].slice(0, 2),
      }));
    });
    es.addEventListener("event", (e) => {
      const ev = parseJson<BroadcastEvent>(eventData(e));
      if (!ev) return;
      setState((s) => ({ ...s, events: [ev, ...s.events].slice(0, 20) }));
    });
    es.addEventListener("commentary", (e) => {
      const commentary = parseJson<Commentary>(eventData(e));
      if (!commentary) return;
      setState((s) => ({ ...s, commentary }));
    });
    es.addEventListener("candle", (e) => {
      const c = parseJson<Candle>(eventData(e));
      if (!c) return;
      setState((s) => {
        const next = [...s.candles.filter((x) => !(x.pool === c.pool && x.time === c.time)), c].sort(
          (a, b) => a.time - b.time,
        );
        const byPool = new Map<string, Candle[]>();
        for (const row of next) {
          const list = byPool.get(row.pool) ?? [];
          list.push(row);
          byPool.set(row.pool, list);
        }
        const trimmed: Candle[] = [];
        for (const list of byPool.values()) trimmed.push(...list.slice(-240));
        return { ...s, candles: trimmed.sort((a, b) => a.time - b.time) };
      });
    });
    return () => es.close();
  }, []);

  const g = state.spotlight[0];
  const replay = state.mode === "REPLAY";
  const scoped = eventsFor(state.events, g);
  const candles = candlesForSpotlight(state.candles, g);
  const letters = Array.from((g?.symbol ?? "").toUpperCase().replace(/\s+/g, "")).slice(0, 7);
  const nameWords = (g?.name ?? "").toUpperCase().split(/\s+/).filter(Boolean);
  const nameChars = Math.max(1, ...nameWords.map((w) => w.length));
  const inflow = scoped.find((e) => e.type === "WHALE_INFLOW");
  const added = scoped.find((e) => e.type === "LIQUIDITY_ADD");
  const reserve = firstMetric(scoped, "reserveUsd") ?? g?.facts.reserveUsd;
  const buyers = firstMetric(scoped, "m5by");
  const inflowUsd = inflow?.metrics.vo ?? added?.metrics.volumeUsd;
  const poolPct = inflow?.metrics.reservePct;
  const caption = formatCaption(state.commentary?.text?.trim() ? state.commentary.text : CAPTION_WAITING);

  useEffect(() => {
    if (mute || obs || !state.commentary?.text) return;
    const u = window.speechSynthesis;
    if (!u) return;
    u.cancel();
    const utter = new SpeechSynthesisUtterance(state.commentary.text);
    utter.rate = 1.02;
    u.speak(utter);
  }, [state.commentary?.id, mute, obs]);

  const facts = [
    `RESERVE ${formatQty(reserve)}`,
    `MINT ${auth(g?.facts.mintAuthority)}`,
    `FREEZE ${auth(g?.facts.freezeAuthority)}`,
    `BUYERS ${formatQty(buyers)}`,
    `INFLOW ${formatAffix(inflowUsd, "$")}`,
    `${formatAffix(poolPct, "", "%")} OF POOL`,
  ].join("\n");

  return (
    <div className="stage">
      <main className="comp-frame" style={fieldStyle}>
        <p className="r-masthead">GRADUATION DAY LIVE</p>
        <img className="r-ticker-rail plate" src={plateSrc["ticker-rail"]} alt="" />
        <div className="r-candle-rail r-candle-ground" />
        <img className="r-candle-rail plate" src={plateSrc["candle-rail"]} alt="" />
        <ChartPanel candles={candles} />
        <div className="r-ticker" aria-label={letters.join("") || "ticker"}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{letters[i] ?? ""}</span>
          ))}
        </div>
        <img className="r-live-tape plate" src={plateSrc["live-tape"]} alt="" />
        <p className="r-live-label" data-mode={replay ? "replay" : "live"}>
          <span>{replay ? "REPLAY" : "LIVE"}</span>
        </p>
        <img className="r-trim-name-frame plate" src={plateSrc["trim-name-frame"]} alt="" />
        <p className="r-trim-name" style={{ "--chars": String(nameChars) } as CSSProperties}>
          {nameWords.map((word, i) => (
            <span key={`${word}-${i}`}>{word}</span>
          ))}
        </p>
        <img className="r-trim-facts-frame plate" src={plateSrc["trim-facts-frame"]} alt="" />
        <p className="r-trim-facts">{facts}</p>
        <img className="r-trim-caption-frame-frame plate" src={plateSrc["trim-caption-frame-frame"]} alt="" />
        <img className="r-trim-caption-frame-view plate" src={plateSrc["trim-caption-frame-view"]} alt="" />
        <p className="r-trim-caption">{caption}</p>
        <img className="r-trim-caption-frame-pin plate" src={plateSrc["trim-caption-frame-pin"]} alt="" />
        <p className="r-attribution">{ATTRIBUTION}</p>
      </main>
      {admin && !obs && (
        <form
          className="operator"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await fetch("/api/admin/watch", {
                method: "POST",
                headers: {
                  "content-type": "application/json",
                  authorization: `Bearer ${import.meta.env.VITE_ADMIN_TOKEN ?? "changeme"}`,
                },
                body: JSON.stringify({ token: mint }),
              });
              if (res.ok) setMint("");
            } catch {
              return;
            }
          }}
        >
          <input
            value={mint}
            onChange={(ev) => setMint(ev.target.value)}
            placeholder="Operator: paste mint to spotlight"
          />
          <button type="submit">Watch</button>
        </form>
      )}
    </div>
  );
}

function eventData(event: Event): string {
  return String((event as MessageEvent).data ?? "");
}

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isState(value: AppState | null): value is AppState {
  return value?.mode === "LIVE" || value?.mode === "REPLAY";
}

function eventsFor(events: BroadcastEvent[], g: Graduation | undefined): BroadcastEvent[] {
  if (!g) return [];
  return events.filter(
    (e) =>
      e.graduationId === g.id ||
      (g.pool != null && (e.pool === g.pool || e.metrics.pool === g.pool)) ||
      e.metrics.token === g.token,
  );
}

function firstMetric(events: BroadcastEvent[], key: string): number | string | null {
  for (const e of events) {
    const v = e.metrics[key];
    if (v != null && v !== "") return v;
  }
  return null;
}

function auth(v: Authority | undefined): string {
  if (v === "yes") return "YES";
  if (v === "no") return "NO";
  if (v === "unknown") return "UNKNOWN";
  return "—";
}

function formatAffix(v: number | string | null | undefined, prefix = "", suffix = ""): string {
  const qty = formatQty(v);
  return qty === "—" ? qty : `${prefix}${qty}${suffix}`;
}

function formatQty(v: number | string | null | undefined): string {
  if (v == null || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return String(v);
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  const digits = a >= 100 ? 0 : a >= 1 ? 2 : 4;
  return sign + a.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function formatCaption(text: string): string {
  return text.replace(/\$?-?\d+\.\d{5,}/g, (raw) => {
    const dollar = raw.startsWith("$");
    const n = Number(raw.replace("$", ""));
    if (!Number.isFinite(n)) return raw;
    return formatAffix(n, dollar ? "$" : "");
  });
}

