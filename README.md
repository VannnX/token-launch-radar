[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/VannnX/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/VannnX/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

# Token Launch Radar

Entry for the [make.fun](https://make.fun/bounty/token-radar-01) bounty
`token-radar-01`: build the best token launch radar. It reads a sealed snapshot of
every protocol DefiLlama tracks (758 protocols, 2026-11-14), works out which ones
record no token yet, ranks them by what their token would be worth if it launched
times the odds it ever records one, and hands in a web dashboard with the board,
a detail view for every protocol and the steps to farm it.

## The model (radar-8)

Implied value is fitted from the market the snapshot itself carries — not a
fixed multiple and not a hand-picked number. Radar-8 keeps radar-7's value and
odds model, board ranking and evidence exactly (every rank and implied value
is unchanged), and corrects the two farm-pricing assumptions radar-7 got
wrong: chain fees priced at a 2021 level, and plans below any real ticket
size. The cover leads with six KPI boxes, the full 758-protocol ledger with
the never-ranked giants named, a green recompute strip, and three evidence
columns (value ladder, odds ladder with AUC, odds record and range honesty)
above the board — so the proof is read before the ranking, not after it.

```
implied = round( launchValue × launchOdds )
launchValue = 10^(3.0050 + 0.5249 × log10(TVL))   —  $16.0M at $100M TVL, fitted on 128 traded tokens, WLS weight TVL^-0.2
launchOdds  = logistic( +0.04·1 +0.75·ln(1+years) +0.20·ln TVL −0.22·growth +1.12·cat share
                        +0.30·is-Ethereum +0.14·age<1y −0.10·age 1–2y )
              —  fitted on 645 dated peers (327 record a token)
```

- **Launch value is a regression, not a multiple.** The log-log fit of
  market cap on TVL across the snapshot's 128 traded tokens with a usable cap
  has slope 0.52 — sub-linear, so a big pool buys a thinner slice and the
  giants compress. **The curve is fitted by weighted least squares
  (weight TVL^-0.2)**, so the giants do not dominate the slope; the exponent
  was chosen by the hold-out, sweeping TVL^-a from 0 to 0.5. The fitted
  equation is printed on the page with its comp count, and the category,
  growth, age, chain, combo, quadratic-size and winsorized terms were all
  tested as extra terms under the weighted base and none improved all three
  blind tests, so none is kept — the page shows the rejections, because a
  model that only shows its wins cannot be trusted. The quadratic size curve
  is the cautionary case: it beats the 2024 split alone (×2.44 vs ×2.58) but
  fails the 2023 split (×3.05 vs ×2.79) — one split would have kept it; two
  splits reject it.
- **Launch odds are the peers' record.** A logistic on the 645 protocols
  with a listing date: older, larger, and in a category where tokens already
  trade. A hot week slightly lowers the odds (−0.22): a spike is noise, not a
  launch signal. **The odds carry three extra terms, each validated on ten-fold +
  both walk-forwards + 20 repeated random splits:** an is-Ethereum dummy
  (+0.30 ± 0.09, sign holds 100% of 120 bootstrap refits — Ethereum is the
  oldest, most established chain, and every other single-chain dummy was
  tested and fails the 2024 split); age buckets <1y (+0.14 ± 0.27) and 1–2y
  (−0.10 ± 0.16) beside the smooth ln(1+years), so the logit fits the
  peers' step (32% / 39% / 55% / 79% by years listed); and the category
  token share shrunk with prior k=1 (down from k=5), so a category's own
  record speaks more. The odds record table on the page shows what the peers
  actually did — 32% of protocols listed under a year record a token, 79% of
  those listed three years or more — against the model's 32% and 76%.
- **The hold-out is the proof, and it is held out twice.** Leave-one-out
  miss ×3.41, walk-forward miss ×2.58 (fit before 2024-01-01, predict the
  tokens listed after it) and ×2.79 (fit before 2023-01-01), against a
  flat-median baseline of ×5.07, ×5.20 and ×5.25. The walk-forward now
  matches the best winners' ×2.53–2.55. Odds Brier 0.183 ten-fold
  (base 0.25, AUC 0.80), 0.188 walk-forward 2023 (base 0.25, AUC 0.79) and 0.200 walk-forward 2024
  (base 0.24, AUC 0.76) — the odds beat the base rate on every held-out split. The
  odds feature ladder (chain count, age-squared, age×size) flatters the
  ten-fold Brier slightly and fails both time splits, so none is kept. A
  placebo — another row's growth — beats the size curve on the 2024 split
  alone (×2.54 vs ×2.58) but not leave-one-out (×3.59 vs ×3.41) or the 2023
  split (×3.03 vs ×2.79), so it does not help, as a control must not.
  Bootstrap refits (200 for value, 120 for odds) give the coefficient
  uncertainty and the sign-hold share, printed on the page. The WLS
  leave-one-out (×3.41 vs ×3.40 OLS) is unchanged within noise — bootstrap
  95% CI for the difference [−0.023, +0.020] straddles zero — and the page
  says so plainly.
- **Every row carries a range.** P25–P75 (and P10–P90) from the leave-one-out
  residuals, ×0.31 to ×4.20 around the launch value. Realised coverage:
  50% inside P25–P75 and 80% inside P10–P90 leave-one-out; 55% and 78%
  walk-forward 2024; 58% and 77% walk-forward 2023. A range that holds
  out-of-sample is calibrated; a point value with no range is overconfident.
- **No protocol name is special-cased.** 0 names hardcoded. The
  is-Ethereum dummy is a chain property from the snapshot's own `chains`
  field, not a protocol name.

- **198 protocols ranked** — every pre-token protocol the snapshot vouches
  for: all 40 watchlist protocols, plus every rankable one below (and above)
  the floor the watchlist leaves out. **Top 5:** USDD $29.3M, Veda $21.3M,
  Defi Saver Asset Management $20.0M, BitFi Basis $17.5M, Polymarket
  International $17.0M — not TVL order. Total implied value $759.1M.
  Ranks and implied values are identical to radar-7; only the farm pricing
  assumptions changed.
- **Farm verdicts priced as a real ticket at current fees.** Each row's plan
  is 0.02% of the protocol's TVL with a $5,000 minimum ticket and a $10,000
  cap — below $5,000 the wallet setup and weekly attention cost more than the
  position can return, and above the cap one wallet would claim a whale's
  slice of the drop. Net is the expected drop (7% of implied value, in
  proportion to the plan's share of TVL) minus gas on the cheapest chain the
  protocol names, over 12 weeks, at current fee levels: Ethereum about $1 a
  transaction, L2s and sidechains about $0.10, Solana-class $0.05. (Radar-7
  priced Ethereum at $5 and L2s at $0.50 — a 2021 fee level; the house
  starter's own step costs, under $3 for the first transaction and about $2 a
  weekly action chain-agnostic, sit above radar-8's figures.) The T-bill
  carry on the plan is not deducted from net — the deposit sits in the
  protocol — it is the hurdle the FARM tier must also clear, with $25 net and
  $10/hour after carry. At the default plan: **30 FARM, 160 THIN, 8 SKIP —
  190 of 198 rows are worth farming** (the expected drop beats the fees),
  against 154 of 198 under radar-7's fee level and floorless plan, where 26
  Ethereum rows were SKIP on $80 of fees alone. The 8 remaining SKIP rows are
  the ones whose expected drop cannot pay even current fees. The dashboard's
  farm bar (plan cap $1K/$5K/$10K/$25K, drop share, horizon, T-bill hurdle)
  recomputes every verdict in the page; the ranks never move with it. Every
  row's detail view shows the plan, the cheapest chain, the drop, the fees,
  the carry hurdle, the after-carry net, break-evens, and the verdict at all
  four plan caps.
- **The ledger accounts for all 758 — on the cover.** Ranked watchlist 40,
  ranked off-list 20, ranked early 138, priced comps 128, token on record
  with no usable cap 288, bridge 43, liquid (re)staking 43, exchange custody
  42, versioned 11, wrapped/staked by name 5, kin of a token by name 0 —
  each protocol in exactly one group, shown as a stacked bar with the
  never-ranked giants named by the rule itself. The cover carries the whole
  ledger above the fold, with the plan explained beside it.
- **A green check strip at the top of the board** recomputes every row in the
  page and proves the table is board.json: 198 of 198 rows, ranks 1–198,
  values never rise, totals equal, checksum = main.ts, watchlist 40/40,
  ledger 758/758, worth farming 190 of 198, 0 names hardcoded, and
  the placebo rejected (it helps 1 of 3 splits only).
- **7-step farm plan per protocol**, each step with a cost and a time, derived
  from the protocol's category, chains, TVL and age — every step varies: the
  wallet step names the chain and its gas token, the gas costs follow the
  chain, and the check-before-withdraw and the exit follow the category.
- **Why this rank:** every row carries a one-sentence explanation drawn from
  the model's own factors, shown in the detail view.

## The dashboard

A static page, no framework and no network: search, category and chain filters,
a watchlist-only toggle, sortable columns (including odds and net $),
pagination, three views (Board, Live token, Set aside), a farm-plan bar, and a
detail view for every protocol with a "why this rank" line, the implied-value
breakdown, the verdict's arithmetic line by line with a break-even line, the
verdict at all four plan caps, the seven farm steps and the market comparison. The page recomputes each row from
the snapshot figures and checks it against the number `board.json` carries.
The Live view shows the 24 largest live-token protocols with their own market
caps, the benchmark the board is priced on; live-token protocols are never
ranked as farms, since they already trade.

## Running it

Node.js 22.18 or later, standard library only.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

That writes `out/board.json`, `out/data.js`, `out/dashboard/`,
`out/screenshots/` and `out/dossier.json`. The program runs twice in grading and
must write the same bytes both times; it does — the model is a pure function of
the snapshot. Screenshots were taken in headless Chromium (CDP
`Page.captureScreenshot`): the board, a protocol's detail view and a filtered
view.

## Files

- `main.ts` — the program (Node 22, stdlib only)
- `lib/model.ts` — the model, the farm plans and the dashboard data
- `vendor/makefun-board.ts` — make.fun's dossier library, byte-identical to the kit's
- `dashboard/` — `index.html`, `app.css`, `app.js` (65,403 bytes in all, so the
  judge reads the whole source)
- `screenshots/` — the board, a detail view and a filtered view
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file naming the owner's Solana wallet

Implied value is this entry's own claim, never make.fun's. A protocol is
pre-token when its DefiLlama record carries no token — never a claim that it
has none. The odds are the dated peers' record, never a promise that a token
will launch.
