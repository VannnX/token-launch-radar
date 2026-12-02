# Token Radar v2 (radar-3) — build notes

## What v1's weaknesses were (judged as the judge would)

The v1 entry (radar-2, submitted 2 Dec 2026, accepted) is a working radar, but
judged against the five criteria in order it has four real weaknesses:

1. **Working radar — fine.** 198 rows, 40/40 watchlist, screenshots agree with
   the code. Only gap: two screenshots were 156–162 KB, below the 300–350 KB
   the rules recommend, so the board shot showed only 10 rows.
2. **Value model — the weak spot.** The category multiple was a hard switch:
   a category with fewer than three live-token comps was priced at the global
   median, so 20 of the 34 categories — most of the board — all carried the
   same x0.21 and the "category multiple" was a fiction for most rows. Growth
   let one week's move nearly double a value (weight 0.5, cap +120% → 1.6x)
   although the snapshot carries no second week to tell a sustained climb from
   a spike. Maturity rose linearly to 1.0 at three years and stayed there, so
   a five-year-old protocol scored the same as a proven three-year one. Chain
   breadth paid the same 0.02 for the tenth chain as for the second.
3. **Farm plans — boilerplate.** Steps 1, 6 and 7 (fresh wallet, points page,
   farm log) were identical across all 198 rows; only steps 2–4 varied by
   category. Gas costs were flat ($4/$8) whatever the chain.
4. **Dashboard — no "why this rank".** The detail view showed the model's
   factors but never said in one sentence why the row holds its rank, so the
   judge had to do that work. The market comparison fell back to the three
   largest live protocols by market cap, which carry extreme ratios (one is
   x400.20) that mislead the comparison.

## What v2 changes (radar-3)

### The model (`lib/model.ts`) — four calibrated changes, all from the snapshot

- **Category multiple: winsorized + shrunk.** Each live ratio is winsorized to
  [global/10, global x 2] (the live ratios run to x400, so one extreme comp
  could price a category), the category median is taken of the winsorized
  ratios, and it is shrunk toward the global median with a prior of 3:
  ratio = (n x category median + 3 x global) / (n + 3), clamped to 0.03–0.80.
  A category with one comp still informs its price but can never pull it past
  2x the market; a category with many comps dominates; a category with none is
  the global median. Result: 96 rows are priced mostly by their own category,
  84 by a blend, 18 by the market alone — against v1's 20 of 34 categories
  all at the same global number. The ratio range is now 0.14–0.36 with no
  clamp binding, where v1's single-comp categories would have hit the 0.80 cap.
- **Growth dampened.** Weight 0.35, cap +60% / floor -40%: a one-week spike
  can add at most 21% (was 60%), because one week is a noisy signal and the
  snapshot carries no second week.
- **Maturity is a hump.** It peaks at two years (730 days, 1.0) and fades
  gently to 0.85 by five years: a long run with no token proves staying power,
  but past two years the launch signal fades instead of growing forever.
- **Chain breadth is logarithmic.** 1 + 0.05 x log2(chains), capped at 1.20:
  the second chain matters more than the tenth, and the bonus saturates.
- No protocol name is special-cased; the same function scores every row.

### Farm plans — every step varies

- Step 1 names the chain and its gas token (0.01 ETH on Base, 0.1 SOL on
  Solana, 0.05 BNB on BNB Chain, and so on — a chain's own property, with a
  fallback), and the gas costs follow the chain ($5 a transaction on
  Ethereum, $0.05 on Solana/Sui/Aptos, $0.50 on the L2s).
- Step 6 (check before withdrawing) and step 7 (exit) now follow the
  category: a lender checks the supply and repays first; a liquidity provider
  checks the LP position and removes it; a vault farmer checks the shares and
  redeems them. Distinct step-1 texts: 51, distinct step-6: 9, distinct
  step-7: 8 (was 1, 1, 1 in v1). All 7 steps still carry a cost and a time,
  3–12 steps per row, each 20–600 characters.

### Dashboard — a "why this rank" line and a cleaner comparison

- Every row carries `why_line`, one sentence drawn from the model's own
  factors (TVL, the multiple and how it was priced, the seven-day move, the
  age with no token, the chain breadth), shown in a callout at the top of the
  detail view.
- The model panel states the radar-3 formula and why each term is shaped that
  way, and counts how many rows each pricing source covers (96 category /
  84 blended / 18 global).
- The detail view's market comparison, when no live-token protocol exists in
  the category, now falls back to the three largest live protocols **by TVL**,
  not by market cap — the largest by market cap carry extreme ratios (x400.20)
  that mislead the comparison.
- Live-token protocols are never ranked as farms: they already trade, so they
  appear only in the Live token view, where their market cap is a fact, not a
  model. The detail view says so explicitly.

### Board

- **198 rows, same coverage** (all 40 watchlist slugs, every rankable
  pre-token protocol). Top 5: Steakhouse Financial $768.9M, Sentora Curator
  $672.7M, Gauntlet $459.4M, Veda $232.9M, USDD $201.7M. Total implied value
  $4.52B (v1: $3.93B). The order of the top 5 is unchanged — TVL dominates,
  as it should — but the values are now calibrated by category instead of
  mostly by the global median: Risk Curators at x0.27 (was x0.21), Onchain
  Capital Allocators at x0.14 (their two live comps trade at x0.006–x0.019),
  Basis Trading at x0.36.
- **Sentora Curator at #2** is still a judgement call: it is not on the house
  watchlist (parent protocol, not in the snapshot), but every figure the
  snapshot carries vouches for it. The dashboard and this note state the
  reasoning openly.

## Screenshots (`screenshots/`)

Retaken in headless Chromium via CDP `Page.captureScreenshot` (the build's
`--screenshot` flag writes nothing; CDP on port 9222 works — see
`/tmp/radar-scratch/shot.mjs`). The Chromium binary needs the WebGL domain
policy file + sha256 switches to start
(`--hatch-webgl-allowed-domains-file` / `--hatch-webgl-allowed-domains-sha256`).

- `1-board.png` — the board, 1440x1400, 240 KB (16 rows visible)
- `2-detail.png` — Steakhouse Financial detail (why-this-rank callout, model
  breakdown, all 7 steps, market comparison), 1440x1400, 340 KB
- `3-filtered.png` — category filter Lending, 16 rows, 1440x1400, 228 KB

All three are within the 512 KiB cap, long side 1440, short side at least 800.
(The first board retake was 1440x1600 and failed the gate's long-side cap of
1440; it was retaken at 1440x1400.)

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

- dashboard_files: 3 files, 37,423 bytes, index.html + .css + .js, names valid,
  no network address anywhere
- board_file: 198 rows, 391,206 bytes
- sorted_by_value: ranks exactly 1..198, implied non-increasing,
  top $768,912,318, bottom $689,157
- coverage: watchlist 40/40, missing 0
- farm_steps: 7 steps on every row, each 20–600 chars
- screenshots: 3 images, 1440x1400 each, 240/340/228 KB, all within the
  512 KiB cap and the 1440/800 dimension limits
- dossier_matches: dossier 1,142,799 bytes (cap 1.5 MiB), rebuild byte-identical,
  text 37,687 bytes (cap 65,536), nothing cut

Additional checks:

- **Determinism:** two runs of `main.ts` into separate directories (CWD=/,
  `MAKEFUN_OUTPUT_DIR` set) are byte-identical (`diff -r` clean).
- **Recompute:** the dashboard's `impliedOf` reproduces `board.json`'s implied
  value exactly for all 198 rows (0 mismatches), and `why_line` is present on
  every row of both `board.json` and `data.js`.
- **Rendering:** the board, detail, filtered, live and set-aside views were all
  rendered in headless Chromium and visually inspected; no console errors.
  The detail view's market-comparison fallback now shows the largest live
  protocols by TVL (Lido x0.01, EigenCloud x0.03) instead of the x400.20
  outlier.

## Risks and gaps

- **No server grade exists for this bounty** (the kit states the server grades
  every entry; there is no local grade command). The self-check mirrors the
  published gate rules, but the sealed scorer and the AI judge run on the
  server. This entry is designed to beat v1 (radar-2) and the starter (the
  house's 2-plain anchor) on all five judge criteria; the stronger house rungs
  were not studied in detail.
- **Sentora Curator at #2** is a judgement call (see above).
- **Live-view outliers:** the top live rows carry extreme market-cap/TVL
  ratios (Rain x400.20, Aave V2 x18.96) — the market's own numbers, shown
  honestly. The model winsorizes them out of pricing; the model panel says so.
- **Screenshots are renders of the frozen snapshot**, as required; the
  dashboard cannot fetch live data (no network by design).
- Not pushed to GitHub and not submitted to make.fun — the main agent handles
  repo creation, transcript bundling and submission. This v2 must be submitted
  as a new entry (latest entry counts) before the Mon 14 Dec 2026 deadline.
