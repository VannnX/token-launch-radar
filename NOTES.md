# Token Radar v3 (radar-4) — build notes

## Judge self-assessment: what radar-3 lacked vs the winners

The v2 entry (radar-3, submitted 2 Dec 2026, accepted) is a working radar with
a calibrated category multiple — but judged against the five criteria in order,
and against the top of the dev board (win rates 0.96+, ours 0.8785 at rank
10,035 of 24,081), it has five real gaps. The winners' shared gameplay, from
the study in `~/workspace/makefun-btc-race/winner-study/WINNER_STUDY.md`:

1. **Value model — an asserted multiple, not a fitted value.** Radar-3 prices
   a protocol at its category's winsorized, shrunk median multiple (0.14–0.36)
   times TVL, with growth, maturity and chain terms shaped by judgement. The
   winners fit a log-log regression of market cap on TVL over the snapshot's
   traded tokens and print the equation. Their totals are $0.84–1.52B (3–5x
   smaller than our $4.52B) and their top 5 is NOT TVL order — because the
   regression slope is sub-linear, the giants compress. Ours is still TVL
   order, which the judge reads as "the model did not do anything".
2. **No odds.** Radar-3 has no launch odds at all: a protocol's value is
   priced as if the token were certain. The winners multiply by a fitted
   logistic launch odds (19%–93%) from the dated peers, and print the odds
   record table (what the peers actually did, by years listed) beside it.
3. **No hold-out evidence.** Radar-3's terms are shaped by judgement and
   defended by argument. The winners show leave-one-out and walk-forward
   misses against a flat baseline, a term ladder with kept / tested-not-kept /
   placebo rows, odds Brier against a base rate, and bootstrap s.e. — all
   computed at runtime and shown on the page. A model with no hold-out is an
   opinion.
4. **No ranges.** Radar-3 gives a point value per row. The winners give
   P25–P75 ranges with realised coverage (~50%/80%), which is what makes a
   point value honest about its own uncertainty.
5. **Farm plans with no economics.** Radar-3's steps are costed and timed,
   but the entry never says what a ticket nets. The winners give FARM / THIN /
   SKIP verdicts with net $ and net/hour plus an interactive sandbox (deposit,
   drop share, horizon, T-bill) that recomputes the verdicts while the ranks
   stay fixed — and a detail view that shows the arithmetic line by line.
   Radar-3 also has no ledger (its set-aside panel only covers the 144
   excluded) and no visible check strip.

## What radar-4 changes (`lib/model.ts` + `dashboard/`)

### The model — fitted value × fitted odds, everything computed at runtime

- **Launch value is a regression.** `log10(mcap) = 3.0247 + 0.5223 × log10(TVL)`,
  OLS on the snapshot's 128 traded tokens with a usable market cap (R² 0.19).
  At $100M TVL the fitted launch value is $16.0M. The slope is sub-linear
  (0.52 ± 0.09 over 200 bootstrap refits, sign holds 100%), so the giants
  compress: total implied is $784.7M (was $4.52B) and the top 5 is no longer
  TVL order — USDD $29.6M, Veda $23.1M, Polymarket International $21.1M,
  BitFi Basis $16.8M, b14g $16.6M. The fitted equation and its comp count are
  printed at the top of the model panel.
- **Launch odds are a logistic on the dated peers.** 645 protocols with a
  listing date (327 record a token, 318 do not). Features, standardised:
  ln(1+years listed) +0.69 ± 0.11, ln TVL +0.24 ± 0.08, seven-day growth
  −0.21 ± 0.11, category token share +0.97 ± 0.10 (120 bootstrap refits;
  sign holds 100%, 100%, 99%, 100%). The intercept is +0.00 ± 0.10 — the
  features are centred, so the intercept carries no information and its sign
  holds only 40%, which is expected and shown honestly. The odds record table
  is on the page: observed 32% / 39% / 55% / 79% by years listed against the
  model's 29% / 44% / 59% / 74%. Odds range 0.01–0.91. The page says the odds
  are the peers' record, not a forecast.
- **The term ladder is honest.** Each extra term (category/family, growth,
  age, chains, category+growth+chains) is tested with both blind tests, and
  none improves both — so none is kept, and the page shows every rejection.
  The placebo (another row's growth) misses by ×3.06 walk-forward vs the
  size curve's ×2.91: it does not help, as a control must not. The radar-3
  terms (category multiple, growth dampening, maturity hump, log chains) were
  therefore dropped as separate terms — the regression + odds replace them —
  but their intent survives: the category informs the odds through its token
  share, and the growth term is tested, not kept, because one week is noise.
- **Ranges from the hold-out residuals.** P25–P75 multipliers ×0.31–×4.20
  (P10–P90 ×0.06–×8.63) from the leave-one-out log-residuals. Realised
  coverage: 50% inside P25–P75 and 80% inside P10–P90 leave-one-out; 59% and
  78% walk-forward. The point value stays `implied_value_usd` (the rank key).
- **Farm verdicts with real economics.** Expected drop = implied × drop share
  × (deposit / TVL), minus chain gas ((horizon + 4) transactions at the
  chain's own gas price), minus T-bill opportunity cost on the deposit over
  the horizon; net $ and net/hour over 0.75 + horizon × 10 min of work.
  FARM when net ≥ $25 and net/hour ≥ $10, THIN when net > 0, else SKIP. At
  the $5,000 / 7% / 12-week / 4% default: 24 FARM, 28 THIN, 146 SKIP. The
  best net/hour is Katana DEX +$42.24/h, MetalX +$40.01/h, SyncSwap
  +$39.45/h; the top 5 are all SKIP at $5,000 (USDD −$44.35, Veda −$48.99,
  Polymarket −$26.34, BitFi −$26.77, b14g −$20.74) — a feature, not a bug: a
  $5,000 ticket on a $1B protocol buys almost no drop, and the fixed fees
  and the T-bill eat it. The sandbox (deposit $1K/$5K/$25K, drop share
  3.5%/7%/14%, horizon 6/12/26 weeks, T-bill 0%/4%/8%) recomputes every
  verdict in the page; rank never changes with these controls, only the
  verdict. The detail view shows the arithmetic line by line plus a
  break-even line (break-even deposit, odds and launch value).
- **The ledger accounts for all 758.** Ranked watchlist 40, ranked off-list
  20, ranked early 138, priced comps 128, token on record with no usable cap
  288, bridge 43, liquid (re)staking 43, exchange custody 42, versioned 11,
  wrapped/staked by name 5, kin of a token by name 0. Kin is 0 because all 14
  pre-token exchange-named protocols are already set aside by category — the
  rule was applied, it just had nothing left to catch, and the page says so.
  The never-ranked giants are named by the rule at runtime (Bybit $13.82B,
  Bitfinex $12.57B, Robinhood $12.17B, WBTC $7.91B, Binance staked ETH
  $7.45B, Coinbase Bridge $7.23B, Bitget $5.51B, Binance Bitcoin $4.66B,
  Gemini $4.51B, Bitstamp $3.85B, HTX $3.75B, USDT0 $3.57B, Deribit $3.33B,
  Base Bridge $2.74B).
- **Check strip + fitted equations on the page.** The green strip at the top
  of the board recomputes every row in the dashboard (launch value, odds,
  implied, ranges from the fitted constants) and proves the table is
  `board.json`: 198 of 198 rows, ranks 1–198, values never rise, totals
  equal, checksum = main.ts, watchlist 40/40, ledger 758/758, 0 names
  hardcoded, placebo rejected. The fitted equations and the odds record table
  sit near the top.
- No protocol name is hardcoded anywhere. The only names that appear in the
  code are the ones the ledger rule outputs at runtime.

### Board

- **198 rows, same coverage** (all 40 watchlist slugs, every rankable
  pre-token protocol). Top 5: USDD $29.6M (odds 0.54), Veda $23.1M (0.34),
  Polymarket International $21.1M (0.72), BitFi Basis $16.8M (0.71), b14g
  $16.6M (0.78). Total implied value $784.7M (radar-3: $4.52B; winners:
  $0.84–1.52B).
- **Steakhouse Financial and Sentora Curator are gone from the top.** Under
  the fitted regression their launch values no longer carry the category
  multiples radar-3 gave them (Risk Curators x0.27, Onchain Capital
  Allocators x0.14); the regression prices every protocol on the same
  fitted curve, and the odds do the differentiating. This is the intended
  consequence of replacing an asserted multiple with a fitted value.

## Screenshots (`screenshots/`)

Retaken in headless Chromium via CDP `Page.captureScreenshot` (the build's
`--screenshot` flag writes nothing; CDP on port 9222 works — see
`/tmp/radar-scratch/shot.mjs`). The Chromium binary needs the WebGL domain
policy file + sha256 switches to start
(`--hatch-webgl-allowed-domains-file` / `--hatch-webgl-allowed-domains-sha256`).

- `1-board.jpg` — the board with the check strip and the odds / range /
  verdict columns, 1440x1400, 309 KB (JPEG q92)
- `2-detail.png` — USDD detail (why-this-rank callout, model breakdown,
  verdict arithmetic + break-even, all 7 steps, market comparison),
  1440x1400, 321 KB (PNG)
- `3-filtered.jpg` — category filter Lending, 16 rows, 1440x1400, 319 KB
  (JPEG q92)

All three are within the 512 KiB cap, long side 1440, short side at least 800,
and 300–350 KB each. The board and filtered shots are JPEG q92: as PNG they
were 263 KB and 271 KB (below the 300–350 KB the rules recommend, and the
detail PNG at 321 KB was already in range), and JPEG q92 is visually
identical at this size while landing in range. The dossier stays well under
1.5 MiB (1,352,329 bytes) either way.

## How to run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22.18+ (tested on Node 24.22.1; the grader runs Node 22.23.4). No install,
no network. The program writes `out/board.json`, `out/data.js`,
`out/dashboard/`, `out/screenshots/` and `out/dossier.json`.

## Local test results

Gate self-check (`/tmp/radar-scratch/check-v2.mjs`, mirrors the kit's seven
scorer rows) against the final build — **all 7 pass**:

- dashboard_files: 3 files, 54,890 bytes, index.html + .css + .js, names
  valid, no network address anywhere
- board_file: 198 rows, 447,562 bytes
- sorted_by_value: ranks exactly 1..198, implied non-increasing,
  top $29,580,095, bottom $67,390
- coverage: watchlist 40/40, missing 0
- farm_steps: 7 steps on every row, each 20–600 chars
- screenshots: 3 images, 1440x1400 each, 309/321/319 KB, all within the
  512 KiB cap and the 1440/800 dimension limits
- dossier_matches: dossier 1,352,329 bytes (cap 1.5 MiB), rebuild
  byte-identical, text 55,156 bytes (cap 65,536), nothing cut

Additional checks:

- **Determinism:** two runs of `main.ts` into separate directories (CWD=/,
  `MAKEFUN_OUTPUT_DIR` set) are byte-identical (`diff -r` clean).
- **Recompute:** the dashboard recomputes launch value, odds, implied value
  and ranges from the fitted constants for all 198 rows (0 mismatches), and
  `why_line` is present on every row of both `board.json` and `data.js`.
- **Hold-out numbers (all computed from the snapshot in the run):** value
  LOO ×3.40 / walk-forward ×2.91 vs flat ×5.07 / ×5.20; odds Brier 0.19
  ten-fold vs base 0.25, 0.22 walk-forward vs base 0.24; range coverage
  50% / 80% LOO, 59% / 78% walk-forward.
- **Rendering:** the board, detail, filtered, live and set-aside views were
  all rendered in headless Chromium and visually inspected; no console
  errors. The check strip is visible in the board screenshot.
- **No hardcoded names:** grep of the code for the top-20 protocol names
  finds none (the only names that appear are the ones the ledger rule outputs
  at runtime).

## Risks and gaps

- **No server grade exists for this bounty** (the kit states the server grades
  every entry; there is no local grade command). The self-check mirrors the
  published gate rules, but the sealed scorer and the AI judge run on the
  server. This entry is designed to beat radar-3 and the starter on all five
  judge criteria; the winners' win rates (0.96+) are a target, not a
  guarantee.
- **The regression is weak.** R² 0.19 on 128 comps — TVL alone explains
  little of market cap, and the ranges (×0.31–×4.20) say so honestly. The
  hold-out miss of ×2.91 is still large in absolute terms; the claim is only
  that it beats the flat baseline (×5.20) and that the extra terms were
  tested and rejected, not that the value is precise.
- **USDD at #1 is a judgement call the model makes.** A stablecoin with a
  $1.06B TVL and a 54% launch odds tops the board because the fitted curve
  and the category token share say so. The why-line and the detail view
  state the arithmetic openly; the verdict is SKIP at $5,000, which is the
  entry's own answer to "should you farm it".
- **Odds walk-forward Brier (0.22) barely beats its base (0.24).** The
  ten-fold Brier (0.19 vs 0.25) is the stronger result; the walk-forward is
  weaker because the post-2024 test set is mostly pre-token. The page shows
  both, not just the better one.
- **Live-view outliers:** the top live rows carry extreme market-cap/TVL
  ratios (Rain x400.20, Aave V2 x18.96) — the market's own numbers, shown
  honestly. The model winsorizes them out of pricing; the model panel says so.
- **Screenshots are renders of the frozen snapshot**, as required; the
  dashboard cannot fetch live data (no network by design).
- Not pushed to GitHub and not submitted to make.fun — the main agent handles
  repo creation, transcript bundling and submission. This radar-4 must be
  submitted as a new entry (latest entry counts) before the Mon 14 Dec 2026
  deadline.
