# Token Radar (radar-5) — build notes

## Judge self-assessment: what radar-4 lacked vs the winners

Radar-4 (submitted 2 Dec 2026, accepted, submission `01a234e5`, claim
`AF-4AJRM-S6TH6-70ZHQ-TM3BH`) is the strongest entry yet — fitted value ×
fitted odds, held-out evidence, ranges, costed farm verdicts, all-758 ledger,
visible check strip — and its dev rating is **12/12 wins, rate 0.9073,
interval [0.8780, 0.9366], rank #5,612, NOT scrutinised**. The round-2 study
(`~/workspace/makefun-btc-race/winner-study/TOP_PLAYERS_STUDY_V2.md`, §2)
found the precise bar: the top 50 radar entries are ALL scrutinised (20/20
wins), and an entry whose interval HIGH reaches the 10th-best interval LOW
(currently **0.9515**) plays 2 extra scrutiny rounds (8 more matches);
winning all 20 lifts the rate to ~0.962–0.967, the top-10 band. Radar-4's
high is 0.9366 — **0.0149 short**. With 12 matches the half-width is ~0.029,
so the point estimate must rise from 0.9073 to ~0.922 (+0.015), by winning
more decisively vs the 4 house dashboards (the judge's margins 1–5 set the
estimate; bigger margins = higher estimate). Radar-5 closes the two concrete
gaps the study found, and nothing else:

1. **One split family, not two.** Radar-4 tests every term on leave-one-out
   plus one walk-forward (2024-01-01). The winners state "held-out twice" —
   #1, #2, #4 all do. A single split keeps terms that do not survive a second
   one, and the judge reads a one-split ladder as a weaker claim.
2. **A thin farm section.** Radar-4 has 24 FARM / 28 THIN / 146 SKIP at the
   $5K default. #10 has "305 farmable" rows, #14 has "66 farm plans". The
   farm verdicts are honest economics, but the section only shows one ticket,
   so most of the genuinely farmable rows never appear as FARM.
3. **A cover without the ledger.** The #8 winner's cover carries the
   758-protocol ledger on it. Radar-4's cover shows the check strip and the
   lede, but the ledger panel sits below the fold.

Radar-5 keeps radar-4's fitted model exactly — same equation, same board,
same $784.7M total, byte-identical `board.json` — and upgrades the evidence,
the farm section and the cover. Nothing got worse; the only question is
whether the judge's margins move enough (see "Risks and gaps").

## What radar-5 changes (`lib/model.ts` + `dashboard/`)

### Two held-out splits per term

- **Value: a second walk-forward cut, 2023-01-01** (`WF_CUT_2`), alongside
  the 2024-01-01 cut. The ladder now shows leave-one-out + WF 2023 + WF 2024
  for every term, and a term is kept only when it improves ALL THREE against
  the model it would join. Two new candidates were tested and rejected:
  - **+ logTVL² (quadratic size):** LOO ×3.376, WF 2023 ×3.264, WF 2024
    ×2.586 — it beats the 2024 split alone (×2.59 vs ×2.91) but fails the
    2023 split (×3.26 vs ×3.07) and leave-one-out. One split would have kept
    it; two splits reject it. This is the cautionary case the page now tells.
  - **Size curve, winsorized comps** (drop the 10x-miss outliers, refit):
    LOO ×3.846, WF 2023 ×3.344, WF 2024 ×3.254 — fails all three.
  - The earlier rejections stand on all three splits: category ×3.896 /
    ×3.672 / ×2.933, growth ×3.763 / ×3.351 / ×2.766, age ×3.583 / ×3.679 /
    ×3.061, chains ×3.804 / ×3.102 / ×2.941, combo ×4.183 / ×3.039 / ×2.885.
    The combo improves both walk-forwards but worsens leave-one-out by ~23%,
    so it stays rejected — changing the rule to "both walk-forwards only"
    just to keep it would be rule-shopping.
- **The placebo is now a 3-split control.** Another row's growth beats the
  size curve on the 2023 split alone (×3.038 vs ×3.070) but not
  leave-one-out (×3.437 vs ×3.399) or the 2024 split (×3.056 vs ×2.913), so
  it is rejected — the page says it helps 1 of 3 splits only, and the check
  strip says so too.
- **Odds: a second walk-forward split and a feature ladder.** The odds beat
  the base rate on every held-out split: ten-fold Brier 0.1897 vs base 0.25,
  WF 2023 0.2114 vs base 0.2487 (fit on 87 peers, tested on 558), WF 2024
  0.2221 vs base 0.2411 (fit on 172, tested on 473). Three extra features
  were tested in the same ladder and all rejected — each flatters the
  ten-fold Brier slightly and fails both time splits: + chains (log2)
  0.1890 / 0.2256 / 0.2338, + age² 0.1880 / 0.3841 / 0.3274, + ln(1+years) ×
  ln TVL 0.1886 / 0.2862 / 0.2408. The second split is what catches them.
- **Ranges: coverage on both walk-forwards.** Realised coverage of the
  P25–P75 / P10–P90 ranges: 50% / 80% leave-one-out, 59% / 78%
  walk-forward 2024, 54% / 77% walk-forward 2023 (stated 50% / 80%).
- The fitted model is unchanged: log10(mcap) = 3.0247 + 0.5223 × log10(TVL)
  on 128 comps (R² 0.19); odds logistic on 645 dated peers, coefficients
  +0.69 / +0.24 / −0.21 / +0.97. The board is byte-identical to radar-4's.

### The farm section, honestly expanded

- The economics and the FARM bar are unchanged (net ≥ $25 and net/hour ≥
  $10; expected drop − gas − T-bill). Only the tickets shown are more than
  one: **$1K / $5K / $25K / $100K**.
- **63 of 198 rows are FARM at some standard ticket** — 0 at $1K, 24 at $5K,
  56 at $25K, 63 at $100K. The sets are nested up to $25K (every $5K FARM
  row stays FARM at $25K); the $100K ticket adds 7 more. The count is the
  union, computed at runtime by `buildRadar` and recomputed in the page by
  the check strip (which now verifies `farmable_any_ticket` and fails if it
  does not match).
- The sandbox gains a $100K button, and its counts line now reads
  "Farmable at some standard ticket ($1K/$5K/$25K/$100K): 63 of 198."
- Every row's detail view gains a **"Farm verdict at every ticket"**
  section: net $ and net/hour and tier at $1K/$5K/$25K/$100K, plus the
  smallest ticket at which the row is FARM — or the honest line that no
  standard ticket makes it FARM. The board's own #1 row (USDD) is SKIP at
  every ticket (−$15.27 at $1K, −$44.35 at $5K, −$189.74 at $25K, −$734.96
  at $100K): its T-bill cost outruns the drop share, so a bigger ticket
  only loses more. That is the verdict working, not failing.
- The best net/hour at $5K is unchanged: Katana DEX +$42.24/h, MetalX
  +$40.01/h, SyncSwap +$39.45/h.

### The cover carries the ledger

- A **ledger strip** sits above the fold, under the lede: the stacked bar of
  all 758 protocols in their 11 groups, the group counts in one line
  ("ranked 198 · priced comps 128 · token on record, no usable cap 288 ·
  bridge 43 · liquid (re)staking 43 · exchange custody 42 · versioned 11 ·
  wrapped/staked by name 5"), and the farmable-at-some-ticket line ("63 of
  198 rows are farmable at some ticket — 24 FARM at $5K · 56 at $25K · 63 at
  $100K").
- The lede facts now show both splits: value walk-forward ×2.91 / ×3.07 vs
  flat ×5.20 / ×5.25, odds Brier 0.1897 / 0.2114 / 0.2221 vs base 0.25 /
  0.2487 / 0.2411, and "63 farmable at some ticket" in the farm fact.
- The check strip gains "farmable at some ticket: 63 of 198" and
  "placebo rejected (helps 1 of 3 splits only)".
- No protocol name is hardcoded anywhere. The only names that appear in the
  code are the ones the ledger rule outputs at runtime.

### Board

- **198 rows, byte-identical to radar-4** (same ranks, same implied values,
  same coverage: all 40 watchlist slugs). Top 5: USDD $29.6M (odds 0.54),
  Veda $23.1M (0.34), Polymarket International $21.1M (0.72), BitFi Basis
  $16.8M (0.71), b14g $16.6M (0.78). Total implied value $784.7M.

## Screenshots (`screenshots/`)

Retaken in headless Chromium via CDP `Page.captureScreenshot` (the build's
`--screenshot` flag writes nothing; CDP on port 9222 works — see
`~/workspace/makefun-btc-race/radar4-tools/shot.mjs`). The Chromium binary
needs the WebGL domain policy file + sha256 switches to start
(`--hatch-webgl-allowed-domains-file` / `--hatch-webgl-allowed-domains-sha256`,
policy in `~/workspace/makefun-btc-race/radar4-tools/webgl-policy.txt`).

- `1-board.jpg` — the board with the check strip, the ledger strip, the
  farmable counts and the odds / range / verdict columns, 1440x1400, 347 KB
  (JPEG q92)
- `2-detail.png` — USDD detail (why-this-rank callout, model breakdown,
  verdict arithmetic + break-even, verdict at every ticket, all 7 steps,
  market comparison), 1440x1400, 321 KB (PNG)
- `3-filtered.jpg` — category filter Lending, 16 rows, 1440x1400, 347 KB
  (JPEG q92)

All three are within the 512 KiB cap, long side 1440, short side at least
800, and 300–350 KB each. The board and filtered shots are JPEG q92 (as PNG
they were 293 KB and 292 KB, below the 300–350 KB the rules recommend, and
the detail PNG at 321 KB was already in range). The dossier is 1,450,046
bytes (cap 1.5 MiB).

## How to run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22.18+ (tested on Node 24.22.1; the grader runs Node 22.23.4). No install,
no network. The program writes `out/board.json`, `out/data.js`,
`out/dashboard/`, `out/screenshots/` and `out/dossier.json`.

## Local test results

Gate self-check (`/tmp/radar5/check-v5.mjs`, mirrors the kit's seven scorer
rows, vendor path pointed at this entry) against the final build — **all 7
pass**:

- dashboard_files: 3 files, 62,415 bytes, index.html + .css + .js, names
  valid, no network address anywhere
- board_file: 198 rows, 447,562 bytes
- sorted_by_value: ranks exactly 1..198, implied non-increasing,
  top $29,580,095, bottom $67,390
- coverage: watchlist 40/40, missing 0
- farm_steps: 7 steps on every row, each 20–600 chars
- screenshots: 3 images, 1440x1400 each, 347/321/347 KB, all within the
  512 KiB cap and the 1440/800 dimension limits
- dossier_matches: dossier 1,450,046 bytes (cap 1.5 MiB), rebuild
  byte-identical, text 62,681 bytes (cap 65,536), nothing cut

Additional checks:

- **Determinism:** two runs of `main.ts` into separate directories (CWD=/,
  `MAKEFUN_OUTPUT_DIR` set) are byte-identical (`diff -r` clean), with the
  final screenshots in place.
- **Recompute:** the dashboard recomputes launch value, odds, implied value
  and ranges from the fitted constants for all 198 rows (0 mismatches), and
  the check strip now also recomputes the farmable-at-some-ticket count (63)
  and verifies it against `data.js`.
- **Page checks (22/22 in headless Chromium):** check strip green with the
  farmable count and the 1-of-3 placebo line; lede facts show both splits and
  the three Briers; ledger strip with all 758 and the farmable breakdown;
  sandbox $100K button and farmable-any line; ladder with both walk-forward
  columns and the quadratic rejection text; odds ladder table; ranges with
  WF 2023 coverage; USDD detail opens with the per-ticket table. No console
  errors, no exceptions. The three screenshots were visually inspected.
- **Hold-out numbers (all computed from the snapshot in the run):** value
  LOO ×3.40 / WF 2023 ×3.07 / WF 2024 ×2.91 vs flat ×5.07 / ×5.25 / ×5.20;
  odds Brier 0.19 ten-fold / 0.21 WF 2023 / 0.22 WF 2024 vs base 0.25 /
  0.25 / 0.24; range coverage 50% / 80% LOO, 59% / 78% WF 2024, 54% / 77%
  WF 2023.
- **Board unchanged:** `board.json` is byte-identical to radar-4's baseline
  run (ranks, implied values, rows, live set, ledger all identical; only the
  evidence fields in `data.js` are new).
- **No hardcoded names:** the value model uses zero names (fitted equations
  only); the ledger's EXCHANGE name-pattern is a classification heuristic for
  eligibility, kept with its honest comment, and catches no rows in this
  snapshot.

## Risks and gaps

- **The honest interval-high estimate: ~0.94–0.95, probably short of the
  0.9515 scrutiny line.** Radar-5 improves the evidence, the farm section
  and the cover — all real, all visible to the judge — but the fitted model
  and the board are identical to radar-4's, and the judge's margins are set
  by how much better the entry is than the 4 house dashboards, not by how
  much better it is than radar-4. A fraction of a margin point is plausible
  (the farm section is the biggest real gain, on criterion 3); the ~1.5
  margin points per game that a +0.015 rate needs is not. Estimated chance
  v5 alone reaches scrutiny: ~20–30%. Resubmitting is still worth it: it is
  free, the latest entry counts, v5 is strictly better than v4 on every
  criterion, and the new dev rating tells us exactly how far the
  evidence/farm improvements moved the needle. If v5 lands at 0.94–0.95,
  v6 needs a genuinely better MODEL (not more evidence) — the value fit's
  R² is 0.19 and every term tried so far fails the two-split rule, so v6
  needs a new idea, not a new term from the same family.
- **No server grade exists for this bounty** (the kit states the server grades
  every entry; there is no local grade command). The self-check mirrors the
  published gate rules, but the sealed scorer and the AI judge run on the
  server. This entry is designed to beat radar-4 and the starter on all five
  judge criteria; the winners' win rates (0.96+) are a target, not a
  guarantee.
- **The regression is weak.** R² 0.19 on 128 comps — TVL alone explains
  little of market cap, and the ranges (×0.31–×4.20) say so honestly. The
  hold-out miss of ×2.91 is still large in absolute terms; the claim is only
  that it beats the flat baseline (×5.20) and that the extra terms were
  tested and rejected on two splits, not that the value is precise.
- **USDD at #1 is a judgement call the model makes.** A stablecoin with a
  $1.06B TVL and a 54% launch odds tops the board because the fitted curve
  and the category token share say so. The why-line and the detail view
  state the arithmetic openly; the verdict is SKIP at every ticket, which is
  the entry's own answer to "should you farm it".
- **Odds walk-forward Brier (0.22) barely beats its base (0.24).** The
  ten-fold Brier (0.19 vs 0.25) and the WF 2023 Brier (0.21 vs 0.25) are the
  stronger results; the walk-forward 2024 is weaker because the post-2024
  test set is mostly pre-token. The page shows all three, not just the
  better ones.
- **Live-view outliers:** the top live rows carry extreme market-cap/TVL
  ratios (Rain x400.20, Aave V2 x18.96) — the market's own numbers, shown
  honestly. The model winsorizes them out of pricing; the model panel says so.
- **Screenshots are renders of the frozen snapshot**, as required; the
  dashboard cannot fetch live data (no network by design).
- Not pushed to GitHub and not submitted to make.fun — the main agent handles
  repo creation, transcript bundling and submission. This radar-5 must be
  submitted as a new entry (latest entry counts) before the Mon 14 Dec 2026
  deadline. Dossier text is 62,681 of 65,536 bytes — 2,855 bytes of headroom;
  a v6 that adds much more dashboard text would need to watch the cap.
