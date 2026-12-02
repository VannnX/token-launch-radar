# Token Radar — build notes

## What was built

A complete `token-radar-01` entry in this directory (`token-launch-radar`), built
from the kit at `kits/token-radar-01/token-radar-01-kit/`. The entry is a Node 22
program (`main.ts`, stdlib only) that reads the sealed snapshot (758 protocols,
`as_of` 2026-11-14, floor $50M, watchlist 40) and writes a ranked board, a
dashboard and a dossier.

### The model (radar-2, `lib/model.ts`)

- **Coverage:** 198 rows — every pre-token protocol the snapshot vouches for.
  All 40 watchlist slugs are ranked, plus every rankable protocol the watchlist
  leaves out, including above the floor: Sentora Curator ($2.76B TVL, Risk
  Curators) is ranked #2 although it is not on the house watchlist. The
  snapshot's ten fields record no token for it; the house list leaves it out
  for its parent protocol, a field the snapshot does not carry, so the radar
  ranks it on its own record. The list is a floor, never a ceiling.
- **Value:** `implied = round(TVL x ratio(category) x growth x maturity x chain)`.
  `ratio(category)` is the median mcap/TVL of the live-token protocols in that
  category (n>=3, else the global median 0.2138), clamped to [0.03, 0.80].
  Growth is `1 + clamp(change_7d, -60, 120)/100 x 0.5`; maturity is
  `0.6 + min(age, 1095)/1095 x 0.4` (unknown age 365d); chain is
  `1 + 0.02 x min(chains-1, 9)`. No name is special-cased. A market cap of
  zero or less is not priced (15 dead-token records, e.g. Multichain, would
  otherwise drag the global median from 0.2138 to 0.1689).
- **Top 5:** Steakhouse Financial $548.6M, Sentora Curator $473.4M, Gauntlet
  $326.7M, Veda $314.1M, USDD $150.3M. Range $548.6M–$597K, all 198 values
  distinct. Total implied value $3.93B.
- **Set aside:** 144 pre-token protocols, grouped by reason (CEX 42, Liquid
  Staking 38, Bridge 28, Canonical Bridge 15, versioned name 11, wrapped/staked
  name 5, Liquid Restaking 3, Restaked BTC 2), shown in the dashboard's
  Set-aside view with examples.
- **Farm plans:** 7 steps per row, each with a cost and a time, derived from
  category, chains, TVL tier ($50/$100/$150/$250 capital) and age (30/45/60-day
  hold). Steps include a fresh-wallet step, the category action, a weekly
  qualifying action, a second-chain repeat, the hold, a points-page check and a
  farm log with an exit plan.
- **Live view:** the 24 largest live-token protocols by market cap (non-CEX,
  mcap > 0), with mcap/TVL — the benchmark set the board is priced on.

### The dashboard (`dashboard/`, 34,851 bytes in all)

Dark theme, radar-sweep mark, no framework, no network. Search, category and
chain filters, watchlist-only toggle, sortable columns, 25-row pagination, three
views (Board / Live token / Set aside) and a detail dialog per protocol with the
full model breakdown (TVL, category multiple + priced count, base, growth,
maturity, chain, implied) and the 7-step farm plan. The page recomputes each
row's implied value from the snapshot figures (`impliedOf` in `app.js`, same
arithmetic and order as `lib/model.ts`) and states whether it matches
`board.json`. Hash routing (`#p=<slug>`, `#category=`, `#tab=`, `#watch=1`)
drives the three screenshot states. Total dashboard source is 34.9 KB, so the
whole of it fits in the dossier's 65,536-byte text with nothing cut.

### Screenshots (`screenshots/`)

Taken in headless Chromium via CDP `Page.captureScreenshot` (the build's
`--screenshot` flag writes nothing; CDP on port 9222 works — see
`/tmp/radar-scratch/shot.mjs`). The Chromium binary needs the WebGL domain
policy file + sha256 switches to start
(`--hatch-webgl-allowed-domains-file` / `--hatch-webgl-allowed-domains-sha256`).

- `1-board.png` — the board, 1440x900, 162 KB
- `2-detail.png` — Steakhouse Financial detail (all 7 steps + market
  comparison), 1440x1400, 315 KB
- `3-filtered.png` — category filter Lending, 16 rows, 1440x900, 156 KB

## How to run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22.18+ (tested on Node 24.22.1; the grader runs Node 22.23.4). No install,
no network. The program writes `out/board.json`, `out/data.js`,
`out/dashboard/`, `out/screenshots/` and `out/dossier.json`.

## Local test results

Gate self-check (`/tmp/radar-scratch/check.mjs`, mirrors the kit's seven scorer
rows) against the final build — **all 7 pass**:

- dashboard_files: 3 files, 34,851 bytes, index.html + .css + .js, names valid,
  no network address anywhere
- board_file: 198 rows, 339,361 bytes
- sorted_by_value: ranks exactly 1..198, implied non-increasing,
  top $548,611,101, bottom $597,212
- coverage: watchlist 40/40, missing 0
- farm_steps: 7 steps on every row, each 20–600 chars
- screenshots: 3 images, 1440x900 / 1440x1400 / 1440x900, 162/315/156 KB,
  all within the 512 KiB cap and the 1440/800 dimension limits
- dossier_matches: dossier 898,836 bytes (cap 1.5 MiB), rebuild byte-identical,
  text 35,115 bytes (cap 65,536), nothing cut

Additional checks:

- **Determinism:** two runs of `main.ts` into separate directories are
  byte-identical (`diff -r` clean).
- **Recompute:** the dashboard's `impliedOf` reproduces `board.json`'s implied
  value exactly for all 198 rows (0 mismatches).
- **Rendering:** the board, detail, filtered, live and set-aside views were all
  rendered in headless Chromium and visually inspected; no console errors.

## Risks and gaps

- **No server grade exists for this bounty** (the kit states the server grades
  every entry; there is no local grade command). The self-check mirrors the
  published gate rules, but the sealed scorer and the AI judge run on the
  server. The entry is designed to beat the starter (the house's 2-plain
  anchor) on all five judge criteria; the stronger house rungs (r1–r3) were not
  studied in detail.
- **Sentora Curator at #2** is a judgement call: it is not on the house
  watchlist (parent protocol, not in the snapshot), but every figure the
  snapshot carries vouches for it. If the judge reads the watchlist as a
  ceiling, this row could count against the entry; the dashboard and this note
  state the reasoning openly.
- **Live-view outliers:** the top live rows carry extreme market-cap/TVL
  ratios (Rain x400.20, Aave V2 x18.96) — the market's own numbers, shown
  honestly. The model clamps them out of pricing; the model panel says so.
- **Screenshots are renders of the frozen snapshot**, as required; the
  dashboard cannot fetch live data (no network by design).
- Not pushed to GitHub and not submitted to make.fun — the main agent handles
  repo creation, transcript bundling and submission.
