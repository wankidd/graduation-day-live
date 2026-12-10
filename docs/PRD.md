# Graduation Day Live — Product Requirements Document (build brief for Cursor)

Hackathon: **Long Tail** (CoinGecko API x Superteam Earn). Track: **Analytics, Data & Media**.
Deadline: submissions close **15 Dec 2026 23:59 UTC (16 Dec 07:59 MYT)**. Results 22 Dec.
Doc date: 8 Dec 2026. Owner: Wan Kidd (solo, with Cursor).

Conventions: `P0` = must ship, `P1` = should ship, `P2` = stretch. `VERIFY` = I could not confirm this against a loaded doc; check it before relying on it. Everything not marked VERIFY was read in the CoinGecko docs (docs.coingecko.com, pages named in section 15) or the Superteam listings.

---

## 0. Instructions for Cursor (read first)

You are building a hackathon entry in 7 days. Judges run it from the README and watch a 3-minute video. Optimise for: it works end to end, the data visibly drives the show, and the demo never depends on luck.

**Ground rules**
1. **Replay mode first.** Build the event pipeline so it consumes a *source* interface (`LiveSource` or `ReplaySource`). Build `ReplaySource` and the fixture recorder before touching live data, so the whole show (graduation, events, commentary, voice, round, settlement) runs offline from a JSONL fixture by end of Day 2. Live mode is the same pipeline with a different source.
2. **Never fabricate.** Replay must be labelled "REPLAY" in the UI and video. Fixtures must contain real recorded CoinGecko messages. Leaked keys or fabricated results disqualify the entry.
3. **Key hygiene.** `COINGECKO_API_KEY` lives only in the Node server env. Browser code calls our own `/api/*`. Commit `.env.example` only. Add a pre-commit check (`gitleaks` or a grep for `x-cg-`/key patterns).
4. **Milestones are vertical slices**, each demoable: M1 replay show (no chain) → M2 live ingest → M3 commentary + voice → M4 rounds on devnet + Blink → M5 share cards + cohort insight → M6 polish, README, video. Do not start a milestone until the previous one runs from a clean clone.
5. **Cut order if late:** P2 items, then share-card variants, then holder-concentration questions, then ElevenLabs-style TTS (keep browser TTS), then cohort stats. Never cut: replay mode, grounded commentary, one working round with onchain settlement hash, attribution, README.
6. **Wording guardrails** (enforced in code, see FR-13): no price predictions, no financial advice, no calls to action to trade, no "buy now/sell now". UI says "inflow/outflow" for whale events. Points only, devnet only.
7. Prefer boring tech, pinned versions, a single `pnpm` monorepo, `pnpm dev` one-command start, `pnpm replay` for offline demo, `pnpm test`.
8. When a requirement says `VERIFY`, write a 10-line spike script under `scripts/verify/` that hits the endpoint or library and prints the result, then update the requirement.

---

## 1. Pitch, track, scoring map

**Pitch.** *Graduation Day Live* is a live, voiced broadcast of Solana's long tail. When a pump-style token graduates from its bonding curve to a real DEX pool, the show goes live: a chart, a ticker of whale inflows/outflows, liquidity and volume events, and an AI commentator that may only say what the CoinGecko data payloads contain. Viewers play points-only prediction rounds ("will this pool still hold 70% of its liquidity after 60 minutes?") by tapping a Solana Blink or the web button. The round settles automatically and writes the outcome plus the SHA-256 hash of the exact CoinGecko data snapshot used onto Solana devnet, so anyone can recompute it. Each broadcast ends with a shareable report card and a running cohort stat ("of today's N graduates, X% still held 70% liquidity after an hour").

**Track fit (Analytics, Data & Media).** Track text: "Turn market data into something people read, watch and share ... The bar is insight." Track lens: "is the insight original and accurate, and would people share it?" Our insight: the *survival of graduated tokens*, measured live and verifiably; the media: a voiced broadcast + clips + report cards.

| Judging criterion (from the listing) | How we meet it | Evidence in repo/demo |
|---|---|---|
| Usefulness: a real problem for a specific user. "Would someone use it next week?" | Crypto content creators/community managers get a ready-made live graduation feed with voice and clips; players get a daily points game. | Overlay URL usable as an OBS browser source; Telegram/X clip posting; leaderboard |
| Coingecko data at work (data drives product) | Every event, caption, chart candle, round outcome and card number comes from CoinGecko onchain endpoints/WebSocket. | `docs/DATA_MAP.md`: UI element → endpoint/channel (like the kit's xray.json) |
| Execution (works end to end; runnable from README) | Replay mode runs with zero keys; live mode with one key; devnet program deployed; tests. | `pnpm replay`, CI, devnet program id in README |
| Solana integration (onchain data, wallets, payments, programs, Actions/Blinks) | Anchor program (rounds/votes/points/settlement hash), Solana Action/Blink for voting, wallet connect. | Program ID, tx links on devnet explorer, `actions.json` |
| Design and demo (clear UX, clear 3-minute story) | Single full-screen broadcast layout; scripted 2:50 demo (section 3). | Video, screenshots |

**Disqualifiers to avoid (listing):** slides/mock-ups without a working build; token use of CoinGecko; a reskinned Builder Kit recipe; leaked keys or fabricated results; one project entered in several tracks; pre-1 Dec work without a clearly separate new feature (this repo must be created on/after 8 Dec; say so in README).

### 1.1 Submission checklist (all required unless "optional")
- [ ] Public GitHub repo (created during the hackathon, commits from 8 Dec)
- [ ] Demo video **up to 3:00** (YouTube, Loom or X), viewable by anyone with the link
- [ ] Live link to the app (overlay + replay), or repo link if no UI
- [ ] README with: setup steps; `.env.example` (no real keys); **"How Coingecko API is used"**; **"How Solana is used"**; 2 to 4 screenshots/GIFs; "built from 8 Dec 2026" note
- [ ] CoinGecko attribution wherever data is shown (see 13.4)
- [ ] No key in client code, repo or git history; leaked-key scan passes
- [ ] Scores/labels we compute are marked "Scores are ours, not CoinGecko's" in the UI
- [ ] Form fields ready (draft text in Appendix A): project name + one-line pitch; role of Coingecko API; how it uses Solana; team X handles (@Litman_WFH); optional feedback on the API
- [ ] Posted build-in-public updates on X tagging @coingecko_api and @superteam (the listing asks for this)
- [ ] Claimed Analyst key via access form **by 12 Dec 23:59 UTC** (https://tally.so/r/4arjxO). Key lasts to 31 Dec; it covers 500k calls and 500 requests/min per the listing.

---

## 2. Users

| User | Job | What they see |
|---|---|---|
| **Viewer / player** (crypto-curious, on X or Telegram) | Watch something live, play a quick points game | Overlay page, Blink, leaderboard |
| **Creator / community manager** (Wan; his clients' communities) | Drop a live, voiced feed into streams and Telegram groups; get clips | OBS browser source URL, clip cards, Telegram post |
| **Judge** | Run it, see the data at work | README, replay mode, DATA_MAP, devnet txs |

---

## 3. Core demo script (target 2:50, hard cap 3:00)

Record from **replay mode** using a real fixture captured live earlier (label "REPLAY — recorded 10 Dec, real CoinGecko stream" on screen), plus 20 seconds of **live** footage proving the live pipeline connects. A pre-recorded fallback exists in two forms: (a) the final video itself; (b) `pnpm replay --fixture demo-a` at presentation time.

| Time | On screen | Narration / action | Data source on screen |
|---|---|---|---|
| 0:00–0:10 | Title card, then overlay idle: "Waiting for graduation… 14 graduates today" | "Every day hundreds of Solana tokens graduate from pump-style launchpads. Almost nobody knows what happens next. We watch live." | cohort counter (own DB) |
| 0:10–0:25 | `launchpad_graduated` arrives: card slides in with name, symbol, pool, dex id, graduation latency; header turns to LIVE; attribution footer visible | "A token just graduated. This is CoinGecko's new-token stream, not a mock." Show raw JSON toast of the WS message (`ty`, `ta`, `pa`, `t`) | OnchainNewToken (G4) |
| 0:25–0:45 | Chart starts filling from OHLCV backfill + live trades; token facts panel (mint/freeze authority, top-10 holder share, GT score) | Commentator voice: facts only ("Mint and freeze authority are both renounced. The top ten holders own 31 percent.") | token info REST, pool REST, OnchainTrade (G2) |
| 0:45–1:05 | Whale inflow ticker row appears with amount and short wallet; commentator reacts; row has "source: trade tx …" link | "A single inflow of $4,200 just landed, 3.1% of the pool's liquidity." (numbers are chips linking to payload fields) | OnchainTrade |
| 1:05–1:30 | Round opens (T0+60s): QR + Blink + "Vote" button; question: "Will this pool still hold ≥70% of its starting liquidity after 60 min?" Presenter taps the Blink on a phone (devnet wallet), vote tx confirms; yes/no counter ticks | "Points only, devnet only. One tap, one onchain vote." Show tx link | Anchor `cast_vote`, Action GET/POST |
| 1:30–1:55 | A volume-burst event and a liquidity-change event fire; commentator explains; chart annotated with event pins | "Volume in the last five minutes is 3.4 times the previous half hour." | OnchainPoolStats (G5), liquidity events REST |
| 1:55–2:20 | Clock chip "REPLAY ×40: +60 min"; settlement worker fetches the resolve reading; panel shows `reserve_in_usd` baseline vs now, outcome YES, snapshot hash `3f9a…`, "Settled onchain" tx link; click "Verify" → recomputes hash in browser and matches | "The result and a hash of the exact data are on Solana. Recompute it yourself." | pool REST at resolve time, Anchor `settle_round` |
| 2:20–2:40 | Report card + cohort panel: "Of today's 14 graduates, 6 (43%) held ≥70% liquidity after 60 min"; share card renders, "Post to X / Telegram" button shows the generated clip card | "Each broadcast ends as a card people can share." | own DB cohort, card endpoint |
| 2:40–2:50 | Leaderboard from devnet PlayerScore accounts; end slide: repo, live URL, "Data by CoinGecko API / On-chain data by GeckoTerminal" | CTA: repo + live link (no trading CTA) | getProgramAccounts |

Fallback rules for the recording day: if live graduation does not occur within 10 minutes, use fixture; never edit data, only trim time.

---

## 4. Functional requirements

IDs are stable; tests reference them. "AC" = acceptance criteria.

### 4.1 Graduation detection

**FR-01 (P0) Live graduation via WebSocket (Analyst key).**
- Connect `wss://stream.coingecko.com/v1?x_cg_pro_api_key=<key>` (server only). Header `x-cg-pro-api-key` also accepted per docs.
- Subscribe: `{"command":"subscribe","identifier":"{\"channel\":\"OnchainNewToken\"}"}`; expect `{"type":"confirm_subscription",...}`.
- Set filter (must send; it replaces the whole filter): `{"command":"message","identifier":"{\"channel\":\"OnchainNewToken\"}","data":"{\"network_ids\":[\"solana\"],\"event_types\":[\"launchpad_graduated\"],\"action\":\"set_filter\"}"}`; expect `{"code":2000,"message":"Subscription successful for solana"}`.
- Streaming payload (verified): `{"c":"G4","ty":"launchpad_graduated","n":"solana","ta":<token>,"tn":<name|null>,"tsy":<symbol|null>,"pa":<destination pool|null>,"fpa":<launchpad pool>,"t":<unix seconds>}`. Keys may arrive in any order; `tn`/`tsy` can be null; spam/NSFW not filtered.
- AC: on a fixture containing a `launchpad_graduated` message the engine creates one `Graduation` row within 1 s, dedupes repeats by `(ta)`, and handles `pa == null` (FR-02). Welcome handshake has two shapes (`{"code":3000,...}` and `{"type":"welcome",...}`); both must be tolerated.
- Only `launchpad_graduated` is subscribed by default (credit control). `launchpad_new` is optional (`NEWTOKEN_EVENT_TYPES` env) because it fires for every launch.

**FR-02 (P0) Resolve destination pool and enrich.**
- If `pa` is null: `GET /onchain/networks/solana/tokens/{ta}/info` → `launchpad_details.migrated_destination_pool_address` (field exists in the token-info response); retry every 3 s up to 60 s; fallback `GET /onchain/networks/solana/tokens/{ta}/pools` (default sort `h24_volume_usd_liquidity_desc`) and take the first pool whose `relationships.dex.data.id` is not `pump-fun`.
- Enrich: `GET /onchain/networks/solana/pools/{pool}` (attributes: `reserve_in_usd`, `volume_usd.*`, `transactions.*`, `pool_created_at`, `fdv_usd`, `base_token_price_usd`), and token info (`gt_score`, `mint_authority`, `freeze_authority`, `holders.count`, `holders.distribution_percentage.top_10`, `launchpad_details`).
- AC: `Graduation` row has `pool`, `dex`, `reserveUsd`, `top10Pct|null`, `authorities`, with null-safe fallbacks. DEX ids on Solana confirmed: `pumpswap`, `pump-fun`, `meteora-dbc`, `meteora-damm-v2`, `raydium-launchlab`, `raydium`.

**FR-03 (P0) Polling fallback for the Demo key (no WebSocket).**
- Demo base URL `https://api.coingecko.com/api/v3`, header `x-cg-demo-api-key`. Demo plan limit: 100 calls/min (docs). Demo cannot use WebSocket (paid plans only) — so run in `DETECTOR_MODE=poll`.
- Poll `GET /onchain/networks/solana/new_pools?page=1` every `POLL_NEWPOOLS_S` (default 20 s). The listing returns pools created in the past 48 h, 20 per page. Candidates: `relationships.dex.data.id ∈ {pumpswap, meteora-damm-v2, raydium}` and `pool_created_at` newer than last seen. Confirm each via token info: `launchpad_details.completed == true` and `completed_at` within `GRAD_RECENT_MIN` (default 15). Emit a synthetic `launchpad_graduated` with `source:"poll"`.
- Also poll `trending_pools` (60 s) only to seed the watchlist (FR-05).
- AC: with a recorded REST fixture, the poller emits the same Graduation as WS mode for the same token, tagged `source:"poll"`. Note the lower fidelity in README ("poll mode detects within ~20–60 s; WS mode within seconds").
- VERIFY: whether new_pools exposes `launchpad_details` directly (the docs page I loaded does not show it; token-info does). Demo-tier monthly credit allowance (pricing page returned 403 to my fetch).

**FR-04 (P0) Resilience.** WebSocket client: exponential backoff 1 s → 30 s with jitter; on reconnect, re-subscribe every channel and re-send every `set_filter`/`set_pools`; respond to server pings (10 s ping, 20 s pong timeout); log every reconnect. After reconnect, gap-fill trades through `GET /onchain/networks/solana/pools/{pool}/trades` (default returns last 300 trades of past 24 h; paging params need Analyst) deduped by tx hash. AC: kill the socket in a test, engine resumes within 35 s, no duplicate events (hash dedupe).

### 4.2 Watchlist and spotlight

**FR-05 (P0) Spotlight and watchlist.**
- *Spotlight* (max `SPOTLIGHT_MAX`=2): receives `OnchainTrade` (G2) + chart + full event engine for `SPOTLIGHT_MIN`=90 minutes after graduation.
- *Watchlist* (max `WATCH_MAX`=10): receives `OnchainPoolStats` (G5) only; used for cohort stats and volume-burst/holder-spike events; expires after `WATCH_MIN`=75 minutes (must outlive the 60-min resolve).
- Subscribe commands (verified shapes): `{"command":"message","identifier":"{\"channel\":\"OnchainTrade\"}","data":"{\"network_id:pool_addresses\":[\"solana:<pool>\"],\"action\":\"set_pools\"}"}`; same for `OnchainPoolStats`; unsubscribe with `unset_pools`. Lookup format is `network_id:pool_address`. Max 100 subscriptions per channel per socket; 10 connections on Analyst.
- AC: after expiry the pool is unsubscribed (assert via logs), credits tracked (FR-21).

### 4.3 Live event engine

All events are produced by a pure function `detect(state, input) → Event[]` so they are unit-testable against fixtures. Defaults are configurable via env or `config/thresholds.json`.

| Event type | Source | Rule (defaults) | Cooldown |
|---|---|---|---|
| `WHALE_INFLOW` / `WHALE_OUTFLOW` | G2 trade, `ty` = `b`/`s`, `vo` | `vo >= WHALE_MIN_USD` (2000) AND `vo >= WHALE_RESERVE_PCT` (2%) × latest `reserve_in_usd` (if reserve unknown, USD rule only) | 8 s per direction per pool |
| `LIQUIDITY_ADD` / `LIQUIDITY_REMOVE` | REST `pools/{pool}/liquidity_events` (Analyst; Solana PumpSwap and Meteora DAMM v2 only) polled every `LIQ_POLL_S` (15) | `volume_in_usd >= LIQ_EVENT_PCT` (8%) × reserve; `kind` is `add`/`remove` | 30 s |
| `LIQUIDITY_DRIFT` | REST pool `reserve_in_usd` every `RESERVE_POLL_S` (30; works on Demo) | change ≤ −`LIQ_DRIFT_PCT` (12%) vs 5 min earlier, or ≥ +25% | 120 s |
| `VOLUME_BURST` | G5 `m5` vs `m30` | `(m5.bvo+m5.svo) >= VOL_BURST_X` (3.0) × `((m30.bvo+m30.svo)−(m5.bvo+m5.svo))/5` AND m5 total ≥ `VOL_BURST_MIN_USD` (1500) | 180 s |
| `HOLDER_SPIKE` | G5 `m5.by` (unique buyers) | `m5.by >= BUYER_SPIKE_MIN` (30) AND `>= BUYER_SPIKE_X` (2.0) × previous snapshot's `m5.by` ≥ 60 s earlier | 180 s |
| `HOLDER_SHIFT` (P1) | REST token info `holders.count`, `distribution_percentage.top_10` every 120 s (Beta data, VERIFY update frequency) | count ≥ +25% in 10 min OR top_10 moves ≥ 3 percentage points | 300 s |
| `GRADUATION` | FR-01 | n/a | n/a |

Notes: trade `t` is **milliseconds**; PoolStats `t` and NewToken `t` are **seconds**; OHLCV channel's channel key is `ch` while the others use `c`. PoolStats arrives about 7 s after a swap (docs), OnchainTrade as fast as ~0.1 s on active pools. Stats are from the base token's perspective.

**FR-06 (P0)** Event schema (section 8) with `evidence[]` listing the payload fields used (`{source, channel|endpoint, path, value}`).
AC: unit tests with recorded fixtures assert exact event counts and evidence for each rule, including threshold edges (just below/above), cooldown, null reserve, unordered keys.

**FR-07 (P0)** Thresholds hot-reloadable via `POST /api/admin/thresholds` (ADMIN_TOKEN). AC: change `WHALE_MIN_USD` mid-replay, next trade respects it.

### 4.4 Commentator (grounded, no advice)

**FR-08 (P0) Grounded commentary.**
- Input to the LLM: only the event JSON (including `evidence[]`), the graduation facts and a rolling summary of prior commentary IDs. No web access, no tools.
- Output JSON: `{ "text": string, "claims": [{ "value": number|string, "evidencePath": string }] }` (≤ 28 words, one idea).
- A deterministic **validator** rejects and regenerates (max 2 tries, then falls back to a template string):
  1. Every number in `text` (regex over digits, %, k/m suffix) must equal a value in `evidence[]` after documented rounding, or a whitelisted derived value (ratio of two evidence values, shown with its formula in `claims`).
  2. Banned patterns (case-insensitive) fail: `will (pump|moon|dump|rise|fall|go)`, `going to`, `should`, `buy now`, `sell now`, `target`, `price (target|prediction)`, `guarantee`, `\d+x\b` as a forecast, `financial advice`, `alpha`, `gem`, `100x`, and `rug`/`scam` used as an accusation (allowed: "liquidity fell 40%"). The static footer disclaimer is fixed text, not generated.
  3. Required: neutral descriptive voice, past/present tense only.
- UI label under captions: **"Commentary is generated from CoinGecko data payloads. Scores and labels are ours, not CoinGecko's."**
- Fallback templates per event type exist and are tested.
- AC: unit tests with adversarial LLM outputs (fabricated number, price prediction, imperative) are all rejected; 100% of rendered captions in a replay pass the validator; each caption number is a clickable chip that opens the evidence field.
- LLM provider: abstract `LlmClient` (env `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`), default any chat-completions-compatible API. Model choice is the builder's call (VERIFY pricing/latency). Temperature ≤ 0.4; JSON mode if available.

**FR-09 (P0) Text-to-speech.**
- Default: browser `speechSynthesis` (no key, no cost; quality varies).
- Option (P1): server `/api/tts` with provider adapter (candidates: ElevenLabs, OpenAI TTS, Google Cloud TTS; all VERIFY: current API, pricing, latency, licence for hackathon video), caching MP3 by `sha256(voice+text)` so replay audio is deterministic and free after first render.
- Captions always shown; audio is skippable (`?mute=1`). OBS mode `?obs=1` hides controls.
- AC: caption → audio start ≤ 2 s after caption appears for browser TTS; cached TTS 0 API calls on second replay.

### 4.5 Broadcast overlay

**FR-10 (P0) Overlay page `/` (16:9, 1920×1080 safe, responsive down to 1280).** Regions: header (LIVE / REPLAY ×N badge, clock), token card, chart, event ticker, caption bar, round card, cohort strip, footer attribution.
- Chart: candlesticks. Backfill with `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=1&limit=120` (also `second` timeframe with aggregate 1/15/30 is available), then extend live by aggregating `OnchainTrade` ticks (`pu` price, `vo` volume) into 5-s candles server-side. Do **not** subscribe the `OnchainOHLCV` channel by default (each message costs 0.1 credit; at ~1 msg/s it is 8,640 credits/day per subscription). Optional flag `USE_OHLCV_WS=1`.
- Event pins on chart; ticker keeps last 20 events; each row has a link to the evidence (tx hash → explorer).
- Updates via Server-Sent Events from `/api/stream` (reconnect with `Last-Event-ID`).
- Footer attribution (13.4) always visible and included in OBS mode.
- AC: Lighthouse-free simple checks: renders from replay with zero console errors; FPS ≥ 30 on a laptop; attribution present in DOM and in screenshots; no request from the browser to coingecko hosts (assert in Playwright by blocking those hosts).

### 4.6 Prediction rounds (points only, devnet)

**FR-11 (P0) Round lifecycle.**
1. T0 = graduation time. T0+`BASELINE_DELAY_S` (60): capture baseline (`reserve_in_usd`, buys/sells, top10) and its hash.
2. Server calls `create_round` (authority) with `baseline_hash`, `question_kind`, `threshold_bps`, `closes_at = T0+VOTE_WINDOW_S` (600), `resolves_at = closes_at + RESOLVE_AFTER_S` (3600).
3. Viewers vote via Blink or web button (`cast_vote`), one vote per wallet per round.
4. At `resolves_at` the settlement worker fetches the resolve reading, evaluates, builds and hashes the snapshot, calls `settle_round(outcome, snapshot_hash)`.
5. Winners call `claim_points` (or the server relays it only if the user signs; the program requires the voter's signature) to add points to their `PlayerScore`.
- Question kinds (all about *liquidity/flow facts*, never price direction):
  - `0 LIQUIDITY_HOLDS` (P0): YES if `reserve_in_usd(resolve) >= threshold_bps/10000 × reserve_in_usd(baseline)`; default 7000 bps. Source: `GET /onchain/networks/solana/pools/{pool}`. If either value is null → outcome `VOID`.
  - `1 NET_FLOW_30M` (P1): YES if `transactions.m30.buys > transactions.m30.sells` at resolve (counts; fields verified in pool response). VERIFY: `include_volume_breakdown=true` for USD buy/sell split.
  - `2 TOP10_CONCENTRATION` (P2): YES if `holders.distribution_percentage.top_10 <= threshold` at resolve (Beta data).
- **Demo clock compression:** env `ROUND_RESOLVE_AFTER_S` (default 3600; demo 90) and in replay the worker reads the fixture's +60-minute reading. The UI shows "REPLAY ×40" and "(time compressed)" whenever compressed. Never present compressed rounds as live.
- AC: devnet integration test creates a round, casts two votes from two keypairs, settles after `resolves_at`, claims points, and asserts account states and that `snapshot_hash` equals the SHA-256 of the canonical snapshot served at `/api/rounds/:id/snapshot`.

**FR-12 (P0) Blink / Solana Action for voting.**
- Routes (on the public HTTPS server): `GET/OPTIONS/POST /api/actions/vote?round=<id>`, and `GET /actions.json` mapping `/*` → `/api/actions/*` (per the official `solana-developers/solana-actions` Next.js example).
- GET returns `ActionGetResponse`: `{type:"action", icon, title, description, label, links:{actions:[{label:"Yes, ≥70% holds", href:"/api/actions/vote?round=ID&choice=yes"},{label:"No", href:"…&choice=no"}]}}`. POST body `{account}` → build a transaction with the `cast_vote` instruction, return `createPostResponse({fields:{transaction, message}})` from `@solana/actions`. Headers via `createActionHeaders()`; include `OPTIONS` for CORS.
- If voting is closed or already voted: return an `ActionError` (HTTP 400, `{message}`).
- AC: `GET` passes a schema check against `ActionGetResponse` types; `POST` returns a base64 transaction that simulates successfully on devnet with a funded test wallet.
- VERIFY (could not load solana.com docs, they returned HTTP 429 / a bot checkpoint): (a) devnet support in blink clients: `createActionHeaders` may accept a `chainId` option to set the `x-blockchain-ids` header (CAIP-2 devnet); (b) whether X unfurls blinks only for users with a blink-aware wallet extension, and registry/allow-list requirements; (c) `dial.to` as a testing/renderer URL (`https://dial.to/?action=solana-action:<url>`). **Mitigation:** the web page always has a wallet-adapter "Vote" button on devnet; the Blink is a bonus in the demo.

**FR-13 (P0)** Web voting button using Solana wallet adapter (Phantom/Backpack/Solflare) on devnet; shows tx signature link; handles "already voted"/"closed". AC: Playwright test with a mock wallet adapter.

### 4.7 Settlement worker and onchain hash

**FR-14 (P0) Snapshot and hash.**
- Snapshot JSON (canonical: keys sorted, no whitespace, numbers as received strings):
`{"v":1,"round":ID,"pool":"…","kind":0,"params":{"threshold_bps":7000},"baseline":{"at":ISO,"endpoint":"/onchain/networks/solana/pools/{pool}","reserve_in_usd":"…","rawBodySha256":"…"},"resolve":{"at":ISO,"endpoint":"…","reserve_in_usd":"…","rawBodySha256":"…"},"outcome":"YES|NO|VOID","algorithm":"liquidity_holds_v1"}`
- `snapshot_hash = sha256(canonicalJson)` (32 bytes) stored in `Round.snapshot_hash`; full snapshot stored in DB and served read-only at `GET /api/rounds/:id/snapshot` (+ downloadable file).
- UI "Verify" button recomputes the hash in the browser from the served snapshot and compares to the account data read from devnet RPC.
- AC: tampering one character in a snapshot changes the hash and the verify UI shows MISMATCH (unit + e2e).
- Note: the raw API body is not publicly archived; we commit to its hash and the extracted fields. State that honestly in README ("trust model: settlement authority is us; anyone can recompute the hash; the data source is CoinGecko").

**FR-15 (P0)** Settlement is idempotent and retried: if `settle_round` fails, retry with backoff for up to 30 min; mark round `FAILED_SETTLE` and surface in UI; never settle twice (program enforces).

### 4.8 Clip / share cards and cohort insight

**FR-16 (P1) Share cards.** `GET /api/card/:graduationId.png?kind=live|report` returns a 1200×675 PNG: token name/symbol, mini chart, 3 key facts, top event, round outcome + short hash, CoinGecko attribution, "Scores are ours" label. Buttons: "Copy X post text" (pre-filled text, no hashtags, no price talk, includes link), "Send to Telegram" (server posts via bot token only when the operator clicks, never automatically; `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`). Library suggestion: `satori`/`@vercel/og` or `@napi-rs/canvas` (VERIFY choice).
AC: card renders from replay in < 3 s; text contains only validated numbers.

**FR-17 (P1) Cohort insight.** Persist every graduation's baseline and resolve reading. Endpoint `GET /api/cohort?hours=24` → `{graduates:N, resolved:M, held:K, heldPct, median:{reserveChangePct}, byDex:{pumpswap:{...}}}`. Overlay strip shows "Of N graduates in 24h, K (x%) still hold ≥70% of starting liquidity after 60 min (M resolved)". AC: matches a hand-computed value on a fixture of 12 graduations; labelled "our measurement".

### 4.9 Replay mode

**FR-18 (P0) Recorder.** `pnpm record --minutes 120 --out fixtures/<name>.jsonl` connects live and writes every WS message and every REST response (with endpoint, params, status, fetchedAt) as JSONL `{ "t_ms": offsetFromStart, "kind":"ws"|"rest", "channel|endpoint":"…", "payload": … }`. API keys are never written (strip headers/query).
**FR-19 (P0) Replay.** `pnpm replay --fixture demo-a --speed 1|10|40` feeds the *same ingest interface* (clock-injected); `REST` calls in replay are answered from the fixture by nearest-prior record for that endpoint+params. UI shows "REPLAY ×N · recorded <date> · real CoinGecko data". AC: replay produces byte-identical events across runs (deterministic IDs seeded from fixture); `pnpm test` includes a golden-file test of the event stream.
**FR-20 (P0)** Ship ≥ 2 fixtures in repo (`fixtures/demo-a.jsonl`, `demo-b.jsonl`, each ≤ 5 MB, gzip allowed) capturing one full graduation → +60-minute reading. Record them as soon as the Analyst key arrives (target 10 Dec).

### 4.10 Credits and rate budget

**FR-21 (P0) Credit guard.** Worker counts WS messages (0.1 credit each) and REST successes (1 credit each; failed requests count toward per-minute limits but not credits). Config: `CREDIT_BUDGET_DAILY` (default 25000), `RPM_LIMIT` (Analyst 500, Demo 100; client limiter uses 80%). Degrade ladder at 80%/95% of the daily budget: (1) cut spotlight to 1 and drop `OnchainTrade` for non-spotlight, (2) slow polls ×2, (3) stop new watchlist entries. Log and show a small "data budget" chip in admin view. AC: unit test with a synthetic message flood triggers each step.

---

## 5. Credit and rate budget (Demo vs Analyst)

Facts from docs: REST success = 1 credit; WS = 0.1 credit per message; Analyst = 500k calls/month, 500 RPM (listing); Demo = 100 calls/min (docs), monthly credits VERIFY; WS needs a paid plan (Basic+), `OnchainNewToken` needs Analyst+; max 10 sockets (Analyst), 100 subscriptions per channel per socket.

| Stream | Assumption (labelled estimate) | Credits/day |
|---|---|---|
| OnchainNewToken (graduated only) | ≤ 1,500 events/day | ≤ 150 |
| OnchainTrade, 2 spotlight pools | avg 1 msg/s each while active, 50% duty | ≤ 8,640 |
| OnchainPoolStats, ≤ 10 watch pools | ≤ 1 msg / 7 s each | ≤ 12,300 |
| REST enrich + polls (liquidity events 15 s, reserve 30 s, token info 120 s, 2 spotlight) | ≈ 2.7 calls/min per spotlight | ≈ 7,800 |
| Settlement + baseline | ~20 calls per round × ~20 rounds | ≈ 400 |
| **Total (worst case)** | | **≈ 29,000/day** |

Over 7 build/test days plus voting window this is well below 500k/month; the guard (FR-21) keeps it near 25k/day. During the build, keep live runs to short sessions and use replay.

Demo key mode (`API_TIER=demo`): no WS; poll-only (FR-03): ~3 calls/min for new_pools + trending, 2 for each spotlight → < 20 calls/min, under the 100/min limit.

---

## 6. Architecture

### 6.1 Stack (suggested; pin versions in lockfile)
- Monorepo: `pnpm` workspaces, TypeScript everywhere, Node 20+.
- `apps/server`: **Fastify** (or Hono) long-running Node process: ingest (WS + REST), event engine, commentary, TTS cache, settlement worker, SSE, REST API, Solana Actions routes, SQLite via `better-sqlite3` (WAL) or Postgres. Deploy to a host that allows long-lived processes + a volume (Fly.io, Railway, or a VPS). Not serverless.
- `apps/web`: **Next.js** (App Router) overlay + vote + leaderboard + verify pages; calls only our server; deploy to Vercel or the same host. (If time is short, serve the overlay as static files from the server.)
- `programs/graduation_day`: **Anchor** program. `@coral-xyz/anchor` latest on npm is 0.32.1 (verified via npm registry); match the Rust `anchor-lang` crate version (VERIFY). `@solana/actions` latest on npm is 1.6.6 (verified); its official example uses `@solana/web3.js ^1.95` (pin web3.js 1.x for Actions/Anchor; npm "latest" shows a 3.x line, so do not auto-upgrade; VERIFY compatibility).
- Libraries: `ws` (WS client), `zod` (payload validation), `vitest`, `playwright`, `@solana/wallet-adapter-*`, a charting lib (`lightweight-charts` suggested).
- Public RPC: devnet default; allow `SOLANA_RPC_URL` override (Helius/Triton free tier OK).

### 6.2 Components
Ingest (Source interface) → Normalizer (zod, schema per channel) → State store → Event Engine → Commentary (LLM + validator) → TTS → SSE broadcaster → Overlay. Side tracks: Round Manager (Anchor client), Settlement Worker, Snapshot/Hash service, Card Renderer, Cohort aggregator, Credit Guard, Recorder.

### 6.3 Data flow

```mermaid
flowchart LR
  subgraph CG[CoinGecko API / GeckoTerminal data]
    WS[wss://stream.coingecko.com/v1\nG4 NewToken, G2 Trade, G5 PoolStats]
    REST[REST /onchain/... pools, tokens, ohlcv, trades, liquidity_events, top_holders]
  end
  subgraph SRV[Server - Node, holds the API key]
    SRC[Source: Live or Replay]
    NORM[Normalizer + zod]
    ENG[Event Engine]
    COM[Commentator + Validator]
    TTS[TTS cache]
    RND[Round Manager]
    SET[Settlement Worker + Snapshot hash]
    ACT[Actions / Blink routes]
    API[REST + SSE API]
    DB[(SQLite)]
    GUARD[Credit/Rate Guard]
  end
  subgraph SOL[Solana devnet]
    PRG[Anchor program: Config, Round, Vote, PlayerScore]
  end
  WEB[Next.js overlay / vote / verify / leaderboard]
  X[X / Telegram: blink + cards]

  WS --> SRC
  REST --> SRC
  GUARD --- SRC
  SRC --> NORM --> ENG --> COM --> TTS --> API
  ENG --> DB
  ENG --> RND --> PRG
  SET --> PRG
  REST --> SET
  ACT --> PRG
  API --> WEB
  WEB -->|wallet adapter tx| PRG
  X -->|Blink GET/POST| ACT
  API -->|card png| X
```

---

## 7. Environment variables (`.env.example`)

| Var | Example / default | Purpose |
|---|---|---|
| `COINGECKO_API_KEY` | (empty) | Analyst or Demo key; server only |
| `API_TIER` | `analyst` \| `demo` | Selects base URL, header name, WS vs poll |
| `CG_BASE_URL` | `https://pro-api.coingecko.com/api/v3` (analyst) / `https://api.coingecko.com/api/v3` (demo) | REST base |
| `CG_KEY_HEADER` | `x-cg-pro-api-key` / `x-cg-demo-api-key` | Header name |
| `CG_WS_URL` | `wss://stream.coingecko.com/v1` | WS base (key sent via header or `x_cg_pro_api_key` query; prefer header) |
| `DETECTOR_MODE` | `ws` \| `poll` \| `replay` | Source |
| `NETWORK_ID` | `solana` | CoinGecko network id |
| `SOLANA_CLUSTER` | `devnet` | Never mainnet |
| `SOLANA_RPC_URL` | `https://api.devnet.solana.com` | RPC |
| `PROGRAM_ID` | (after deploy) | Anchor program |
| `SETTLER_KEYPAIR` | path to JSON keypair (devnet only, git-ignored) | Round authority |
| `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY` | — | Commentary |
| `TTS_PROVIDER` | `browser` \| `elevenlabs` \| `openai` \| `google` | Voice |
| `TTS_API_KEY` | — | If server TTS |
| `ADMIN_TOKEN` | random | Replay start/stop, thresholds |
| `PUBLIC_BASE_URL` | `https://…` | Action hrefs, card links |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | — | Optional clip posting |
| `CREDIT_BUDGET_DAILY`, `RPM_LIMIT` | `25000`, `400` | Guard |
| `SPOTLIGHT_MAX`, `WATCH_MAX`, `SPOTLIGHT_MIN`, `WATCH_MIN` | `2,10,90,75` | Subscriptions |
| `WHALE_MIN_USD`, `WHALE_RESERVE_PCT`, `LIQ_EVENT_PCT`, `LIQ_DRIFT_PCT`, `VOL_BURST_X`, `VOL_BURST_MIN_USD`, `BUYER_SPIKE_MIN`, `BUYER_SPIKE_X` | see 4.3 | Thresholds |
| `BASELINE_DELAY_S`, `VOTE_WINDOW_S`, `RESOLVE_AFTER_S` | `60,600,3600` (demo: `…,90`) | Round timing |

---

## 8. Data model and contracts

### 8.1 TypeScript types (shared package `packages/shared`)

```ts
type Source = "ws" | "poll" | "replay";

interface Graduation {
  id: string;               // sha256(`${token}:${graduatedAt}`).slice(0,16)
  token: string;            // ta
  symbol: string | null;    // tsy
  name: string | null;      // tn
  pool: string | null;      // pa or resolved destination pool
  fromPool: string | null;  // fpa (launchpad pool)
  dex: string | null;       // e.g. "pumpswap"
  graduatedAt: number;      // unix seconds (t)
  detectedAt: number;       // ms, server clock
  source: Source;
  facts: {
    reserveUsd: string | null; top10Pct: string | null; holdersCount: number | null;
    mintAuthority: "yes" | "no" | "unknown"; freezeAuthority: "yes" | "no" | "unknown";
    gtScore: number | null;
  };
}

type EventType = "GRADUATION"|"WHALE_INFLOW"|"WHALE_OUTFLOW"|"LIQUIDITY_ADD"|"LIQUIDITY_REMOVE"|"LIQUIDITY_DRIFT"|"VOLUME_BURST"|"HOLDER_SPIKE"|"HOLDER_SHIFT";

interface Evidence { source: "ws"|"rest"; channel?: "G2"|"G4"|"G5"; endpoint?: string; path: string; value: string | number | null; at: string; }

interface BroadcastEvent {
  id: string; graduationId: string; pool: string; type: EventType;
  at: string;                 // ISO; for replay: original recorded time
  severity: 1 | 2 | 3;
  metrics: Record<string, number | string | null>;   // numbers shown in UI
  evidence: Evidence[];
  txHash?: string;            // trades/liquidity events
  replay?: { speed: number };
}

interface Commentary { id: string; eventId: string; text: string; claims: { value: string|number; evidencePath: string }[];
  validated: boolean; fallbackUsed: boolean; model: string | null; audioUrl?: string; }

interface Round {
  id: string;                 // u64 as string
  graduationId: string; pool: string; token: string;
  kind: 0 | 1 | 2; thresholdBps: number;
  opensAt: number; closesAt: number; resolvesAt: number;   // unix s
  baselineHash: string;       // hex sha256
  status: "OPEN"|"CLOSED"|"SETTLING"|"SETTLED"|"VOID"|"FAILED_SETTLE";
  yes: number; no: number;
  outcome?: "YES"|"NO"|"VOID"; snapshotHash?: string; createTx?: string; settleTx?: string;
  compressedClock?: { speed: number };
}
```

### 8.2 Server API (worker ↔ web)

| Method + path | Description |
|---|---|
| `GET /api/stream` | SSE. Event names: `status`, `graduation`, `event`, `commentary`, `candle`, `round`, `settlement`, `cohort`. `id:` set for resume. |
| `GET /api/state` | Current spotlight(s), recent events (≤ 50), open round, mode (LIVE/REPLAY), credit chip |
| `GET /api/graduations?limit=` / `GET /api/graduations/:id` | History |
| `GET /api/rounds` / `GET /api/rounds/:id` / `GET /api/rounds/:id/snapshot` | Round + canonical snapshot JSON |
| `GET /api/leaderboard` | From devnet `PlayerScore` accounts (cached 10 s) |
| `GET /api/cohort?hours=24` | See FR-17 |
| `GET /api/card/:graduationId.png?kind=live\|report` | Share card |
| `POST /api/tts` `{text,voice}` → `audio/mpeg` (cached) | If server TTS |
| `POST /api/replay/start` `{fixture,speed}` / `POST /api/replay/stop` | ADMIN_TOKEN |
| `POST /api/admin/thresholds` | ADMIN_TOKEN |
| `GET /actions.json`, `GET/OPTIONS/POST /api/actions/vote?round=&choice=` | Solana Actions |

Errors: JSON `{error:{code,message}}`; Actions errors: `{message}` per Actions format.

### 8.3 CoinGecko endpoints used (all paths under `${CG_BASE_URL}`; verified at docs.coingecko.com)

| Purpose | Endpoint | Tier |
|---|---|---|
| New pools (poll fallback) | `GET /onchain/networks/solana/new_pools?page=` (pools from past 48 h; 20/page; >10 pages needs Analyst) | Demo ok |
| Trending (seed watchlist) | `GET /onchain/networks/solana/trending_pools?page=&duration=` | Demo ok |
| Pool data | `GET /onchain/networks/solana/pools/{address}` (`include=base_token,quote_token,dex`, `include_volume_breakdown`, `include_composition`) | Demo ok |
| Token pools | `GET /onchain/networks/solana/tokens/{token_address}/pools` | Demo ok |
| Token info | `GET /onchain/networks/solana/tokens/{address}/info` (`gt_score`, authorities, `holders` Beta, `launchpad_details`) | Demo ok |
| Pool OHLCV | `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/{timeframe}` (`timeframe`=day\|hour\|minute\|second; `aggregate`; `before_timestamp`; `limit` ≤ 1000; `token`; `currency`; `include_empty_intervals`). Candle = `[ts, o, h, l, c, v]` | Demo ok |
| Pool trades | `GET /onchain/networks/solana/pools/{pool_address}/trades` (default last 300 trades in past 24 h; `trade_volume_in_usd_greater_than`; `trading_period`, `cursor`, `per_page` need Analyst) | Demo ok (limited) |
| Liquidity events | `GET /onchain/networks/solana/pools/{pool_address}/liquidity_events` (Solana: PumpSwap, Meteora DAMM v2 only; history from May 2026; `cursor` paging; `kind` add/remove) | **Analyst** |
| Top holders (P1) | `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=` (Beta; max 40 on Solana) | **Analyst** |
| Megafilter (optional seed) | `GET /onchain/pools/megafilter` | **Analyst** |
| WS | channels `OnchainNewToken (G4)` **Analyst+**, `OnchainTrade (G2)`, `OnchainPoolStats (G5)`, `OnchainOHLCV (G3)` | paid (Basic+) |

Trade REST shape (for gap-fill): `data[].attributes` = `block_number, tx_hash, tx_from_address, from_token_amount, to_token_amount, price_from_in_usd, price_to_in_usd, block_timestamp, kind ("buy"/"sell"), volume_in_usd, from_token_address, to_token_address, is_anomalous`. Liquidity event shape: `kind ("add"/"remove"), base_token_amount, quote_token_amount, volume_in_usd, block_timestamp, tx_hash, tx_from_address`.

---

## 9. Anchor program (`programs/graduation_day`)

Points only; no tokens, no SOL transfers except rent. Devnet only.

**Accounts (PDAs)**

| Account | Seeds | Fields |
|---|---|---|
| `Config` | `["config"]` | `authority: Pubkey` (round creator/settler), `round_counter: u64`, `bump: u8` |
| `Round` | `["round", round_id.to_le_bytes()]` | `round_id: u64`, `token: Pubkey`, `pool: Pubkey`, `kind: u8`, `threshold_bps: u16`, `baseline_hash: [u8;32]`, `closes_at: i64`, `resolves_at: i64`, `yes_count: u32`, `no_count: u32`, `outcome: u8` (0 pending, 1 yes, 2 no, 3 void), `snapshot_hash: [u8;32]`, `settled_at: i64`, `bump: u8` |
| `Vote` | `["vote", round, voter]` | `round: Pubkey`, `voter: Pubkey`, `choice: bool`, `claimed: bool`, `bump: u8` |
| `PlayerScore` | `["score", owner]` | `owner: Pubkey`, `points: u64`, `rounds_played: u32`, `rounds_won: u32`, `bump: u8` |

Leaderboard = client reads all `PlayerScore` accounts (`getProgramAccounts` with the account discriminator filter), sorted by `points`.

**Instructions**

| Instruction | Signer(s) | Checks | Effect |
|---|---|---|---|
| `initialize(authority)` | payer | once | create `Config` |
| `create_round(kind, threshold_bps, baseline_hash, closes_at, resolves_at, token, pool)` | `config.authority` | `closes_at > now`, `resolves_at > closes_at`, `kind ≤ 2`, `threshold_bps ≤ 10000` | init `Round` with `round_id = config.round_counter`, increment counter |
| `cast_vote(choice)` | voter | `now < closes_at`, `outcome == 0`, Vote PDA not existing (init) | init `Vote`; bump `yes_count`/`no_count` |
| `settle_round(outcome, snapshot_hash)` | `config.authority` | `now >= resolves_at`, `outcome == 0`, `outcome_in ∈ {1,2,3}` | set outcome, hash, `settled_at`; emit event `RoundSettled{round_id, outcome, snapshot_hash}` |
| `claim_points()` | voter | round settled, `!vote.claimed` | `init_if_needed` `PlayerScore`; +10 participation; +100 more if `outcome != 3` and `choice` matches; if `outcome == 3` +10 only; `claimed = true`; update counters |

Errors: `VotingClosed`, `AlreadySettled`, `TooEarlyToSettle`, `NotAuthority`, `AlreadyClaimed`, `NotSettled`, `InvalidParams`. Emit events (`msg!` or Anchor events) for create/vote/settle to ease indexing. Use checked arithmetic.

**Tests (`anchor test`, localnet):** happy path; vote after close fails; double vote fails (PDA exists); non-authority settle fails; settle before `resolves_at` fails; claim before settle fails; double claim fails; VOID path; points math. Time control: use `closes_at/resolves_at` a few seconds ahead and `sleep`, or `warp` via `solana-test-validator --warp-slot` (VERIFY approach).

---

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| Latency (live) | Graduation message → overlay card p50 ≤ 3 s, p95 ≤ 6 s. Trade message → ticker row p50 ≤ 1.5 s. Event → caption ≤ 4 s. Caption → audio start ≤ 2 s (browser TTS). PoolStats-based events carry a ~7 s upstream delay (docs) — show it honestly. |
| Resilience | WS reconnect + resubscribe + gap-fill (FR-04); REST retries with backoff on 429/5xx honouring per-minute limits; LLM/TTS failure falls back to templates/captions only; SSE auto-reconnect; settlement retries 30 min. |
| Idempotency | Dedupe by tx hash (trades/liquidity), by token (graduation), by round id (settlement). |
| Logging | Structured JSON logs (`pino`): ws_connect/ws_close/reconnect, subscription changes, credits counters per minute, event emitted (id, type, evidence paths), commentary validate result, round create/settle tx signatures. Never log keys or full request headers. |
| Security | Key only in server env; browser blocked from CoinGecko hosts in e2e test; ADMIN_TOKEN on admin routes; CORS on Actions routes only; rate-limit public API; validate all inputs with zod; the settlement keypair is devnet-only and git-ignored. |
| Accessibility/UX | Captions always on; colour-blind-safe event colours; mute toggle; works at 1280×720. |
| Performance | Overlay ≥ 30 fps; server handles ≥ 50 msg/s ingest on a small VM. |
| Data retention | Keep raw WS/REST fixtures only for recorded sessions; DB keeps events and snapshots. |

### Test plan
1. **Unit (vitest):** payload parsers for G2/G4/G5/G3 (`c` vs `ch` key difference, ms vs s timestamps, null fields, unordered keys); event detector rules and thresholds with recorded fixtures (edges + cooldowns); commentary validator (fabricated number, forecast, imperative, rounding rules); canonical JSON + hash (golden vectors); credit guard ladder; round question evaluators (including null → VOID).
2. **Replay golden test:** `pnpm replay --fixture demo-a --speed 1000` produces the committed `golden/events.json`.
3. **Anchor tests:** per section 9 on localnet.
4. **Devnet integration:** script `scripts/devnet-e2e.ts` creates round (short timing), two keypair votes, settle, claim, verify hash against `/api/rounds/:id/snapshot`.
5. **Action contract test:** GET shape and POST returns a simulatable transaction (devnet).
6. **E2E (Playwright):** replay → overlay shows graduation, ≥ 3 event types, caption, round card, settlement, verify OK; asserts no browser requests to CoinGecko hosts; attribution visible.
7. **Soak (manual):** 2-hour live run on Dec 13: no memory growth > 20%, reconnect survived, credit use < budget.

---

## 11. Out of scope and guardrails

- **No real-money wagering.** Points only, devnet only, no tokens, no prizes, no entry fees. Rationale: wagering/gambling law risk, including in Malaysia. Not legal advice; keep the product on the points side. Do not add a mainnet option.
- **No trading calls.** No buy/sell/swap buttons, no Jupiter links, no price targets, no "gem/alpha" language, no predictions about price direction. Questions are limited to liquidity/flow facts.
- **No custody**; the only key the server holds is the devnet settlement authority.
- **No accusations.** Do not call a named token a "rug" or a wallet a "scammer"; describe measured changes ("liquidity fell 41% in 5 minutes").
- **Attribution required** on every data surface (13.4).
- Not in scope: other chains, mobile app, user accounts (wallet only), mainnet deployment, moderation tooling, auto-posting to X (cards are generated; posting is a manual click or copy-paste).
- Do not reuse Builder Kit recipe code as the product.

---

## 12. 7-day build plan (8 to 15 Dec 2026, MYT)

Key dates: **claim Analyst key today (deadline 12 Dec 23:59 UTC)**; submissions close **16 Dec 07:59 MYT**. Plan to submit by **15 Dec 18:00 MYT** to leave a buffer.

| Day | Date | Goals / deliverables | Exit check |
|---|---|---|---|
| 0 | Tue 8 Dec (evening) | Claim Analyst key via form; create repo; monorepo scaffold; `.env.example`; leaked-key scan; types + zod schemas for G2/G4/G5; start Anchor skeleton | `pnpm test` runs; repo public |
| 1 | Wed 9 Dec | **Replay-first:** Source interface, Replay source with hand-built mini fixture from docs examples, event engine v1 (whale/volume/holder), SSE, bare overlay with ticker. Start recorder script | Replay shows events end to end |
| 2 | Thu 10 Dec | Live ingest (WS G4/G2/G5 + REST enrich), reconnect/backoff, credit guard; **record fixtures** (aim for ≥ 2 real graduations incl. +60 min data); chart backfill + live candles | Live run + 2 fixtures committed |
| 3 | Fri 11 Dec | Commentator + validator + templates; browser TTS; captions; evidence chips; DATA_MAP.md | Validator tests green; captions in replay |
| 4 | Sat 12 Dec | Anchor program + tests; deploy devnet; round manager; web vote button; settlement worker + snapshot hash; verify UI | Devnet e2e script passes |
| 5 | Sun 13 Dec | Blink/Action routes + `actions.json`; leaderboard; poll-mode fallback (Demo key); 2-hour soak; fix reconnect issues | Blink GET/POST works on devnet; soak ok |
| 6 | Mon 14 Dec | Share cards, cohort insight, polish layout, optional server TTS, README drafts, screenshots (2–4), start recording video from replay + 20 s live | Draft video v1 |
| 7 | Tue 15 Dec | Final video (≤ 3:00) uploaded, README final, form text, build-in-public posts tagging @coingecko_api and @superteam, tag release, submit before 18:00 MYT | Submitted; confirmation saved |

### Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Analyst key arrives late / form missed (deadline 12 Dec 23:59 UTC) | No G4 stream | Claim now; build Demo-key poll mode (FR-03) as parallel path; Replay fixtures from any recorded data |
| No graduation occurs during recording | Dead demo | Replay-first design; ≥ 2 fixtures; record around busy hours |
| WebSocket is beta; drops or format surprises | Broken live feed | Reconnect/gap-fill; zod validation with quarantine log; REST fallback polling |
| Blink on X not rendering / devnet unsupported in blink clients | Weak Solana "wow" | Web vote button always works; blink demoed on dial.to/devnet if supported (VERIFY); record the vote on video |
| LLM hallucination / forecast language | Disqualification risk / credibility | Deterministic validator + templates; no price data in prompt except evidence; tests |
| TTS quality/cost | Weak demo | Browser TTS default; cache pre-rendered MP3 for demo |
| Credits burn | Stream cut | Credit guard; spotlight ≤ 2; no OHLCV WS |
| Liquidity-events coverage (PumpSwap/Meteora DAMM v2 only) | Missing LIQUIDITY events on other DEXes | Use reserve-drift polling as the universal signal; state limitation in README |
| Holder/top-trader data is Beta | Wrong numbers | Label "Beta data"; use buyers (`by`) from PoolStats for holder-spike; never claim accuracy beyond source |
| Solo bandwidth | Unfinished scope | Cut order in section 0; P2 dropped first |
| Other entries are similar (many due-diligence / survival dashboards exist on GitHub) | Blends in | Lead with live voiced broadcast + verifiable settlement + cohort measurement; do not pitch it as a dashboard |
| Time-compressed replay misread as live | Integrity issue | Persistent REPLAY/×N badge; narration says "replay of a real recorded graduation" |

---

## 13. Presentation, copy, attribution

13.1 Overlay copy uses "inflow/outflow", "liquidity", "pool", never "buy now/sell now". Footer static text: "Not financial advice. Points-only game on Solana devnet."
13.2 Commentary voice: neutral sports-desk tone, short, numeric, present tense.
13.3 Accessibility: caption contrast ≥ 4.5:1.
13.4 **Attribution (from brand.coingecko.com/resources/attribution-guide, loaded):** for price/market data use "Data provided by CoinGecko" / "Powered by CoinGecko API" with link to https://www.coingecko.com or https://www.coingecko.com/en/api; for on-chain data use "On-chain data provided by GeckoTerminal" / "Powered by GeckoTerminal" / "Powered by CoinGecko API" linking https://www.geckoterminal.com or https://www.coingecko.com/en/api. Logo attribution optional but allowed: download from the Brand Kit, do not copy sample images. Put in: overlay footer, share cards, README, video end slide, vote and verify pages.

---

## 14. README skeleton (required sections)

1. What it is (3 lines) + screenshots (2–4) + video link + live link
2. Quick start: `pnpm i`, `cp .env.example .env`, `pnpm replay --fixture demo-a` (no keys), `pnpm dev` (live, needs key)
3. **How Coingecko API is used**: table from DATA_MAP (UI element → endpoint/channel), tier notes, credit budget
4. **How Solana is used**: program ID (devnet), accounts/instructions, Blink/Action routes, wallet connect, snapshot hash settlement, trust model
5. Architecture diagram (mermaid)
6. Guardrails (points only, devnet only, no advice) and "Scores are ours, not CoinGecko's"
7. Testing, fixtures, how to record
8. Built from 8 Dec 2026 (new project); credits/attribution

---

## 15. Sources checked for this PRD (and what remains VERIFY)

Loaded: Superteam hackathon + five track listings (rules, judging, submission); Long Tail Builder Kit README and `site/KIT.md`; docs.coingecko.com pages: endpoint-overview, authentication (demo and pro), common-errors-rate-limit, WebSocket index, `OnchainNewToken`, `OnchainTrade`, `OnchainPoolStats`, `OnchainOHLCV`, `new_pools` by network, `trending_pools` by network, pool by address, pool OHLCV, pool trades, pool liquidity events, token info, top holders, x402; brand.coingecko.com attribution guide; `solana-developers/solana-actions` README and Next.js example routes (`transfer-sol`, `actions.json`); npm registry versions; a keyless call to the public GeckoTerminal v2 API for the Solana DEX list and a `new_pools` sample.

**VERIFY list (collected):**
1. Demo-tier monthly credit allowance (CoinGecko pricing page returned HTTP 403 to my fetch).
2. Whether `new_pools` includes `launchpad_details` (not shown on its docs page; token info does).
3. Blink behaviour: devnet support, X unfurl requirements, registry/allow-list, `createActionHeaders({chainId})`, dial.to usage. solana.com docs were blocked (HTTP 429 / bot checkpoint), and I only read the official example code and README.
4. `@solana/actions` 1.6.6 vs `@solana/web3.js` major version compatibility; Anchor crate/npm version alignment.
5. `include_volume_breakdown=true` response shape for USD buy/sell split (used by optional `NET_FLOW_30M`).
6. Update frequency/accuracy of Beta holder data (`holders`, `top_holders`).
7. Whether `OnchainOHLCV` pushes per-second messages for idle pools (credit estimate only).
8. TTS provider specifics (API, price, latency, licensing); LLM model choice/pricing.
9. Card renderer library choice (`satori` vs canvas).
10. Local time-warp approach for Anchor tests.
11. The public GeckoTerminal v2 host (`api.geckoterminal.com/api/v2`) responded keylessly to me, but it is not documented on docs.coingecko.com; do not depend on it. Use the documented Demo host.
12. Exact wording of the Superteam FAQ "Why is it called Long Tail?" (page renders it client-side; not loaded).

---

## Appendix A — Submission form drafts (edit before sending)

- **Project name and one-line pitch:** Graduation Day Live — a live, voiced broadcast of Solana token graduations, with points-only prediction rounds settled onchain with a verifiable data hash.
- **What role does Coingecko API play?** It is the whole data layer: the OnchainNewToken stream detects graduations; OnchainTrade and OnchainPoolStats drive the events and captions; pool, token-info, OHLCV and liquidity-event endpoints supply the chart, facts and round resolution. Every number on screen links back to a CoinGecko payload field; round outcomes are hashed from the exact CoinGecko readings.
- **How does the project use Solana?** An Anchor program on devnet holds rounds, votes, points and the settlement snapshot hash; voting is a Solana Action/Blink and a wallet-adapter button; a leaderboard reads PlayerScore accounts from chain. Points only, no real value.
- **Team X handles:** @Litman_WFH
- **Feedback on building with Coingecko API (optional):** (fill after the build: WS shapes `c` vs `ch`, ms vs s timestamps, credit visibility, new_pools `launchpad_details`).
