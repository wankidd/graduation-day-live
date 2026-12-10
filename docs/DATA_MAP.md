# DATA_MAP — UI element → CoinGecko source

Scores and labels we compute are ours, not CoinGecko's.

| UI element | Source | Path / fields |
| --- | --- | --- |
| LIVE / REPLAY badge | local | `DETECTOR_MODE` |
| Graduation name/symbol/pool | WS OnchainNewToken G4 | `tn`, `tsy`, `ta`, `pa`, `fpa`, `t`, `ty=launchpad_graduated` |
| Destination pool fallback | REST token info | `launchpad_details.migrated_destination_pool_address` |
| DEX id, reserve | REST pool | `relationships.dex.data.id`, `attributes.reserve_in_usd` |
| Mint/freeze, GT score, top-10 | REST token info | `mint_authority`, `freeze_authority`, `gt_score`, `holders.*` |
| Whale inflow/outflow | WS OnchainTrade G2 | `ty` b/s, `vo`, `tx`, `t` (ms) |
| Volume burst / buyer spike | WS OnchainPoolStats G5 | `m5.bvo/svo/by`, `m30.*`, `t` (seconds) |
| Chart candles | REST OHLCV minute + G2 ticks | `ohlcv_list`, trade `pu`/`vo` |
| Round outcome | REST pool at resolve | `reserve_in_usd` vs baseline |
| Attribution footer | static | CoinGecko / GeckoTerminal brand guide |

G4/G2/G5 `c` vs OHLCV `ch`. Trade `t` is milliseconds; NewToken and PoolStats `t` are seconds.
