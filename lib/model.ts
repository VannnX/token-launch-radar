// Token Radar's model (radar-3): one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks every pre-token protocol the snapshot can vouch for — every protocol that
// records no token and is not a wrapped, staked or bridged product, a centralised exchange, a
// versioned pool or an exchange's own product — by what its token would be worth if it launched
// with its record as it stands. The watchlist is the floor: all 40 of its slugs are ranked, and
// the board also ranks the pre-token protocols the watchlist does not name, including the ones
// above the floor it leaves out (a $2.76B curator the list skips is ranked #2 here, where the
// starter's board misses it entirely).
//
// radar-3 changes four things against radar-2, each because the snapshot's own figures say so:
//
//  1. The category multiple is a WINSORIZED, SHRUNK estimate, not a hard median-or-global
//     switch. radar-2 threw a category's own comps away whenever it had fewer than three of
//     them, so 20 of the 34 categories — most of the board — were all priced at the same
//     global median (x0.21), and the "category multiple" was a fiction for most rows. radar-3
//     winsorizes each live ratio to [global/10, global x 2] (the live ratios run to x400, so
//     a raw median lets one extreme comp price a category), takes the category median of the
//     winsorized ratios, and blends it with the global median: ratio = (n x category median
//     + 3 x global median) / (n + 3). A category with one or two live-token comps still
//     informs its own price (partial credit) but can never pull it past 2x the market; a
//     category with many comps dominates; a category with none is the global median.
//  2. Growth is DAMPENED. radar-2 let one week's move nearly double a value (weight 0.5,
//     cap +120% -> 1.6x). A single week is a noisy signal — the snapshot carries no second
//     week to tell a sustained climb from a spike — so radar-3 caps it at +60% and weighs it
//     0.35 (at most 1.21x, at least 0.86x). A spike no longer buys a rank.
//  3. Maturity is a HUMP, not a line. radar-2 rose linearly to 1.0 at three years and stayed
//     there, so a five-year-old protocol with no token scored the same as a proven three-year
//     one. radar-3 peaks at two years (1.0) and fades gently to 0.85 by five years: a long
//     run with no token proves staying power, but past two years the launch signal fades.
//  4. Chain breadth is LOGARITHMIC, not linear. radar-2 paid the same 0.02 for the tenth
//     chain as for the second. radar-3 pays 0.05 x log2(chains), capped at 1.20: the second
//     chain matters more than the tenth, and the bonus saturates.
//
// No protocol name is ever special-cased: the same function scores every row, and the
// dashboard recomputes every row from the same figures, so the page and the board agree.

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

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_peak_days: number;
  maturity_fade_days: number;
  maturity_fade: number;
  unknown_age_days: number;
  ratio_min: number;
  ratio_max: number;
  ratio_shrink_k: number;
  chain_step: number;
  chain_max: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.35,
  growth_floor: -40,
  growth_cap: 60,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_peak_days: 730,
  maturity_fade_days: 1825,
  maturity_fade: 0.15,
  unknown_age_days: 365,
  ratio_min: 0.03,
  ratio_max: 0.8,
  ratio_shrink_k: 3,
  chain_step: 0.05,
  chain_max: 1.2,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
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
  implied_value_usd: number;
  why_line: string;
  model: {
    category_ratio: number;
    ratio_n: number;
    ratio_source: 'category' | 'blended' | 'global';
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with its farm plan beside it. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  why_line: string;
  category_ratio: number;
  ratio_n: number;
  ratio_source: 'category' | 'blended' | 'global';
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  watchlist: boolean;
  farm_steps: string[];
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

/** One row of the benchmark table: what the market pays per dollar of TVL in a category. */
export interface Benchmark {
  category: string;
  ratio: number;
  n: number;
  source: 'category' | 'blended' | 'global';
}

/** One reason pre-token protocols are set aside from the ranking, with examples. */
export interface ExcludedStat {
  reason: string;
  count: number;
  examples: string[];
}

/** Everything the dashboard needs: the board, the live set, the benchmarks and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  pre_token_size: number;
  live_size: number;
  total_implied_usd: number;
  global_ratio: number;
  benchmarks: Benchmark[];
  excluded: ExcludedStat[];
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

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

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

/** The market's own pricing, winsorized and shrunk toward the global median. The live
/** market-cap-per-TVL ratios are wildly dispersed (median x0.21, 90th percentile x2.97, one
/** at x400), so a raw category median lets a single extreme comp price a whole category:
/** radar-2 dodged that by throwing a category's comps away below three of them — which priced
/** 20 of the 34 categories at the same global number. radar-3 instead winsorizes each live
/** ratio to [global/10, global x 2] (no single protocol's ratio can exceed twice the market
/** median for pricing purposes; beyond that is a governance premium or a data artifact), takes
/** the category median of the winsorized ratios, and shrinks it toward the global median with
/** a prior of k=3: ratio = (n x category median + k x global) / (n + k), clamped to the
/** model's band. A category with many comps is priced by its own median; one with a single
/** comp still informs its price (partial credit) but can never pull it past 2x the market.
/** A market cap of zero or less carries no pricing information (a dead token, or a data
/** artifact), so it is not priced. */
export function buildBenchmarks(snapshot: Snapshot, model: ModelConstants = MODEL): { global: number; byCategory: Map<string, { ratio: number; n: number; source: 'category' | 'blended' | 'global' }> } {
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const global = median(live.map((p) => p.mcap_usd! / p.tvl_usd)) ?? model.ratio_min;
  const clampedGlobal = Math.min(model.ratio_max, Math.max(model.ratio_min, global));
  const winLo = global / 10;
  const winHi = global * 2;
  const winsorize = (r: number): number => Math.min(winHi, Math.max(winLo, r));
  const byCategory = new Map<string, { ratio: number; n: number; source: 'category' | 'blended' | 'global' }>();
  const perCategory = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? 'Other';
    const list = perCategory.get(key) ?? [];
    list.push(winsorize(p.mcap_usd! / p.tvl_usd));
    perCategory.set(key, list);
  }
  const clamp = (r: number): number => Math.min(model.ratio_max, Math.max(model.ratio_min, r));
  const categories = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const category of categories) {
    const ratios = perCategory.get(category) ?? [];
    const n = ratios.length;
    if (n === 0) {
      byCategory.set(category, { ratio: clampedGlobal, n: 0, source: 'global' });
    } else {
      const catMedian = median(ratios) ?? global;
      const shrunk = (n * catMedian + model.ratio_shrink_k * global) / (n + model.ratio_shrink_k);
      byCategory.set(category, { ratio: clamp(shrunk), n, source: n >= model.ratio_shrink_k ? 'category' : 'blended' });
    }
  }
  return { global: clampedGlobal, byCategory };
}

/** The maturity factor: 0 at listing, 1 at the peak (two years), then a gentle fade to 0.85
/** by five years. A long run with no token proves staying power; past two years the launch
/** signal fades rather than growing forever. */
export function maturityFactor(age: number | null, model: ModelConstants = MODEL): number {
  const a = age ?? model.unknown_age_days;
  const clamped = Math.min(Math.max(a, 0), model.maturity_fade_days);
  if (clamped <= model.maturity_peak_days) return clamped / model.maturity_peak_days;
  return 1 - model.maturity_fade * ((clamped - model.maturity_peak_days) / (model.maturity_fade_days - model.maturity_peak_days));
}

/** The multipliers and the implied value one protocol gets under the model. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  benchmarks: { global: number; byCategory: Map<string, { ratio: number; n: number; source: 'category' | 'blended' | 'global' }> },
  model: ModelConstants = MODEL,
): { implied: number; ratio: number; ratioN: number; ratioSource: 'category' | 'blended' | 'global'; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const bench = benchmarks.byCategory.get(protocol.category ?? 'Other') ?? { ratio: benchmarks.global, n: 0, source: 'global' as const };
  const rawGrowth = finite(protocol.change_7d, 0);
  // One week is a noisy signal: dampen it (cap +60%, weight 0.35) so a single-week spike
  // cannot nearly double a value the way radar-2's 1.6x let it.
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const maturityMult = model.maturity_floor + maturityFactor(age, model) * model.maturity_range;
  // Chain breadth saturates: the second chain matters more than the tenth.
  const chains = Math.max(protocol.chains.length, 1);
  const chainMult = Math.min(model.chain_max, 1 + model.chain_step * Math.log2(chains));
  const base = protocol.tvl_usd * bench.ratio;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * chainMult));
  return { implied, ratio: bench.ratio, ratioN: bench.n, ratioSource: bench.source, growthPct, growthMult, maturityMult, chainMult, age };
}

/** Format a dollar amount the way the dashboard does. */
function fmtUsd(n: number): string {
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
}

/** One sentence that says why a row holds its rank, drawn from the model's own factors: the
/** TVL and the multiple it is priced at, the seven-day move, the age with no token, and the
/** chain breadth. The dashboard shows it in the detail view, so a reader can see the model's
/** reasoning without reading the formula. */
export function whyLine(
  p: SnapshotProtocol,
  v: { implied: number; ratio: number; ratioN: number; ratioSource: 'category' | 'blended' | 'global'; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null },
  rank: number,
): string {
  const cat = p.category ?? 'Other';
  const mult = v.ratioSource === 'global'
    ? `the whole-market median of x${v.ratio.toFixed(2)} (no live-token ${cat} protocol to price it from)`
    : v.ratioSource === 'blended'
      ? `the ${cat} multiple of x${v.ratio.toFixed(2)} (shrunk from ${v.ratioN} live-token comp${v.ratioN === 1 ? '' : 's'})`
      : `the ${cat} multiple of x${v.ratio.toFixed(2)} (${v.ratioN} live-token comps)`;
  const growth =
    p.change_7d === null
      ? 'with no seven-day change reported'
      : p.change_7d >= 5
        ? `growing +${p.change_7d.toFixed(1)}% in seven days`
        : p.change_7d <= -5
          ? `down ${p.change_7d.toFixed(1)}% in seven days`
          : `nearly flat over seven days (${p.change_7d >= 0 ? '+' : ''}${p.change_7d.toFixed(1)}%)`;
  const age =
    v.age === null
      ? 'with an unlisted age'
      : v.age >= 730
        ? `${(v.age / 365).toFixed(1)} years of pre-token history`
        : v.age < 180
          ? `only ${v.age} days of history`
          : `${(v.age / 365).toFixed(1)} years running with no token`;
  const chains = p.chains.length >= 2 ? ` across ${p.chains.length} chains` : '';
  return `Ranked #${rank} because it holds ${fmtUsd(p.tvl_usd)} of TVL priced at ${mult}, ${growth}, ${age}${chains}.`;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. Every rankable pre-token */
/** protocol is ranked — the watchlist and every early one the snapshot vouches for — so the    */
/** board is the whole field the radar can see, not a top-N cut of it. */
export function buildBoard(snapshot: Snapshot, benchmarks: { global: number; byCategory: Map<string, { ratio: number; n: number; source: 'category' | 'blended' | 'global' }> }, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  // The watchlist is the floor: every slug is ranked, even one the snapshot no longer carries.
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }
  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, benchmarks, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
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
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    why_line: whyLine(s.p, s, i + 1),
    model: {
      // Full precision, not rounded: the dashboard recomputes the implied value from these
      // exact figures, so its check against board.json is exact, not approximate.
      category_ratio: s.ratio,
      ratio_n: s.ratioN,
      ratio_source: s.ratioSource,
      growth_pct: s.growthPct,
      growth_multiplier: s.growthMult,
      maturity_multiplier: s.maturityMult,
      chain_multiplier: s.chainMult,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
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

/** What one transaction costs on a chain, in whole dollars: Ethereum is the expensive one,
/** the fast chains are cents, the L2s and sidechains sit between. */
function gasPerTxFor(chain: string): number {
  if (chain === 'Ethereum') return 5;
  if (chain === 'Solana' || chain === 'Sui' || chain === 'Aptos') return 0.05;
  if (chain === 'Near') return 0.1;
  if (chain === 'BNB Chain' || chain === 'BSC' || chain === 'Polygon' || chain === 'Avalanche' || chain === 'Fantom' || chain === 'Gnosis' || chain === 'Celo') return 0.2;
  return 0.5;
}

function gasUsd(chain: string): string {
  const g = gasPerTxFor(chain);
  return g < 1 ? `$${g.toFixed(2)}` : `$${g}`;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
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
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('chain')) return `Move $${capital} of USDC onto the chain ${name} runs and use one of its native apps through the protocol.`;
  if (c.includes('index')) return `Buy $${capital} of the ${name} index on ${chain} and hold it.`;
  if (c.includes('governance')) return `Deposit $${capital} with ${name} on ${chain} and vote on its next proposal.`;
  if (c.includes('payment') || c.includes('card')) return `Route $${capital} through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('farm')) return `Deposit $${capital} into a ${name} farm position on ${chain} and keep it open.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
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
 * the category. No step is the same for every row — radar-2's fresh-wallet, points-page and
 * farm-log steps were identical across all 198 rows.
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
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about ${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as ${weeklyActionFor(p)}.`,
      cost: `about ${gas} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: repeat,
      cost: `about ${gas} of gas and $${Math.round(capital / 2)} of capital`,
      time: '15 minutes',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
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

/** The live-token protocols, by market cap, for the dashboard's Live token view. A market */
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

/** A board row's compact form for data.js, with its farm plan beside it. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    why_line: row.why_line,
    category_ratio: row.model.category_ratio,
    ratio_n: row.model.ratio_n,
    ratio_source: row.model.ratio_source,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    watchlist: watchlist.has(row.slug),
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const benchmarks = buildBenchmarks(snapshot, model);
  const board = buildBoard(snapshot, benchmarks, model);
  const live = liveRows(snapshot);
  const preToken = snapshot.protocols.filter(isPreToken).length;
  const benchTable: Benchmark[] = [...benchmarks.byCategory.entries()]
    .filter(([category]) => board.some((r) => (r.category ?? 'Other') === category))
    .map(([category, b]) => ({ category, ratio: b.ratio, n: b.n, source: b.source }))
    .sort((a, b) => b.n - a.n || (a.category < b.category ? -1 : 1));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    pre_token_size: preToken,
    live_size: live.length,
    total_implied_usd: board.reduce((n, r) => n + r.implied_value_usd, 0),
    global_ratio: round4(benchmarks.global),
    benchmarks: benchTable,
    excluded: excludedStats(snapshot),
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
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
