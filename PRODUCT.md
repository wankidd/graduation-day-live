# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: a crypto community manager or streamer who drops this page into OBS as a 16:9 browser source and leaves it running as a live graduation broadcast. Viewers watch; they do not pick tokens. Secondary: hackathon judges running replay from the README, and in-browser players who later vote on points-only rounds.

## Product Purpose

Graduation Day Live is a live, voiced broadcast of Solana pump-style tokens graduating from bonding curve to a real DEX pool. Success is a show that runs itself from CoinGecko data, looks trustworthy on stream, and never depends on luck or fabricated numbers.

## Positioning

The mechanism is automatic spotlight of `launchpad_graduated` events plus grounded captions that may only say what CoinGecko payloads contain, with an onchain settlement hash for prediction rounds. It is a broadcast, not a token terminal or a dashboard you search.

## Operating Context

Creators load `http://localhost:5173/` (or the public URL) as an OBS browser source at 1920×1080, optionally `?obs=1` to hide controls and `?mute=1` to skip speech. Judges use `pnpm replay`. Live mode needs a server-side Analyst key; the browser never calls CoinGecko.

## Capabilities and Constraints

- Auto-detects Solana `launchpad_graduated` via CoinGecko WebSocket; no token picker on the viewer surface.
- Overlay regions: LIVE/REPLAY ident, token facts, chart, event ticker, caption bar, cohort strip, attribution footer.
- Must remain 16:9-safe and usable down to 1280-wide.
- LIVE vs REPLAY must stay persistently labeled. Compressed replay must never read as live.
- Captions always on. No buy/sell/swap CTAs, no price predictions, no "gem/alpha" language. Inflow/outflow wording only.
- CoinGecko and GeckoTerminal attribution always visible. Scores and labels are ours, not CoinGecko's.
- Points-only rounds on Solana devnet (not the visual job of this pass). Footer: not financial advice.

## Brand Commitments

Name: Graduation Day Live. Voice: neutral sports-desk, short, numeric, present tense. Binding legal/attribution copy stays as written in the PRD.

## Evidence on Hand

Live CoinGecko G4 graduations, pool/token REST facts, whale and liquidity events, OHLCV/trade candles. Hand-built replay fixtures in `fixtures/`. Do not fabricate market numbers, logos, or testimonials.

## Product Principles

1. The data is the show: every number on screen traces to a CoinGecko payload.
2. Honesty of mode: REPLAY is labeled, live is live, waiting is waiting.
3. Broadcast first: one full-screen 16:9 composition a streamer can trust in OBS.
4. No advice, no trading theater.
5. Captions and attribution survive every visual choice.

## Accessibility & Inclusion

Captions always visible. Color-blind-safe event colors. Contrast for caption text at least 4.5:1. Mute and OBS flags exist.
