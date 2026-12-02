[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/VannnX/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/VannnX/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

# Token Launch Radar

Entry for the [make.fun](https://make.fun/bounty/token-radar-01) bounty
`token-radar-01`: build the best token launch radar. It reads a sealed snapshot of
every protocol DefiLlama tracks (758 protocols, 2026-11-14), works out which ones
record no token yet, ranks them by what their token would be worth if it launched
with its record as it stands, and hands in a web dashboard with the board, a detail
view for every protocol and the steps to farm it.

## The model (radar-2)

Implied value is calibrated from the market the snapshot itself carries — not a
fixed multiple. For each category, the median market-cap-per-dollar-of-TVL of the
live-token protocols in that category (at least three of them, else the whole
market's median of x0.21), clamped to 0.03–0.80 so one outlier never prices a
category. A protocol's TVL is priced at its own category's multiple, then adjusted
for seven-day growth, for how long it has run with no token, and for how many
chains it runs on. No protocol name is special-cased.

- **198 protocols ranked** — every pre-token protocol the snapshot vouches for:
  all 40 watchlist protocols, plus every rankable one below (and above) the floor
  the watchlist leaves out. A $2.76B curator the list skips is ranked #2 here.
- **144 pre-token protocols set aside**, with the reason each time: CEX, Bridge,
  Liquid Staking, versioned pools, wrapped/staked names — the house watchlist's
  own rule, applied to the whole snapshot, and shown in the dashboard.
- **7-step farm plan per protocol**, each step with a cost and a time, derived
  from the protocol's category, chains, TVL and age.
- **Top 5:** Steakhouse Financial $548.6M, Sentora Curator $473.4M, Gauntlet
  $326.7M, Veda $314.1M, USDD $150.3M. Total implied value $3.93B.

## The dashboard

A static page, no framework and no network: search, category and chain filters,
a watchlist-only toggle, sortable columns, pagination, three views (Board, Live
token, Set aside) and a detail view for every protocol with the full model
breakdown — the page recomputes each row from the snapshot figures and checks it
against the number `board.json` carries. The Live view shows the 24 largest
live-token protocols with their own market caps, the benchmark the board is
priced on.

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
- `dashboard/` — `index.html`, `app.css`, `app.js` (34 KB in all, so the judge
  reads the whole source)
- `screenshots/` — the board, a detail view and a filtered view
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file naming the owner's Solana wallet

Implied value is this entry's own claim, never make.fun's. A protocol is
pre-token when its DefiLlama record carries no token — never a claim that it
has none.
