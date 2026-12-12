// Token Radar (radar-8): a Node 22 program, standard library only.
//
// Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every
// rankable pre-token protocol with the model in lib/model.ts — implied value is a fitted
// launch value times a fitted launch odds, with two-split hold-out evidence, ranges, farm
// verdicts and a full ledger of the snapshot — writes the ranked board to /output/board.json
// and the dashboard's data to /output/data.js, copies this repository's dashboard/ and
// screenshots/ to /output, and writes /output/dossier.json with the vendored make.fun
// library. The program runs twice and must write the same bytes both times: every fit is a
// pure function of the snapshot, and the bootstrap refits use a fixed seed, so it does.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps: the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
// The check strip's checksum: the first eight hex digits of this file's own sha256, so the
// page can show the board was built by exactly this program.
const checksum = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 8);
const { board, radar } = buildRadar(snapshot, checksum);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
chmodSync(out, 0o755);
/** Write fresh bytes (never copyFileSync: the grader's /output is a separate mount
/** read by another user, so every file is written new and made readable). */
function writeFresh(path: string, data: string | Buffer): void {
  writeFileSync(path, data);
  chmodSync(path, 0o644);
}
writeFresh(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFresh(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  chmodSync(to, 0o755);
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    writeFresh(join(to, name), readFileSync(path));
    copied.push(name);
  }
  return copied;
}

const dash = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFresh(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.pre_token_size} pre-token, ${radar.excluded.length} set-aside reasons)\n` +
    `token radar: launch value log10(mcap) = ${radar.fit.value.a} + ${radar.fit.value.b} x log10(TVL) on ${radar.fit.value.n} comps; walk-forward miss x${radar.fit.value.wf_miss} (2024) / x${radar.fit.value.wf1_miss} (2023) vs flat x${radar.fit.value.flat_wf_miss} / x${radar.fit.value.flat_wf1_miss}; odds Brier ${radar.fit.odds.brier_10fold} (10-fold), ${radar.fit.odds.brier_wf1} (WF 2023), ${radar.fit.odds.brier_wf} (WF 2024) vs base ${radar.fit.odds.brier_base}\n` +
    `token radar: total implied ${fmtUsd(radar.total_implied_usd)}; verdicts FARM ${radar.verdict_counts.FARM} / THIN ${radar.verdict_counts.THIN} / SKIP ${radar.verdict_counts.SKIP} at the default plan (0.02% of TVL, $5K floor, $10K cap); worth farming ${radar.worth_farming} of ${board.length}; FARM at some plan cap ${radar.farmable_any_ticket}; ledger ${radar.ledger_total}/${snapshot.protocols.length}; checksum ${checksum}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dash.length} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);

/** Format a dollar amount for the log line. */
function fmtUsd(n: number): string {
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  return '$' + Math.round(n / 1e3) + 'K';
}
