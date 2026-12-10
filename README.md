# Graduation Day Live

A live, voiced broadcast of Solana token graduations, with points-only prediction rounds settled onchain with a verifiable CoinGecko data hash.

**Built from 8 Dec 2026** (new hackathon project). Track: CoinGecko API x Superteam Earn — Analytics, Data & Media.

Replay is labelled **REPLAY**. Fixtures are recorded (or hand-built from docs examples until live capture). Never fabricated as live.

## Quick start

```bash
corepack pnpm install   # this machine has no `pnpm` on PATH; use corepack
cp .env.example .env    # add COINGECKO_API_KEY for live mode only
corepack pnpm dev
```

Open http://localhost:5173. **LIVE** mode auto-spotlights Solana `launchpad_graduated` events from CoinGecko (no token picker). API is `127.0.0.1:8787`. Idle overlay says “Listening for Solana launchpad graduations…”.

Operator override (not the viewer path): http://localhost:5173/?admin=1 then paste a mint.

Offline replay:

```bash
corepack pnpm replay -- --fixture demo-a --speed 10
```

Record a live fixture (keys stripped):

```bash
corepack pnpm record -- --minutes 30 --out fixtures/live.jsonl
```

Live mode is the default when `.env` has `DETECTOR_MODE=ws` and `COINGECKO_API_KEY` (server only).

This machine may need `corepack pnpm` if `pnpm` is not on PATH.

## How Coingecko API is used

See [docs/DATA_MAP.md](docs/DATA_MAP.md). Short version:

| UI | Source |
| --- | --- |
| Graduation card | WS `OnchainNewToken` (G4) `launchpad_graduated` |
| Whale ticker | WS `OnchainTrade` (G2) |
| Volume / buyer events | WS `OnchainPoolStats` (G5) |
| Facts, reserve, chart backfill | REST `/onchain/networks/solana/...` |
| Round settlement | REST pool `reserve_in_usd` hashed on Solana |

Key lives only in the Node server env (`x-cg-pro-api-key`). The browser never calls CoinGecko hosts.

## How Solana is used

Anchor program `programs/graduation_day` (devnet only, points only): Config, Round, Vote, PlayerScore. Settlement stores SHA-256 of the canonical CoinGecko snapshot. Blink/Action routes and wallet vote ship in M4. Program ID TBD after deploy.

Trust model: settlement authority is us; anyone can recompute the hash; the data source is CoinGecko.

## Guardrails

- Points only, Solana **devnet** only. No tokens, no prizes, no mainnet.
- No buy/sell CTAs, no price predictions. Overlay uses inflow/outflow.
- Scores and labels are ours, not CoinGecko's.
- Attribution: Data provided by CoinGecko / On-chain data provided by GeckoTerminal.

## Testing and fixtures

```bash
corepack pnpm test
corepack pnpm verify:ping   # needs .env key; hits GET /api/v3/ping
```

Fixtures: `fixtures/demo-a.jsonl`, `fixtures/demo-b.jsonl`. Record live captures with `pnpm record` after M2 ingest.

## Architecture

```mermaid
flowchart LR
  Replay[Replay JSONL] --> Src[Source interface]
  Live[CoinGecko WS plus REST] --> Src
  Src --> Engine[Event engine]
  Engine --> Overlay[Vite overlay via SSE]
```

## License

Hackathon entry. Not financial advice.
