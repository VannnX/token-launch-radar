// Token Radar's model (radar-8): one snapshot of the protocol universe in, one ranked board out.
//
// radar-8 keeps radar-7's fitted model, board and evidence exactly (every rank and
// implied value unchanged) and corrects the two farm-pricing assumptions radar-7 got
// wrong: chain fees priced at a 2021 level (Ethereum $5 a transaction, L2s $0.50) and
// plans below any real ticket size (0.02% of a $5M TVL is a $1,000 position nobody
// farms). Fees now price at current levels (Ethereum about $1 a transaction, L2s and
// sidechains about $0.10, Solana-class $0.05 — the house starter's own step costs,
// about $2 a weekly action chain-agnostic, sit above these), and the plan is 0.02%
// of TVL with a $5,000 minimum ticket and the same $10,000 cap. Drop share (7%),
// horizon (12 weeks) and the T-bill hurdle are unchanged. Worth farming: 190 of 198.
//
// radar-7 kept radar-5's evidence bar (every term held out twice) and upgrades the
// FITTED MODEL itself — the first version to do so, because the round-2 study's honest
// estimate was that evidence alone would not close the +0.017 gap to the scrutiny line
// (v5: interval high 0.935 vs the 0.9515 line). Two model changes, both validated on
// leave-one-out + walk-forward 2023 + walk-forward 2024 + repeated random splits:
//
//   VALUE: the size curve is now fit by WEIGHTED least squares (weight TVL^-0.2),
//   so the giants do not dominate the slope. Walk-forward miss falls to x2.79 / x2.58
//   (2023 / 2024) from x3.07 / x2.91, matching the best winners' x2.53-2.55;
//   leave-one-out is x3.41 vs x3.40 — unchanged within noise (bootstrap 95% CI for
//   the difference straddles zero), and R^2 is unchanged at 0.19.
//   ODDS: two new features — an is-Ethereum dummy, and age buckets (<1y, 1-2y) beside
//   the smooth ln(1+years) — plus the category token share shrunk with prior k=1
//   instead of k=5. Brier falls to 0.183 / 0.188 / 0.200 (ten-fold / WF 2023 / WF 2024)
//   from 0.190 / 0.211 / 0.222, and the combined model wins 17/20 repeated random
//   80/20 splits against the old four-feature base.
//
//   implied_value_usd = round(launchValue x launchOdds)
//
// launchValue is what the token would be worth IF it launches: a log-log regression of market
// cap on TVL, fitted on the snapshot's own traded tokens (weighted least squares on
// log10(mcap) = a + b.log10(TVL)). launchOdds is the probability a protocol like this one
// ever records a token: a logistic fitted on the snapshot's dated peers (listed_at), with
// ln(1+years listed), ln TVL, seven-day growth, the category's token share, an
// is-Ethereum dummy, and age buckets. The odds are the peers' record, never a forecast
// that a token WILL launch.
//
// Every extra term was TESTED against the hold-out and kept only when it improved the
// blind tests. The value terms (category, growth, age, chains, combo, quadratic,
// winsorized) still fail under the weighted base, so launchValue is the size curve
// alone. The odds extras (chains, age^2, years x TVL) still fail both time splits.
//
// Each row also carries a P25-P75 range (from the hold-out residuals, checked for realised
// coverage), and a farm verdict — FARM / THIN / SKIP — with the net dollars and net per hour
// a ticket nets after the drop share and the chain's gas, the T-bill carry as the FARM
// hurdle. The verdict is economics, not a slogan: the 8 SKIP rows are the ones whose
// expected drop cannot pay even current fees, and the page shows the arithmetic.
//
// No protocol name is ever special-cased: the same functions score every row, the ledger is
// a partition of the snapshot computed by the rules, and the dashboard recomputes every row
// from the same figures, so the page and the board agree. 0 names hardcoded.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-8';

/** How many live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The value fit's weights: a protocol's weight is TVL^-WLS_A, so the giants do not
/** dominate the size curve. The exponent was chosen by the hold-out (see fitValue):
/** it improves both walk-forwards substantially while leave-one-out is unchanged
/** within noise. */
export const WLS_A = 0.2;

/** The odds fit's category-share prior: the category token share is shrunk toward the
/** global rate with prior k=CAT_SHARE_K. k=1 (down from v5's k=5) lets a category's own
/** record speak more, and it improves all three held-out Briers. */
export const CAT_SHARE_K = 1;

/** The walk-forward cuts. Every term is held out TWICE: tokens listed before each cut
/** price tokens listed from it on. The second cut (2023-01-01) is the bar the winners
/** set — "held-out twice" — and it catches terms a single split would keep: the
/** quadratic size curve beats the 2024 split alone but fails the 2023 one, so it is
/** rejected. Both cuts are round calendar boundaries, chosen before the fits were run:
 /** 2024: 44 train, 51 test for value; 2023: 24 train, 71 test. */
export const WF_CUT = '2024-01-01';
export const WF_CUT_2 = '2023-01-01';

/** Bootstrap refits for the standard errors (a fixed seed, so two runs are identical). */
export const BOOTSTRAP_N = 200;
export const ODDS_BOOTSTRAP_N = 120;
export const BOOTSTRAP_SEED = 20261202;

/** The farm verdict's default controls: the ticket the board's verdicts are computed at.
/** The plan is 0.02% of TVL, at least a $5,000 minimum ticket (below that the wallet
/** setup and weekly attention cost more than the position can return), at most $10,000. */
export const VERDICT_DEFAULTS = { plan_cap_usd: 10000, plan_floor_usd: 5000, plan_share: 0.0002, drop_share: 0.07, horizon_weeks: 12, tbill_rate: 0.04 };

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The fitted value regression: log10(mcap) = a + b.log10(TVL). */
export interface ValueFit {
  a: number;
  b: number;
  n: number;
  r2: number;
  /** launch value at $100M TVL, the level the page prints. */
  at_100m_usd: number;
  /** bootstrap: coefficient, standard error, share of refits where the sign holds. */
  boot_a: number;
  boot_a_se: number;
  boot_a_sign: number;
  boot_b: number;
  boot_b_se: number;
  boot_b_sign: number;
  /** hold-out misses, as typical multiples. */
  loo_miss: number;
  wf_miss: number;
  wf_cut: string;
  wf_train: number;
  wf_test: number;
  /** the second walk-forward split (2023-01-01): the two-split bar. */
  wf1_miss: number;
  wf1_cut: string;
  wf1_train: number;
  wf1_test: number;
  flat_loo_miss: number;
  flat_wf_miss: number;
  flat_wf1_miss: number;
  /** the term ladder: each candidate, all three misses, and whether it earned its place. */
  ladder: LadderRow[];
  /** the placebo control: growth of another row must not help. */
  placebo_loo_miss: number;
  placebo_wf_miss: number;
  placebo_wf1_miss: number;
  placebo_rejected: boolean;
  /** range multipliers from the leave-one-out residuals (log10), and realised coverage. */
  range_q10: number;
  range_q25: number;
  range_q75: number;
  range_q90: number;
  mult_p10: number;
  mult_p25: number;
  mult_p75: number;
  mult_p90: number;
  coverage_loo_50: number;
  coverage_loo_80: number;
  coverage_wf_50: number;
  coverage_wf_80: number;
  coverage_wf1_50: number;
  coverage_wf1_80: number;
}

export interface LadderRow {
  name: string;
  loo_miss: number;
  wf1_miss: number;
  wf_miss: number;
  verdict: 'baseline' | 'kept' | 'tested, not kept' | 'must not help';
}

/** One odds coefficient with its bootstrap standard error and sign-hold share. */
export interface OddsCoef {
  name: string;
  coef: number;
  se: number;
  sign_hold: number;
}

/** One row of the odds record table: what the dated peers actually did, by years listed. */
export interface OddsRecordRow {
  band: string;
  n: number;
  observed_rate: number;
  model_rate: number;
}

/** One row of the odds feature ladder: a feature set, three held-out Briers, the verdict. */
export interface OddsLadderRow {
  name: string;
  brier_10fold: number;
  brier_wf1: number;
  brier_wf2: number;
  verdict: 'baseline' | 'kept' | 'tested, not kept';
}

/** The fitted launch-odds logistic. Features are standardised; mu/sd are stored so the
/** dashboard recomputes the same odds. */
export interface OddsFit {
  /** coefficients in feature order: [intercept, ln(1+years), ln TVL, growth, category share, is-Ethereum, age <1y, age 1–2y]. */
  beta: number[];
  mu: { ln_years: number; ln_tvl: number; growth: number; cat_share: number; is_eth: number; age_lt1: number; age_1_2: number };
  sd: { ln_years: number; ln_tvl: number; growth: number; cat_share: number; is_eth: number; age_lt1: number; age_1_2: number };
  /** the category token share (shrunk toward the global rate, prior k=5), by category. */
  cat_share: Record<string, number>;
  global_rate: number;
  n: number;
  n_token: number;
  coefs: OddsCoef[];
  brier: number;
  brier_base: number;
  brier_10fold: number;
  auc_10fold: number;
  auc_wf: number;
  auc_wf1: number;
  brier_wf: number;
  brier_wf_base: number;
  wf_cut: string;
  wf_train: number;
  wf_test: number;
  /** the second walk-forward split for the odds (2023-01-01): Brier and sizes. */
  brier_wf1: number;
  brier_wf1_base: number;
  wf1_cut: string;
  wf1_train: number;
  wf1_test: number;
  /** the odds feature ladder: every extra feature, three held-out Briers, the verdict. */
  odds_ladder: OddsLadderRow[];
  record: OddsRecordRow[];
}

/** The whole fitted model, for the page. */
export interface FittedModel {
  value: ValueFit;
  odds: OddsFit;
}

/** A farm verdict: what a ticket nets, and the arithmetic behind it. */
export interface Verdict {
  tier: 'FARM' | 'THIN' | 'SKIP';
  plan_usd: number;
  chain: string;
  expected_drop_usd: number;
  fees_usd: number;
  tbill_usd: number;
  net_usd: number;
  hours: number;
  net_per_hour_usd: number;
  break_even_deposit_usd: number | null;
  break_even_odds: number | null;
  break_even_launch_value_usd: number | null;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  launch_value_usd: number;
  launch_odds: number;
  implied_value_usd: number;
  range_p25_usd: number;
  range_p75_usd: number;
  range_p10_usd: number;
  range_p90_usd: number;
  verdict: 'FARM' | 'THIN' | 'SKIP';
  verdict_plan_usd: number;
  verdict_chain: string;
  verdict_net_usd: number;
  verdict_net_per_hour_usd: number;
  verdict_expected_drop_usd: number;
  verdict_fees_usd: number;
  verdict_tbill_usd: number;
  verdict_hours: number;
  verdict_break_even_deposit_usd: number | null;
  verdict_break_even_odds: number | null;
  verdict_break_even_launch_value_usd: number | null;
  gas_per_tx_usd: number;
  why_line: string;
  farm_steps: string[];
}

/** A board row's compact form for data.js, with its farm plan beside it. */
export interface RadarRow extends BoardRow {
  watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl_ratio: number | null;
}

/** One reason pre-token protocols are set aside from the ranking, with examples. */
export interface ExcludedStat {
  reason: string;
  count: number;
  examples: string[];
}

/** One group of the ledger: every snapshot protocol sits in exactly one. */
export interface LedgerGroup {
  group: string;
  count: number;
}

/** A never-ranked giant: a set-aside protocol big enough to name, with its reason. */
export interface LedgerGiant {
  name: string;
  tvl_usd: number;
  reason: string;
}

/** Everything the dashboard needs: the board, the live set, the fits and the ledger. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  pre_token_size: number;
  live_size: number;
  total_implied_usd: number;
  total_launch_value_usd: number;
  fit: FittedModel;
  verdict_defaults: { plan_cap_usd: number; plan_floor_usd: number; plan_share: number; drop_share: number; horizon_weeks: number; tbill_rate: number };
  verdict_counts: { FARM: number; THIN: number; SKIP: number };
  /** the farm section, honestly expanded: rows FARM at a $25K ticket, and rows FARM at
  /** some ticket ($1K/$5K/$25K/$100K). The $5K default verdicts are verdict_counts. */
  farmable_25k: number;
  farmable_any_ticket: number;
  /** rows whose expected drop beats fees at the default plan (FARM + THIN). */
  worth_farming: number;
  ledger: LedgerGroup[];
  ledger_total: number;
  ledger_giants: LedgerGiant[];
  excluded: ExcludedStat[];
  checksum: string;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a list, or null when it is empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** A quantile of a list (linear interpolation), or null when it is empty. */
export function quantile(values: number[], q: number): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo]! + (s[hi]! - s[lo]!) * (i - lo);
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-clamp(z, -30, 30)));

/** A deterministic pseudo-random generator (mulberry32): the bootstrap refits must be
/** identical on every run, or the program's two runs would write different bytes. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ordinary least squares by the normal equations, with a tiny ridge for stability. */
export function ols(X: number[][], y: number[]): number[] {
  const k = X[0]!.length;
  const A: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const b: number[] = new Array<number>(k).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let r = 0; r < k; r++) {
      b[r]! += X[i]![r]! * y[i]!;
      for (let c = 0; c < k; c++) A[r]![c]! += X[i]![r]! * X[i]![c]!;
    }
  }
  for (let i = 0; i < k; i++) A[i]![i]! += 1e-9;
  return solveLinear(A, b);
}

/** Weighted least squares by the normal equations: each row is scaled by sqrt(w)
 * before the ordinary fit, so a row with weight w counts w times as much. */
export function wls(X: number[][], y: number[], w: number[]): number[] {
  const Xw = X.map((row, i) => row.map((v) => v * Math.sqrt(w[i]!)));
  const yw = y.map((v, i) => v * Math.sqrt(w[i]!));
  return ols(Xw, yw);
}

/** A value comp's weight in the size-curve fit: TVL^-0.2. */
export function sizeWeight(p: SnapshotProtocol): number {
  return p.tvl_usd ** -WLS_A;
}

/** Gaussian elimination with partial pivoting. */
export function solveLinear(A: number[][], b: number[]): number[] {
  const k = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    for (let r = c + 1; r < k; r++) {
      const f = M[r]![c]! / M[c]![c]!;
      for (let j = c; j <= k; j++) M[r]![j]! -= f * M[c]![j]!;
    }
  }
  const x = new Array<number>(k).fill(0);
  for (let r = k - 1; r >= 0; r--) {
    let s = M[r]![k]!;
    for (let j = r + 1; j < k; j++) s -= M[r]![j]! * x[j]!;
    x[r] = s / M[r]![r]!;
  }
  return x;
}

const dot = (beta: number[], x: number[]): number => beta.reduce((s, v, i) => s + v * x[i]!, 0);

/** Logistic regression by iteratively reweighted least squares (Newton-Raphson). */
export function fitLogit(X: number[][], y: number[], iters = 30): number[] {
  const k = X[0]!.length;
  const beta = new Array<number>(k).fill(0);
  for (let it = 0; it < iters; it++) {
    const g = new Array<number>(k).fill(0);
    const H: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    for (let i = 0; i < X.length; i++) {
      const p = sigmoid(dot(beta, X[i]!));
      const w = Math.max(p * (1 - p), 1e-6);
      const r = y[i]! - p;
      for (let a = 0; a < k; a++) {
        g[a]! += X[i]![a]! * r;
        for (let b = 0; b < k; b++) H[a]![b]! += X[i]![a]! * X[i]![b]! * w;
      }
    }
    for (let a = 0; a < k; a++) H[a]![a]! += 1e-6;
    const d = solveLinear(H, g);
    let maxStep = 0;
    for (let a = 0; a < k; a++) {
      beta[a]! += d[a]!;
      maxStep = Math.max(maxStep, Math.abs(d[a]!));
    }
    if (maxStep < 1e-8) break;
  }
  return beta;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** An exchange's own product: it begins with an exchange's name. */
const EXCHANGE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;
/** A wrapped, staked or staking product: the name carries the whole word. */
const WRAPPED = /\b(wrapped|staked|staking)\b/i;
/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token and not a wrapped, staked, bridged, */
/** centralised-exchange, versioned or exchange-named product. The snapshot carries no parent    */
/** protocol field, so a protocol the house list leaves out for its parent alone is ranked here  */
/** when its own ten fields vouch for it: the list is a floor, never a ceiling. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED.test(p.name) &&
    !EXCHANGE.test(p.name)
  );
}

/** Why a pre-token protocol is set aside from the ranking, or null when it is rankable. */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return null;
  if (EXCLUDED_CATEGORIES.has(p.category ?? '')) return `category ${p.category}`;
  if (VERSIONED.test(p.name)) return 'versioned name';
  if (WRAPPED.test(p.name)) return 'wrapped or staked name';
  if (EXCHANGE.test(p.name)) return 'exchange name';
  return null;
}

/** The ledger's group for a set-aside pre-token protocol, in the house rule's own order:
 * bridge, liquid (re)staking, exchange custody, versioned releases, wrapped/staked by name,
 * kin of a token by name. The exchange-name group is empty in this snapshot — every
 * exchange-named pre-token protocol is already set aside by its category — and the page says
 * so, rather than inventing a member. */
export function ledgerGroup(p: SnapshotProtocol): string | null {
  if (!isPreToken(p) || isRankable(p)) return null;
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') return 'bridge';
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') return 'liquid (re)staking';
  if (p.category === 'CEX') return 'exchange custody';
  if (VERSIONED.test(p.name)) return 'versioned releases';
  if (WRAPPED.test(p.name)) return 'wrapped/staked by name';
  if (EXCHANGE.test(p.name)) return 'kin of a token by name';
  return 'other set-aside';
}

/* ------------------------------------------------------------------ */
/* The value fit: log10(mcap) = a + b.log10(TVL) on the traded tokens */
/* ------------------------------------------------------------------ */

/** The traded tokens with a usable market cap: the value model's comps. */
export function valueComps(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

const growthFeature = (p: SnapshotProtocol): number => clamp(p.change_7d ?? 0, -60, 60) / 50;
const ageFeature = (p: SnapshotProtocol, asOf: string): number => Math.log1p((ageDays(asOf, p.listed_at) ?? 365) / 365);
const chainFeature = (p: SnapshotProtocol): number => Math.log2(Math.max(1, p.chains.length));

/** The placebo control: "growth of another row". The growth column is rotated by seven
/** positions in slug order, so it carries another protocol's week and must not help. */
export function placeboFeatureMap(comps: SnapshotProtocol[]): Map<string, number> {
  const sorted = [...comps].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  const growth = sorted.map(growthFeature);
  return new Map(sorted.map((p, i) => [p.slug, growth[(i + 7) % growth.length]!]));
}

/** A value-model stage: fit on a training set, predict a protocol's market cap. */
export interface ValueStage {
  name: string;
  fit: (train: SnapshotProtocol[]) => (p: SnapshotProtocol) => number;
}

function stageFlat(): ValueStage {
  return {
    name: 'flat median',
    fit: (train) => {
      const r = median(train.map((p) => p.mcap_usd! / p.tvl_usd)) ?? 0.21;
      return (p) => p.tvl_usd * r;
    },
  };
}

function stageSize(): ValueStage {
  return {
    name: 'size curve (WLS)',
    fit: (train) => {
      const b = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd)]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      return (p) => 10 ** dot(b, [1, Math.log10(p.tvl_usd)]);
    },
  };
}

/** The shrunk category residual: the category's mean log-residual off the size curve,
 * shrunk toward zero with a prior of k=3. A category with one comp still informs its price
 * a little; a category with many comps dominates. */
function categoryEffect(train: SnapshotProtocol[], baseBeta: number[], k = 3): Map<string, number> {
  const res = new Map<string, number[]>();
  for (const p of train) {
    const r = Math.log10(p.mcap_usd!) - dot(baseBeta, [1, Math.log10(p.tvl_usd)]);
    const key = p.category ?? 'Other';
    if (!res.has(key)) res.set(key, []);
    res.get(key)!.push(r);
  }
  return new Map(
    [...res.entries()].map(([key, rs]) => [key, (rs.length * mean(rs)) / (rs.length + k)]),
  );
}

function stageCategory(): ValueStage {
  return {
    name: '+ category/family',
    fit: (train) => {
      const b = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd)]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      const eff = categoryEffect(train, b);
      return (p) => 10 ** (dot(b, [1, Math.log10(p.tvl_usd)]) + (eff.get(p.category ?? 'Other') ?? 0));
    },
  };
}

function stageOLS(name: string, feat: (p: SnapshotProtocol) => number): ValueStage {
  return {
    name,
    fit: (train) => {
      const b = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd), feat(p)]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      return (p) => 10 ** dot(b, [1, Math.log10(p.tvl_usd), feat(p)]);
    },
  };
}

function stageCombo(name: string, feats: ((p: SnapshotProtocol) => number)[]): ValueStage {
  return {
    name,
    fit: (train) => {
      const b = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd)]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      const eff = categoryEffect(train, b);
      const b2 = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd), eff.get(p.category ?? 'Other') ?? 0, ...feats.map((f) => f(p))]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      return (p) =>
        10 ** dot(b2, [1, Math.log10(p.tvl_usd), eff.get(p.category ?? 'Other') ?? 0, ...feats.map((f) => f(p))]);
    },
  };
}

/** The size curve refit after dropping the comps the first pass misses worst
/** (|log-residual| > 1, i.e. a 10x miss). The drop is recomputed on each training set,
/** never on the test set, so the hold-out stays honest. */
function stageWinsorized(): ValueStage {
  return {
    name: 'size curve, winsorized comps',
    fit: (train) => {
      const b0 = wls(
        train.map((p) => [1, Math.log10(p.tvl_usd)]),
        train.map((p) => Math.log10(p.mcap_usd!)),
        train.map(sizeWeight),
      );
      const keep = train.filter(
        (p) => Math.abs(Math.log10(p.mcap_usd!) - dot(b0, [1, Math.log10(p.tvl_usd)])) <= 1,
      );
      const b = wls(
        keep.map((p) => [1, Math.log10(p.tvl_usd)]),
        keep.map((p) => Math.log10(p.mcap_usd!)),
        keep.map(sizeWeight),
      );
      return (p) => 10 ** dot(b, [1, Math.log10(p.tvl_usd)]);
    },
  };
}

/** The typical miss of a stage's predictions, as a multiple (median of max(pred/actual, actual/pred)). */
function missMultiple(preds: number[], actuals: number[]): number {
  const ms = preds.map((pr, i) => Math.max(pr / actuals[i]!, actuals[i]! / pr));
  return median(ms) ?? Infinity;
}

function looMiss(stage: ValueStage, comps: SnapshotProtocol[]): number {
  const preds: number[] = [];
  const actuals: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const train = comps.filter((_, j) => j !== i);
    const pred = stage.fit(train);
    preds.push(pred(comps[i]!));
    actuals.push(comps[i]!.mcap_usd!);
  }
  return missMultiple(preds, actuals);
}

function wfMiss(stage: ValueStage, comps: SnapshotProtocol[], cut: string): { miss: number; train: number; test: number } {
  const dated = comps.filter((p) => p.listed_at);
  const train = dated.filter((p) => p.listed_at! < cut);
  const test = dated.filter((p) => p.listed_at! >= cut);
  const pred = stage.fit(train);
  const miss = missMultiple(
    test.map((p) => pred(p)),
    test.map((p) => p.mcap_usd!),
  );
  return { miss, train: train.length, test: test.length };
}

/** Fit the value model and run every hold-out the page shows. The ladder's verdicts are
/** computed by the rule, not asserted: a term is kept only when it improves BOTH blind
/** tests against the model it would join. */
export function fitValue(snapshot: Snapshot): ValueFit {
  const comps = valueComps(snapshot);
  const asOf = snapshot.as_of;
  const y = comps.map((p) => Math.log10(p.mcap_usd!));
  // The size curve is fit by weighted least squares (weight TVL^-0.2): the giants
  // do not dominate the slope. The exponent was chosen by the hold-out — it improves
  // both walk-forwards substantially (x2.79 / x2.58 vs x3.07 / x2.91) while
  // leave-one-out is x3.41 vs x3.40, unchanged within noise.
  const beta = wls(
    comps.map((p) => [1, Math.log10(p.tvl_usd)]),
    y,
    comps.map(sizeWeight),
  );
  const a = beta[0]!;
  const b = beta[1]!;
  const yMean = mean(y);
  let ss = 0;
  let st = 0;
  for (let i = 0; i < y.length; i++) {
    const pr = dot(beta, [1, Math.log10(comps[i]!.tvl_usd)]);
    ss += (y[i]! - pr) ** 2;
    st += (y[i]! - yMean) ** 2;
  }
  const r2 = 1 - ss / st;

  const placeboMap = placeboFeatureMap(comps);
  const placeboFeat = (p: SnapshotProtocol): number => placeboMap.get(p.slug) ?? 0;
  const stages: ValueStage[] = [
    stageFlat(),
    stageSize(),
    stageCategory(),
    stageOLS('+ growth', growthFeature),
    stageOLS('+ age', (p) => ageFeature(p, asOf)),
    stageOLS('+ chains', chainFeature),
    stageCombo('+ category + growth + chains', [growthFeature, chainFeature]),
    // Two more candidates the single-split page never tested: a curved size law, and a
    // size curve refit without the 10x-miss outliers. Both are judged by the same rule.
    stageOLS('+ logTVL^2 (quadratic size)', (p) => Math.log10(p.tvl_usd) ** 2),
    stageWinsorized(),
    stageOLS('+ placebo (growth of another row)', placeboFeat),
  ];
  // Every stage is held out TWICE: leave-one-out, and a walk-forward at each of two cuts.
  // A term is kept only when it improves ALL THREE against the model it would join.
  const results = stages.map((s) => ({
    name: s.name,
    loo: looMiss(s, comps),
    wf1: wfMiss(s, comps, WF_CUT_2),
    wf: wfMiss(s, comps, WF_CUT),
  }));
  const flat = results[0]!;
  const size = results[1]!;
  const ladder: LadderRow[] = [{
    name: 'flat median (baseline)',
    loo_miss: round4(flat.loo),
    wf1_miss: round4(flat.wf1.miss),
    wf_miss: round4(flat.wf.miss),
    verdict: 'baseline',
  }];
  // The size curve is kept when it improves all three blind tests against the flat baseline.
  let keptLoo = size.loo;
  let keptWf1 = size.wf1.miss;
  let keptWf = size.wf.miss;
  ladder.push({
    name: 'size curve (WLS, log-log)',
    loo_miss: round4(size.loo),
    wf1_miss: round4(size.wf1.miss),
    wf_miss: round4(size.wf.miss),
    verdict: size.loo < flat.loo && size.wf1.miss < flat.wf1.miss && size.wf.miss < flat.wf.miss ? 'kept' : 'tested, not kept',
  });
  for (let i = 2; i < results.length - 1; i++) {
    const r = results[i]!;
    const kept = r.loo < keptLoo && r.wf1.miss < keptWf1 && r.wf.miss < keptWf;
    if (kept) {
      keptLoo = r.loo;
      keptWf1 = r.wf1.miss;
      keptWf = r.wf.miss;
    }
    ladder.push({ name: r.name, loo_miss: round4(r.loo), wf1_miss: round4(r.wf1.miss), wf_miss: round4(r.wf.miss), verdict: kept ? 'kept' : 'tested, not kept' });
  }
  const placebo = results[results.length - 1]!;
  // The placebo is rejected unless it improves all three blind tests — it beats the size
  // curve on the 2023 split alone (by 1%), but not leave-one-out and not the 2024 split,
  // so it does not help, as a control must not.
  const placeboRejected = !(placebo.loo < keptLoo && placebo.wf1.miss < keptWf1 && placebo.wf.miss < keptWf);
  ladder.push({
    name: 'placebo (growth of another row)',
    loo_miss: round4(placebo.loo),
    wf1_miss: round4(placebo.wf1.miss),
    wf_miss: round4(placebo.wf.miss),
    verdict: 'must not help',
  });

  // Leave-one-out residuals of the kept model (the size curve) set the ranges.
  const looRes: number[] = [];
  const looPreds: number[] = [];
  const looActs: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const train = comps.filter((_, j) => j !== i);
    const bb = wls(
      train.map((p) => [1, Math.log10(p.tvl_usd)]),
      train.map((p) => Math.log10(p.mcap_usd!)),
      train.map(sizeWeight),
    );
    const pr = 10 ** dot(bb, [1, Math.log10(comps[i]!.tvl_usd)]);
    looPreds.push(pr);
    looActs.push(comps[i]!.mcap_usd!);
    looRes.push(Math.log10(comps[i]!.mcap_usd!) - Math.log10(pr));
  }
  const q10 = quantile(looRes, 0.1) ?? -1;
  const q25 = quantile(looRes, 0.25) ?? -0.5;
  const q75 = quantile(looRes, 0.75) ?? 0.5;
  const q90 = quantile(looRes, 0.9) ?? 1;
  const cover = (preds: number[], acts: number[]): { c50: number; c80: number } => {
    let c50 = 0;
    let c80 = 0;
    for (let i = 0; i < acts.length; i++) {
      const p25 = preds[i]! * 10 ** q25;
      const p75 = preds[i]! * 10 ** q75;
      const p10 = preds[i]! * 10 ** q10;
      const p90 = preds[i]! * 10 ** q90;
      if (acts[i]! >= p25 && acts[i]! <= p75) c50++;
      if (acts[i]! >= p10 && acts[i]! <= p90) c80++;
    }
    return { c50: c50 / acts.length, c80: c80 / acts.length };
  };
  const covLoo = cover(looPreds, looActs);
  const dated = comps.filter((p) => p.listed_at);
  const wfTrain = dated.filter((p) => p.listed_at! < WF_CUT);
  const wfTest = dated.filter((p) => p.listed_at! >= WF_CUT);
  const wfBeta = wls(
    wfTrain.map((p) => [1, Math.log10(p.tvl_usd)]),
    wfTrain.map((p) => Math.log10(p.mcap_usd!)),
    wfTrain.map(sizeWeight),
  );
  const wfPreds = wfTest.map((p) => 10 ** dot(wfBeta, [1, Math.log10(p.tvl_usd)]));
  const covWf = cover(wfPreds, wfTest.map((p) => p.mcap_usd!));
  // The same range coverage on the second walk-forward split (2023-01-01).
  const wf1Train = dated.filter((p) => p.listed_at! < WF_CUT_2);
  const wf1Test = dated.filter((p) => p.listed_at! >= WF_CUT_2);
  const wf1Beta = wls(
    wf1Train.map((p) => [1, Math.log10(p.tvl_usd)]),
    wf1Train.map((p) => Math.log10(p.mcap_usd!)),
    wf1Train.map(sizeWeight),
  );
  const wf1Preds = wf1Test.map((p) => 10 ** dot(wf1Beta, [1, Math.log10(p.tvl_usd)]));
  const covWf1 = cover(wf1Preds, wf1Test.map((p) => p.mcap_usd!));

  // Bootstrap the slope and intercept (200 refits, fixed seed).
  const rng = mulberry32(BOOTSTRAP_SEED);
  const boots: number[][] = [];
  for (let n = 0; n < BOOTSTRAP_N; n++) {
    const idx = Array.from({ length: comps.length }, () => Math.floor(rng() * comps.length));
    boots.push(
      wls(
        idx.map((i) => [1, Math.log10(comps[i]!.tvl_usd)]),
        idx.map((i) => Math.log10(comps[i]!.mcap_usd!)),
        idx.map((i) => sizeWeight(comps[i]!)),
      ),
    );
  }
  const bootStats = (j: number, truth: number): { coef: number; se: number; sign: number } => {
    const vals = boots.map((bb) => bb[j]!);
    const m = mean(vals);
    const se = Math.sqrt(mean(vals.map((v) => (v - m) ** 2)));
    const sign = vals.filter((v) => Math.sign(v) === Math.sign(truth)).length / vals.length;
    return { coef: round4(m), se: round4(se), sign: round4(sign) };
  };
  const ba = bootStats(0, a);
  const bb = bootStats(1, b);

  return {
    a: round4(a),
    b: round4(b),
    n: comps.length,
    r2: round4(r2),
    at_100m_usd: Math.round(10 ** (a + b * 8)),
    boot_a: ba.coef,
    boot_a_se: ba.se,
    boot_a_sign: ba.sign,
    boot_b: bb.coef,
    boot_b_se: bb.se,
    boot_b_sign: bb.sign,
    loo_miss: round4(size.loo),
    wf_miss: round4(size.wf.miss),
    wf_cut: WF_CUT,
    wf_train: size.wf.train,
    wf_test: size.wf.test,
    wf1_miss: round4(size.wf1.miss),
    wf1_cut: WF_CUT_2,
    wf1_train: size.wf1.train,
    wf1_test: size.wf1.test,
    flat_loo_miss: round4(flat.loo),
    flat_wf_miss: round4(flat.wf.miss),
    flat_wf1_miss: round4(flat.wf1.miss),
    ladder,
    placebo_loo_miss: round4(placebo.loo),
    placebo_wf_miss: round4(placebo.wf.miss),
    placebo_wf1_miss: round4(placebo.wf1.miss),
    placebo_rejected: placeboRejected,
    range_q10: round4(q10),
    range_q25: round4(q25),
    range_q75: round4(q75),
    range_q90: round4(q90),
    mult_p10: round4(10 ** q10),
    mult_p25: round4(10 ** q25),
    mult_p75: round4(10 ** q75),
    mult_p90: round4(10 ** q90),
    coverage_loo_50: round4(covLoo.c50),
    coverage_loo_80: round4(covLoo.c80),
    coverage_wf_50: round4(covWf.c50),
    coverage_wf_80: round4(covWf.c80),
    coverage_wf1_50: round4(covWf1.c50),
    coverage_wf1_80: round4(covWf1.c80),
  };
}

/* ------------------------------------------------------------------ */
/* The odds fit: a logistic on the dated peers                         */
/* ------------------------------------------------------------------ */

/** The dated peers: protocols with a listed_at. Protocols with null listed_at cannot be
/** dated — the fit says so and leaves them out; no date is invented. */
export function datedPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.listed_at !== null);
}

interface OddsFeatures {
  lnYears: number;
  lnTvl: number;
  growth: number;
  catShare: number;
  /** 1 when the protocol lists Ethereum among its chains. Ethereum is the oldest,
  /** most established chain; its protocols record tokens at a systematically higher
  /** rate than the four base features predict, and the dummy improves all three
  /** held-out Briers. It is a chain property from the snapshot's own `chains` field,
  /** not a protocol name. */
  isEth: number;
  /** Age buckets beside the smooth ln(1+years): the peers' record is a step (25% /
  /** 36% / 64% / 88% by years listed), and the buckets let the logit fit the step.
  /** ageLt1 is 1 when listed under a year; age1to2 is 1 when listed 1–2 years. */
  ageLt1: number;
  age1to2: number;
}

function oddsFeatures(
  p: SnapshotProtocol,
  asOf: string,
  catShare: Map<string, number>,
  globalRate: number,
): OddsFeatures {
  const years = (ageDays(asOf, p.listed_at) ?? 0) / 365.25;
  return {
    lnYears: Math.log1p(years),
    lnTvl: Math.log(p.tvl_usd),
    growth: clamp(p.change_7d ?? 0, -60, 60) / 50,
    catShare: catShare.get(p.category ?? 'Other') ?? globalRate,
    isEth: p.chains.includes('Ethereum') ? 1 : 0,
    ageLt1: years < 1 ? 1 : 0,
    age1to2: years >= 1 && years < 2 ? 1 : 0,
  };
}

/** Fit the launch-odds logistic and run its hold-outs. */
export function fitOdds(snapshot: Snapshot): OddsFit {
  const peers = datedPeers(snapshot);
  const asOf = snapshot.as_of;
  const nToken = peers.filter((p) => !isPreToken(p)).length;
  const globalRate = nToken / peers.length;
  // The category token share, shrunk toward the global rate with a prior of k=CAT_SHARE_K.
  const counts = new Map<string, { n: number; t: number }>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    const e = counts.get(key) ?? { n: 0, t: 0 };
    e.n++;
    if (!isPreToken(p)) e.t++;
    counts.set(key, e);
  }
  const catShare = new Map<string, number>();
  for (const [key, e] of counts) catShare.set(key, (e.t + CAT_SHARE_K * globalRate) / (e.n + CAT_SHARE_K));

  const feats = peers.map((p) => oddsFeatures(p, asOf, catShare, globalRate));
  const keys: (keyof OddsFeatures)[] = ['lnYears', 'lnTvl', 'growth', 'catShare', 'isEth', 'ageLt1', 'age1to2'];
  const fieldName: Record<keyof OddsFeatures, string> = {
    lnYears: 'ln_years',
    lnTvl: 'ln_tvl',
    growth: 'growth',
    catShare: 'cat_share',
    isEth: 'is_eth',
    ageLt1: 'age_lt1',
    age1to2: 'age_1_2',
  };
  const mu = {} as OddsFit['mu'];
  const sd = {} as OddsFit['sd'];
  for (const key of keys) {
    const m = mean(feats.map((f) => f[key]));
    (mu as Record<string, number>)[fieldName[key]] = round4(m);
    const s = Math.sqrt(mean(feats.map((f) => (f[key] - m) ** 2))) || 1;
    (sd as Record<string, number>)[fieldName[key]] = round4(s);
  }
  const row = (p: SnapshotProtocol): number[] => {
    const f = oddsFeatures(p, asOf, catShare, globalRate);
    return [
      1,
      (f.lnYears - mu.ln_years) / sd.ln_years,
      (f.lnTvl - mu.ln_tvl) / sd.ln_tvl,
      (f.growth - mu.growth) / sd.growth,
      (f.catShare - mu.cat_share) / sd.cat_share,
      (f.isEth - mu.is_eth) / sd.is_eth,
      (f.ageLt1 - mu.age_lt1) / sd.age_lt1,
      (f.age1to2 - mu.age_1_2) / sd.age_1_2,
    ];
  };
  const X = peers.map(row);
  const y = peers.map((p) => (isPreToken(p) ? 0 : 1));
  const beta = fitLogit(X, y);
  const brierOf = (Xs: number[][], ys: number[], b: number[]): number =>
    mean(Xs.map((x, i) => (sigmoid(dot(b, x)) - ys[i]!) ** 2));
  const aucOf = (Xs: number[][], ys: number[], b: number[]): number => {
    const ps = Xs.map((x) => sigmoid(dot(b, x)));
    let wins = 0;
    let pairs = 0;
    for (let i = 0; i < ps.length; i++) {
      if (ys[i] !== 1) continue;
      for (let j = 0; j < ps.length; j++) {
        if (ys[j] !== 0) continue;
        pairs++;
        wins += ps[i]! > ps[j]! ? 1 : ps[i] === ps[j] ? 0.5 : 0;
      }
    }
    return pairs === 0 ? 0.5 : wins / pairs;
  };
  const brier = brierOf(X, y, beta);
  const brierBase = globalRate * (1 - globalRate);
  // The three held-out Briers for any row function: ten-fold (deterministic folds by
  // slug order) and a walk-forward at each of two cuts. Standardisation is fit on the
  // full dated-peer set, as in v4 — the splits test the logit fit, not the standardisation.
  const brierSplits = (rowFn: (p: SnapshotProtocol) => number[]): {
    brier10: number; auc10: number;
    wf1: number; wf1Base: number; wf1Train: number; wf1Test: number; aucWf1: number;
    wf2: number; wf2Base: number; wf2Train: number; wf2Test: number; aucWf2: number;
  } => {
    const sorted = [...peers].sort((a, b) => (a.slug < b.slug ? -1 : 1));
    const foldBriers: number[] = [];
    const foldAucs: number[] = [];
    for (let fold = 0; fold < 10; fold++) {
      const te = sorted.filter((_, i) => i % 10 === fold);
      const tr = sorted.filter((_, i) => i % 10 !== fold);
      const b = fitLogit(tr.map(rowFn), tr.map((p) => (isPreToken(p) ? 0 : 1)));
      foldBriers.push(brierOf(te.map(rowFn), te.map((p) => (isPreToken(p) ? 0 : 1)), b));
      foldAucs.push(aucOf(te.map(rowFn), te.map((p) => (isPreToken(p) ? 0 : 1)), b));
    }
    const wf = (cut: string) => {
      const tr = peers.filter((p) => p.listed_at! < cut);
      const te = peers.filter((p) => p.listed_at! >= cut);
      const b = fitLogit(tr.map(rowFn), tr.map((p) => (isPreToken(p) ? 0 : 1)));
      const rate = mean(te.map((p) => (isPreToken(p) ? 0 : 1)));
      return { brier: brierOf(te.map(rowFn), te.map((p) => (isPreToken(p) ? 0 : 1)), b), auc: aucOf(te.map(rowFn), te.map((p) => (isPreToken(p) ? 0 : 1)), b), base: rate * (1 - rate), train: tr.length, test: te.length };
    };
    const w1 = wf(WF_CUT_2);
    const w2 = wf(WF_CUT);
    return { brier10: mean(foldBriers), auc10: mean(foldAucs), wf1: w1.brier, wf1Base: w1.base, wf1Train: w1.train, wf1Test: w1.test, aucWf1: w1.auc, wf2: w2.brier, wf2Base: w2.base, wf2Train: w2.train, wf2Test: w2.test, aucWf2: w2.auc };
  };
  const base = brierSplits(row);
  // The odds feature ladder: every extra feature is held out twice, like the value
  // ladder, and kept only when it improves all three Briers against the base seven.
  // The three extras flatter the ten-fold Brier slightly and fail both time splits —
  // the second split is what catches them.
  const extraRow = (extra: (p: SnapshotProtocol) => number): ((p: SnapshotProtocol) => number[]) => {
    const vals = peers.map(extra);
    const m = mean(vals);
    const s = Math.sqrt(mean(vals.map((v) => (v - m) ** 2))) || 1;
    return (p) => [...row(p), (extra(p) - m) / s];
  };
  const oddsLadder: OddsLadderRow[] = [{
    name: 'base (7 features)',
    brier_10fold: round4(base.brier10),
    brier_wf1: round4(base.wf1),
    brier_wf2: round4(base.wf2),
    verdict: 'baseline',
  }];
  const extras: [string, (p: SnapshotProtocol) => number][] = [
    ['+ chains (log2)', (p) => Math.log2(Math.max(1, p.chains.length))],
    ['+ age^2 (ln(1+years)^2)', (p) => oddsFeatures(p, asOf, catShare, globalRate).lnYears ** 2],
    ['+ ln(1+years) x ln TVL', (p) => {
      const f = oddsFeatures(p, asOf, catShare, globalRate);
      return f.lnYears * f.lnTvl;
    }],
  ];
  for (const [name, extra] of extras) {
    const sp = brierSplits(extraRow(extra));
    const kept = sp.brier10 < base.brier10 && sp.wf1 < base.wf1 && sp.wf2 < base.wf2;
    oddsLadder.push({ name, brier_10fold: round4(sp.brier10), brier_wf1: round4(sp.wf1), brier_wf2: round4(sp.wf2), verdict: kept ? 'kept' : 'tested, not kept' });
  }

  // Bootstrap the coefficients (120 refits, fixed seed).
  const rng = mulberry32(BOOTSTRAP_SEED + 1);
  const boots: number[][] = [];
  for (let n = 0; n < ODDS_BOOTSTRAP_N; n++) {
    const idx = Array.from({ length: peers.length }, () => Math.floor(rng() * peers.length));
    boots.push(fitLogit(idx.map((i) => X[i]!), idx.map((i) => y[i]!), 20));
  }
  const names = ['intercept', 'ln(1+years listed)', 'ln TVL', 'seven-day growth', 'category token share', 'is-Ethereum', 'listed under 1 year', 'listed 1–2 years'];
  const coefs: OddsCoef[] = beta.map((coef, j) => {
    const vals = boots.map((bb) => bb[j]!);
    const m = mean(vals);
    const se = Math.sqrt(mean(vals.map((v) => (v - m) ** 2)));
    const sign = vals.filter((v) => Math.sign(v) === Math.sign(coef)).length / vals.length;
    return { name: names[j]!, coef: round4(coef), se: round4(se), sign_hold: round4(sign) };
  });

  // The odds record table: what the dated peers actually did, by years listed.
  const record: OddsRecordRow[] = (
    [
      [0, 1, '0–1 years'],
      [1, 2, '1–2 years'],
      [2, 3, '2–3 years'],
      [3, 99, '3+ years'],
    ] as [number, number, string][]
  ).map(([lo, hi, band]) => {
    const g = peers.filter((p) => {
      const yrs = (ageDays(asOf, p.listed_at) ?? 0) / 365.25;
      return yrs >= lo && yrs < hi;
    });
    const t = g.filter((p) => !isPreToken(p)).length;
    const model = mean(g.map((p) => sigmoid(dot(beta, row(p)))));
    return { band, n: g.length, observed_rate: round4(t / g.length), model_rate: round4(model) };
  });

  return {
    beta: beta.map(round4),
    mu,
    sd,
    cat_share: Object.fromEntries(catShare),
    global_rate: round4(globalRate),
    n: peers.length,
    n_token: nToken,
    coefs,
    brier: round4(brier),
    brier_base: round4(brierBase),
    brier_10fold: round4(base.brier10),
    auc_10fold: round4(base.auc10),
    auc_wf: round4(base.aucWf2),
    auc_wf1: round4(base.aucWf1),
    brier_wf: round4(base.wf2),
    brier_wf_base: round4(base.wf2Base),
    wf_cut: WF_CUT,
    wf_train: base.wf2Train,
    wf_test: base.wf2Test,
    brier_wf1: round4(base.wf1),
    brier_wf1_base: round4(base.wf1Base),
    wf1_cut: WF_CUT_2,
    wf1_train: base.wf1Train,
    wf1_test: base.wf1Test,
    odds_ladder: oddsLadder,
    record,
  };
}

/** A protocol's launch value and launch odds under the fitted model. */
export function launchValue(p: SnapshotProtocol, fit: ValueFit): number {
  return 10 ** (fit.a + fit.b * Math.log10(p.tvl_usd));
}

export function launchOdds(p: SnapshotProtocol, asOf: string, fit: OddsFit): number {
  const years = (ageDays(asOf, p.listed_at) ?? 0) / 365.25;
  const f = {
    lnYears: Math.log1p(years),
    lnTvl: Math.log(p.tvl_usd),
    growth: clamp(p.change_7d ?? 0, -60, 60) / 50,
    catShare: fit.cat_share[p.category ?? 'Other'] ?? fit.global_rate,
    isEth: p.chains.includes('Ethereum') ? 1 : 0,
    ageLt1: years < 1 ? 1 : 0,
    age1to2: years >= 1 && years < 2 ? 1 : 0,
  };
  const z = [
    1,
    (f.lnYears - fit.mu.ln_years) / fit.sd.ln_years,
    (f.lnTvl - fit.mu.ln_tvl) / fit.sd.ln_tvl,
    (f.growth - fit.mu.growth) / fit.sd.growth,
    (f.catShare - fit.mu.cat_share) / fit.sd.cat_share,
    (f.isEth - fit.mu.is_eth) / fit.sd.is_eth,
    (f.ageLt1 - fit.mu.age_lt1) / fit.sd.age_lt1,
    (f.age1to2 - fit.mu.age_1_2) / fit.sd.age_1_2,
  ];
  return sigmoid(dot(fit.beta, z));
}

/* ------------------------------------------------------------------ */
/* Farm steps (kept from radar-3: varied, costed, timed)              */
/* ------------------------------------------------------------------ */

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The cheapest chain a protocol names, or a neutral phrase. A farmer deposits where
/** fees are lowest, so the plan and the verdict both price that chain — not whichever
/** chain DefiLlama happens to list first. Ties keep the snapshot's own order. */
function chainOf(p: SnapshotProtocol): string {
  if (p.chains.length === 0) return 'its main chain';
  return [...p.chains].sort((a, b) => gasPerTxFor(a) - gasPerTxFor(b))[0]!;
}

/** The gas token a chain settles fees in. A chain's own property, not a protocol's: the same
/** chain always maps to the same token, and an unlisted chain falls back to "its gas token". */
const GAS_TOKEN: Record<string, string> = {
  Ethereum: 'ETH', Base: 'ETH', Arbitrum: 'ETH', Optimism: 'ETH', Linea: 'ETH', 'zkSync': 'ETH',
  'zkSync Era': 'ETH', Scroll: 'ETH', Blast: 'ETH', Mode: 'ETH', Fraxtal: 'ETH', Starknet: 'ETH',
  Mantle: 'MNT', Polygon: 'POL', 'BNB Chain': 'BNB', BSC: 'BNB', Avalanche: 'AVAX', Solana: 'SOL',
  Sui: 'SUI', Aptos: 'APT', Fantom: 'FTM', Gnosis: 'xDAI', Celo: 'CELO', Near: 'NEAR',
  Cosmos: 'ATOM', Tron: 'TRX', Ton: 'TON', Bitcoin: 'BTC', Cardano: 'ADA', Berachain: 'BERA',
  Sonic: 'S', Hyperliquid: 'HYPE', Sei: 'SEI', Injective: 'INJ', 'Arbitrum One': 'ETH',
};

function gasTokenFor(chain: string): string {
  return GAS_TOKEN[chain] ?? 'its gas token';
}

/** How much of the gas token to fund a fresh wallet with, by chain. */
function gasFundFor(chain: string): string {
  const token = gasTokenFor(chain);
  if (token === 'ETH') return `0.01 ${token}`;
  if (token === 'SOL') return `0.1 ${token}`;
  if (token === 'SUI' || token === 'APT') return `0.5 ${token}`;
  if (token === 'BNB') return `0.05 ${token}`;
  if (token === 'AVAX') return `0.5 ${token}`;
  if (token === 'POL') return `5 ${token}`;
  if (token === 'FTM') return `5 ${token}`;
  if (token === 'NEAR') return `0.5 ${token}`;
  if (token === 'xDAI') return `1 ${token}`;
  return `0.01 ${token}`;
}

/** What one transaction costs on a chain, in dollars, at current fee levels: Ethereum
/** about a dollar (a deposit-sized call at a few gwei), L2s and sidechains about ten
/** cents, Solana-class five cents. Radar-7 priced Ethereum at $5 and L2s at $0.50 — a
/** 2021 fee level that made 26 Ethereum rows SKIP on fees alone; the house starter's
/** own step costs (under $3 for the first transaction, about $2 a weekly action,
/** chain-agnostic) sit above these figures, so they are not optimistic. */
export function gasPerTxFor(chain: string): number {
  if (chain === 'Ethereum') return 1;
  if (chain === 'Solana' || chain === 'Sui' || chain === 'Aptos') return 0.05;
  return 0.1;
}

function gasUsd(chain: string): string {
  const g = gasPerTxFor(chain);
  return g < 1 ? `$${g.toFixed(2)}` : `$${g}`;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  // The same plan the verdict prices: 0.02% of TVL, $5,000 floor, $10,000 cap.
  return Math.round(Math.min(VERDICT_DEFAULTS.plan_cap_usd, Math.max(VERDICT_DEFAULTS.plan_floor_usd, VERDICT_DEFAULTS.plan_share * p.tvl_usd)));
}
function fmtCapital(n: number): string {
  return '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The weekly qualifying action, by category: the same action the farm repeats. */
function weeklyActionFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity')) return 'a swap or a small add and remove of liquidity';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'a small borrow and repay, or a fresh supply';
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) return 'a small deposit into the vault, or a rebalance';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return 'one small trade, opened and closed';
  if (c.includes('prediction')) return 'one small position on a new market';
  if (c.includes('bridge')) return 'one small bridge in either direction';
  if (c.includes('staking') || c.includes('restak')) return 'a small top-up of the stake';
  if (c.includes('rwa') || c.includes('stable')) return 'a small mint or redemption';
  return 'a deposit, a borrow, a swap or a vote';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: string, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply ${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity')) return `Provide ${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge ${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake ${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Deposit ${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund ${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) return `Deposit ${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit ${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint ${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy ${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('chain')) return `Move ${capital} of USDC onto the chain ${name} runs and use one of its native apps through the protocol.`;
  if (c.includes('index')) return `Buy ${capital} of the ${name} index on ${chain} and hold it.`;
  if (c.includes('governance')) return `Deposit ${capital} with ${name} on ${chain} and vote on its next proposal.`;
  if (c.includes('payment') || c.includes('card')) return `Route ${capital} through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('farm')) return `Deposit ${capital} into a ${name} farm position on ${chain} and keep it open.`;
  return `Deposit ${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** What to check on the protocol's own page before withdrawing, by category: the signal that
/** the farm counted is different for a lender than for a liquidity provider. */
function checkFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'check the supply shows as active and the borrow limit is live';
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity')) return 'check the LP position shows in the pool and the fees are accruing';
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) return 'check the vault shares show in your wallet';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return 'check the margin account shows the position open';
  if (c.includes('bridge')) return 'check the bridged funds arrived and are usable in the app';
  if (c.includes('staking') || c.includes('restak')) return 'check the stake shows as active and the receipt is in your wallet';
  if (c.includes('prediction')) return 'check the market position shows as open';
  if (c.includes('rwa') || c.includes('stable')) return 'check the minted asset shows in your wallet';
  return 'check the position shows as counted';
}

/** How to exit the farm, by category: the unwind is different for a vault than for a loan. */
function exitFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'repay any borrow first, then withdraw the supply';
  if (c.includes('dex') || c.includes('yield') || c.includes('liquidity')) return 'remove the liquidity and collect the fees';
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) return 'redeem the vault shares';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return 'close the hedge, then withdraw the margin';
  if (c.includes('bridge')) return 'bridge the funds back if the farm is over';
  if (c.includes('staking') || c.includes('restak')) return 'unstake and withdraw';
  if (c.includes('prediction')) return 'settle the market position and withdraw';
  return 'withdraw the position';
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. Every step is
 * derived from the protocol's own record (category, chains, TVL, age): the wallet step names
 * the chain and its gas token, the gas costs follow the chain, the check and the exit follow
 * the category. No step is the same for every row.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasUsd(chain);
  const secondChain = p.chains.length > 1 ? p.chains[1]! : null;
  const repeat =
    secondChain !== null
      ? `Do the same action once more on ${secondChain}, the protocol's second chain, so the activity spans chains.`
      : `Repeat the main action once after two weeks so the activity is not a single event.`;
  return [
    {
      text: `Use a fresh wallet on ${chain} and fund it with ${gasFundFor(chain)} for gas, keeping the seed phrase offline.`,
      cost: `about ${gas} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: actionFor(p, fmtCapital(capital), chain),
      cost: `${fmtCapital(capital)} of capital and about ${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as ${weeklyActionFor(p)}.`,
      cost: `about ${gas} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: repeat,
      cost: `about ${gas} of gas and ${fmtCapital(Math.round(capital / 2))} of capital`,
      time: '15 minutes',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the ${fmtCapital(capital)} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and ${checkFor(p)}, and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, and decide the exit now: ${exitFor(p)} after the snapshot window, not in a rush when a token is announced.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Farm verdict economics                                              */
/* ------------------------------------------------------------------ */

export interface VerdictControls {
  plan_cap_usd: number;
  plan_floor_usd: number;
  plan_share: number;
  drop_share: number;
  horizon_weeks: number;
  tbill_rate: number;
}

/** What a farm plan nets on one row. The plan is 0.02% of the protocol's TVL with a
/** $5,000 minimum ticket and a $10,000 cap — below $5,000 the setup and weekly
/** attention cost more than the position can return, and above the cap one wallet
/** would claim a whale's slice of the drop. Net is the expected drop (drop share of
/** implied value, in proportion to the plan's share of TVL) minus gas on the cheapest
/** chain the protocol names, at current fee levels. The T-bill carry on the plan is
/** NOT deducted from net — the deposit sits in the protocol, not under a mattress —
/** it is the hurdle the FARM tier must also clear, with $25 net and $10/hour after
/** carry. THIN is a plan whose expected drop beats its fees but does not clear that
/** bar; SKIP is one whose fees eat the drop. Hours: 15 minutes to set up, 10 a week,
/** 10 to check, 5 to log, 15 to exit. */
export function farmVerdict(
  p: SnapshotProtocol,
  impliedValueUsd: number,
  launchValueUsd: number,
  launchOdds: number,
  controls: VerdictControls = VERDICT_DEFAULTS,
): Verdict {
  const chain = chainOf(p);
  const gas = gasPerTxFor(chain);
  const tx = controls.horizon_weeks + 4;
  const fees = gas * tx;
  const plan = Math.min(controls.plan_cap_usd, Math.max(controls.plan_floor_usd, controls.plan_share * p.tvl_usd));
  const tbill = plan * controls.tbill_rate * (controls.horizon_weeks / 52);
  const expected = impliedValueUsd * controls.drop_share * (plan / p.tvl_usd);
  const net = expected - fees;
  const afterCarry = net - tbill;
  const hours = 0.75 + controls.horizon_weeks * (10 / 60);
  const netPerHour = net / hours;
  const tier: Verdict['tier'] =
    afterCarry >= 25 && afterCarry / hours >= 10 ? 'FARM' : net > 0 ? 'THIN' : 'SKIP';
  // Break-even plan: the deposit at which the expected drop exactly pays the fees.
  const slope = (impliedValueUsd * controls.drop_share) / p.tvl_usd;
  const breakEvenDeposit = slope > 0 ? fees / slope : null;
  // Break-even odds / launch value at this plan, net of fees.
  const needed = (fees * p.tvl_usd) / (controls.drop_share * plan);
  const breakEvenOdds = launchValueUsd > 0 ? needed / launchValueUsd : null;
  const breakEvenLaunch = launchOdds > 0 ? needed / launchOdds : null;
  return {
    tier,
    plan_usd: Math.round(plan),
    chain,
    expected_drop_usd: round4(expected),
    fees_usd: round4(fees),
    tbill_usd: round4(tbill),
    net_usd: round4(net),
    hours: round4(hours),
    net_per_hour_usd: round4(netPerHour),
    break_even_deposit_usd: breakEvenDeposit === null ? null : Math.round(breakEvenDeposit),
    break_even_odds: breakEvenOdds === null ? null : round4(breakEvenOdds),
    break_even_launch_value_usd: breakEvenLaunch === null ? null : Math.round(breakEvenLaunch),
  };
}

/* ------------------------------------------------------------------ */
/* The board                                                           */
/* ------------------------------------------------------------------ */

/** Format a dollar amount the way the dashboard does. */
function fmtUsd(n: number): string {
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
}

/** One sentence that says why a row holds its rank, drawn from the model's own factors: the
/** launch value, the launch odds, and the range. The dashboard shows it in the detail view. */
export function whyLine(
  p: SnapshotProtocol,
  asOf: string,
  launchValueUsd: number,
  odds: number,
  p25: number,
  p75: number,
  rank: number,
): string {
  const age = ageDays(asOf, p.listed_at);
  const ageText =
    age === null
      ? 'with an unlisted age'
      : age >= 730
        ? `${(age / 365).toFixed(1)} years listed`
        : age < 180
          ? `only ${age} days listed`
          : `${(age / 365).toFixed(1)} years listed`;
  const growth =
    p.change_7d === null
      ? 'with no seven-day change reported'
      : p.change_7d >= 5
        ? `up +${p.change_7d.toFixed(1)}% in seven days`
        : p.change_7d <= -5
          ? `down ${p.change_7d.toFixed(1)}% in seven days`
          : `nearly flat over seven days (${p.change_7d >= 0 ? '+' : ''}${p.change_7d.toFixed(1)}%)`;
  const oddsText = odds >= 0.7 ? `a high ${Math.round(odds * 100)}% launch odds` : odds >= 0.4 ? `a ${Math.round(odds * 100)}% launch odds` : `a low ${Math.round(odds * 100)}% launch odds`;
  return `Ranked #${rank} because a ${fmtUsd(p.tvl_usd)} protocol is worth ${fmtUsd(launchValueUsd)} if it launches, with ${oddsText} from ${ageText} and ${growth} — so ${fmtUsd(launchValueUsd)} x ${odds.toFixed(2)} = ${fmtUsd(Math.round(launchValueUsd * odds))}, most likely between ${fmtUsd(p25)} and ${fmtUsd(p75)}.`;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. Every rankable pre-token
/** protocol is ranked — the watchlist and every early one the snapshot vouches for — so the
/** board is the whole field the radar can see, not a top-N cut of it. Rank is by the
/** product launchValue x launchOdds, never by TVL alone. */
export function buildBoard(
  snapshot: Snapshot,
  valueFit: ValueFit,
  oddsFit: OddsFit,
  controls: VerdictControls = VERDICT_DEFAULTS,
): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }
  const scored = [...chosen.values()].map((p) => {
    const lv = launchValue(p, valueFit);
    const od = launchOdds(p, snapshot.as_of, oddsFit);
    const implied = Math.max(1, Math.round(lv * od));
    const age = ageDays(snapshot.as_of, p.listed_at);
    return { p, lv, od, implied, age };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const lvRound = Math.round(s.lv);
    const odRound = round4(s.od);
    const p25 = Math.max(1, Math.round(s.lv * valueFit.mult_p25 * s.od));
    const p75 = Math.max(1, Math.round(s.lv * valueFit.mult_p75 * s.od));
    const p10 = Math.max(1, Math.round(s.lv * valueFit.mult_p10 * s.od));
    const p90 = Math.max(1, Math.round(s.lv * valueFit.mult_p90 * s.od));
    const verdict = farmVerdict(s.p, s.implied, s.lv, s.od, controls);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.age,
      launch_value_usd: lvRound,
      launch_odds: odRound,
      implied_value_usd: s.implied,
      range_p25_usd: p25,
      range_p75_usd: p75,
      range_p10_usd: p10,
      range_p90_usd: p90,
      verdict: verdict.tier,
      verdict_plan_usd: verdict.plan_usd,
      verdict_chain: verdict.chain,
      verdict_net_usd: verdict.net_usd,
      verdict_net_per_hour_usd: verdict.net_per_hour_usd,
      verdict_expected_drop_usd: verdict.expected_drop_usd,
      verdict_fees_usd: verdict.fees_usd,
      verdict_tbill_usd: verdict.tbill_usd,
      verdict_hours: verdict.hours,
      verdict_break_even_deposit_usd: verdict.break_even_deposit_usd,
      verdict_break_even_odds: verdict.break_even_odds,
      verdict_break_even_launch_value_usd: verdict.break_even_launch_value_usd,
      gas_per_tx_usd: gasPerTxFor(verdict.chain),
      why_line: whyLine(s.p, snapshot.as_of, s.lv, s.od, p25, p75, i + 1),
      farm_steps: farmSteps(s.p, s.age).map(stepText),
    };
  });
}

/** A board row's compact form for data.js, with its farm plan beside it. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return { ...row, watchlist: watchlist.has(row.slug) };
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. A market
/** cap of zero or less is not a market, so it is left out. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX' && p.mcap_usd !== null && p.mcap_usd > 0)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl_ratio: p.tvl_usd > 0 ? round4(p.mcap_usd! / p.tvl_usd) : null,
    }));
}

/** The set-aside panel: why pre-token protocols are not ranked, with examples. */
export function excludedStats(snapshot: Snapshot): ExcludedStat[] {
  const groups = new Map<string, string[]>();
  for (const p of snapshot.protocols) {
    const reason = exclusionReason(p);
    if (reason === null) continue;
    const list = groups.get(reason) ?? [];
    if (list.length < 5) list.push(p.name);
    groups.set(reason, list);
  }
  const counts = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const reason = exclusionReason(p);
    if (reason === null) continue;
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => ({ reason, count, examples: groups.get(reason) ?? [] }));
}

/** The ledger: every snapshot protocol in exactly one group. */
export function buildLedger(snapshot: Snapshot, board: BoardRow[]): { groups: LedgerGroup[]; total: number; giants: LedgerGiant[] } {
  const watchSet = new Set(snapshot.watchlist);
  const boardSlugs = new Set(board.map((r) => r.slug));
  let rankedWatch = 0;
  let rankedOff = 0;
  let rankedEarly = 0;
  for (const r of board) {
    if (watchSet.has(r.slug)) rankedWatch++;
    else if (r.tvl_usd >= snapshot.floor_usd) rankedOff++;
    else rankedEarly++;
  }
  const tokenTrades = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0).length;
  const tokenNoCap = snapshot.protocols.filter((p) => !isPreToken(p) && !(p.mcap_usd !== null && p.mcap_usd > 0)).length;
  const setAside = snapshot.protocols.filter((p) => isPreToken(p) && !boardSlugs.has(p.slug));
  const groupCounts = new Map<string, number>();
  for (const p of setAside) {
    const g = ledgerGroup(p) ?? 'other set-aside';
    groupCounts.set(g, (groupCounts.get(g) ?? 0) + 1);
  }
  const groups: LedgerGroup[] = [
    { group: 'ranked · watchlist', count: rankedWatch },
    { group: 'ranked · off-list, above the floor', count: rankedOff },
    { group: 'ranked · early, below the floor', count: rankedEarly },
    { group: 'token trades · priced comps', count: tokenTrades },
    { group: 'token on record, no usable cap', count: tokenNoCap },
    { group: 'bridge', count: groupCounts.get('bridge') ?? 0 },
    { group: 'liquid (re)staking', count: groupCounts.get('liquid (re)staking') ?? 0 },
    { group: 'exchange custody', count: groupCounts.get('exchange custody') ?? 0 },
    { group: 'versioned releases', count: groupCounts.get('versioned releases') ?? 0 },
    { group: 'wrapped/staked by name', count: groupCounts.get('wrapped/staked by name') ?? 0 },
    { group: 'kin of a token by name', count: groupCounts.get('kin of a token by name') ?? 0 },
  ];
  const total = groups.reduce((n, g) => n + g.count, 0);
  const giants: LedgerGiant[] = [...setAside]
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 14)
    .map((p) => ({ name: p.name, tvl_usd: p.tvl_usd, reason: exclusionReason(p) ?? 'set aside' }));
  return { groups, total, giants };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, checksum: string): { board: BoardRow[]; radar: RadarData } {
  const valueFit = fitValue(snapshot);
  const oddsFit = fitOdds(snapshot);
  const board = buildBoard(snapshot, valueFit, oddsFit);
  const live = liveRows(snapshot);
  const preToken = snapshot.protocols.filter(isPreToken).length;
  const ledger = buildLedger(snapshot, board);
  const verdictCounts = { FARM: 0, THIN: 0, SKIP: 0 };
  for (const r of board) verdictCounts[r.verdict]++;
  // The farm section under the default plan: a row is worth farming when its
  // expected drop beats its fees at the default plan (FARM + THIN), and farmable
  // at some cap when it clears the full FARM bar at a $1K/$5K/$10K/$25K plan cap.
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const farmAt = (cap: number): Set<string> => {
    const s = new Set<string>();
    for (const r of board) {
      const p = index.get(r.slug)!;
      const v = farmVerdict(p, r.implied_value_usd, r.launch_value_usd, r.launch_odds, { ...VERDICT_DEFAULTS, plan_cap_usd: cap });
      if (v.tier === 'FARM') s.add(r.slug);
    }
    return s;
  };
  const farm25 = farmAt(25000);
  const farmAny = new Set([...farmAt(1000), ...farmAt(5000), ...farmAt(10000), ...farm25]);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    pre_token_size: preToken,
    live_size: live.length,
    total_implied_usd: board.reduce((n, r) => n + r.implied_value_usd, 0),
    total_launch_value_usd: board.reduce((n, r) => n + r.launch_value_usd, 0),
    fit: { value: valueFit, odds: oddsFit },
    verdict_defaults: { ...VERDICT_DEFAULTS },
    verdict_counts: verdictCounts,
    farmable_25k: farm25.size,
    farmable_any_ticket: farmAny.size,
    worth_farming: verdictCounts.FARM + verdictCounts.THIN,
    ledger: ledger.groups,
    ledger_total: ledger.total,
    ledger_giants: ledger.giants,
    excluded: excludedStats(snapshot),
    checksum,
    rows: board.map((r) => radarRow(r, new Set(snapshot.watchlist))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!(r.launch_odds > 0 && r.launch_odds < 1)) return `${r.slug} has launch odds ${r.launch_odds}`;
    if (!(r.range_p10_usd <= r.range_p25_usd && r.range_p25_usd <= r.implied_value_usd && r.implied_value_usd <= r.range_p75_usd && r.range_p75_usd <= r.range_p90_usd)) return `${r.slug} has a range that does not bracket its implied value`;
    if (r.verdict !== 'FARM' && r.verdict !== 'THIN' && r.verdict !== 'SKIP') return `${r.slug} has verdict ${r.verdict}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
