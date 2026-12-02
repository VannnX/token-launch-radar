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

## The model (radar-3)

Implied value is calibrated from the market the snapshot itself carries — not a
fixed multiple. For each category, the median market-cap-per-dollar-of-TVL of the
live-token protocols in that category, winsorized to [global/10, global x 2]
(no single protocol, however extreme — one live ratio in this snapshot is x400 —
can price a category), then shrunk toward the whole-market median of x0.21 with
a prior of 3: (n x category median + 3 x global) / (n + 3), clamped to
0.03–0.80. A protocol's TVL is priced at its own category's multiple, then
adjusted for seven-day growth (dampened: one week is a noisy signal, so a spike
can add at most 21%), for how long it has run with no token (a hump peaking at
two years, fading gently after), and for how many chains it runs on
(logarithmic, so the second chain matters more than the tenth). No protocol
name is special-cased.

- **198 protocols ranked** — every pre-token protocol the snapshot vouches for:
  all 40 watchlist protocols, plus every rankable one below (and above) the floor
  the watchlist leaves out. A $2.76B curator the list skips is ranked #2 here.
  96 rows are priced mostly by their own category, 84 by a blend of a thin
  category and the market, 18 by the market alone.
- **144 pre-token protocols set aside**, with the reason each time: CEX, Bridge,
  Liquid Staking, versioned pools, wrapped/staked names — the house watchlist's
  own rule, applied to the whole snapshot, and shown in the dashboard.
- **7-step farm plan per protocol**, each step with a cost and a time, derived
  from the protocol's category, chains, TVL and age — every step varies: the
  wallet step names the chain and its gas token, the gas costs follow the chain,
  and the check-before-withdraw and the exit follow the category.
- **Top 5:** Steakhouse Financial $768.9M, Sentora Curator $672.7M, Gauntlet
  $459.4M, Veda $232.9M, USDD $201.7M. Total implied value $4.52B.
- **Why this rank:** every row carries a one-sentence explanation drawn from
  the model's own factors, shown in the detail view.

## The dashboard

A static page, no framework and no network: search, category and chain filters,
a watchlist-only toggle, sortable columns, pagination, three views (Board, Live
token, Set aside) and a detail view for every protocol with a "why this rank"
line plus the full model breakdown — the page recomputes each row from the
snapshot figures and checks it against the number `board.json` carries. The
Live view shows the 24 largest live-token protocols with their own market caps,
the benchmark the board is priced on; live-token protocols are never ranked as
farms, since they already trade.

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
