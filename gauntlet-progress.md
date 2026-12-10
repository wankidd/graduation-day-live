# Graduation Day Live — Gauntlet Loop

**Bar:** Approved Cutting Bench comp `.impeccable/mocks/comp-2.webp` (1280×720) for the overlay; `pnpm test` plus live `GET /api/health` under CoinGecko WS for ingest.
**Started:** 2026-12-10T06:50:00+08:00
**Status:** stopped by budget exhausted + structural gap (candles/data fill survived three overlay rounds)
**Budget:** 12 agent-calls · spent 12 · critic reserve used 4

## Assumptions (questions not asked)

- Plates review sat idle overnight; this run proceeded from existing plates + spec rather than waiting.
- Visual world stays Cutting Bench / Orange field rail.
- No git commit, no API key in git, no invented market numbers.
- M3 commentary and M4 onchain rounds were out of this wave.

## Routing

| Role | Model | Effort |
|---|---|---|
| Lead | cursor-grok-4.6 | high |
| Builder — overlay | grok-4.7-high | high |
| Builder — ingest | grok-4.7-medium | medium |
| Critic — taste | claude-opus-5-5-high | high |
| Smoothing | grok-4.7-medium | medium |

## Pieces

| Piece | Rounds | Last verdict | Open gap | Spend |
|---|---|---|---|---|
| overlay-first-viewport | 4 | lost | real OHLC series in every film window + filled live facts on cards | 8 |
| overlay-mode-honesty | folded into overlay | LIVE labeled | — | 0 |
| ingest-resilience | 1 | won | REST timeout returns 503, tests 21/21 | 1 |

## Round log

### ingest-resilience round 1
- Verdict: won (T0: `pnpm test` 21/21, rest.test.ts covers ConnectTimeoutError)
- Gap: none
- Evidence: gauntlet/ingest-round1.txt
- Route: grok-4.7-medium

### overlay-first-viewport round 1
- Verdict: lost (A = bar)
- Gap: physical film-rail layer missing in capture
- Evidence: gauntlet/round1/candidate-*.png (first captures raced before images painted)
- Route: grok-4.7-high / claude-opus-5-5-high

### overlay-first-viewport round 2
- Verdict: lost (B = bar)
- Gap: fill four film windows with candlesticks and cards with formatted values
- Evidence: gauntlet/round2/candidate-a.png
- Route: grok-4.7-high / claude-opus-5-5-high

### overlay-first-viewport round 3
- Verdict: lost (A = bar)
- Gap: actual candlestick data in windows; frame letters in rail; padded card text
- Evidence: gauntlet/round3/candidate-b.png
- Route: grok-4.7-high / claude-opus-5-5-high

### overlay-first-viewport round 4
- Verdict: lost (B = bar)
- Gap: real multi-candle OHLC in every window; fill cards with live reserve/mint/freeze/buyers/inflow, not dashes
- Evidence: gauntlet/round4/candidate-a.png
- Route: grok-4.7-high / claude-opus-5-5-high

### smoothing
- Route: grok-4.7-medium
- Evidence: gauntlet/smooth.txt
