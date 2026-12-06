/* eslint-disable @typescript-eslint/no-explicit-any */
// Builds every company in content/companies (or only the slugs you name) and prints one line each: PASS or FAIL.
// It does not touch the database. By default it does not write any file either.
//
// Run:  npx tsx --env-file=.env.local scripts/build-all.ts
//       npx tsx --env-file=.env.local scripts/build-all.ts apple visa
//       npx tsx --env-file=.env.local scripts/build-all.ts --quiet          (only FAIL and STALE lines, then the summary)
//       npx tsx --env-file=.env.local scripts/build-all.ts --write          (also save data/generated/<slug>.json)
//       npx tsx --env-file=.env.local scripts/build-all.ts --strict         (a STALE company counts as a failure)
//       npx tsx --env-file=.env.local scripts/build-all.ts --full           (print the whole error message, not the first line)
//
// STALE = data/raw has a quarter that ends after meta.latestReportDate (see lib/company-gen/audit.ts).
// Exit code 1 when at least one company fails (or is stale with --strict).
import { mkdirSync, writeFileSync } from "node:fs";
import { inspectCompany, shortError } from "../lib/company-gen/audit";
import { generatedSlugs } from "../lib/company-gen/registry";

const VALID_FLAGS = ["--write", "--strict", "--full", "--quiet"];
const argv = process.argv.slice(2);
const badFlags = argv.filter((a) => a.startsWith("--") && !VALID_FLAGS.includes(a));
if (badFlags.length) {
  console.error(`Unknown option: ${badFlags.join(", ")}. Options: ${VALID_FLAGS.join(", ")}`);
  process.exit(1);
}
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const named = argv.filter((a) => !a.startsWith("--"));
const known = generatedSlugs();
const unknown = named.filter((s) => !known.includes(s));
if (unknown.length) {
  console.error(`Unknown slug: ${unknown.join(", ")}. Content files: ${known.join(", ") || "(none)"}`);
  process.exit(1);
}
const targets = named.length ? named : known;
if (targets.length === 0) {
  console.error("No content files in content/companies.");
  process.exit(1);
}

if (flags.has("--write")) mkdirSync("data/generated", { recursive: true });
const width = Math.max(...targets.map((s) => s.length));
let passed = 0;
let failed = 0;
let stale = 0;
let strictFailed = 0;

for (const slug of targets) {
  const a = inspectCompany(slug, { keepPage: flags.has("--write") });
  const name = slug.padEnd(width);
  if (a.stale === true) stale++;

  if (!a.buildOk) {
    failed++;
    console.log(`FAIL  ${name}  ${shortError(a.error ?? "unknown error", flags.has("--full"))}`);
    continue;
  }
  passed++;
  const staleText = a.stale === true ? `  STALE: data/raw has a quarter ending ${a.latestQuarterRaw}, after the report date ${a.latestReportDate}` : "";
  if (a.stale === true && flags.has("--strict")) strictFailed++;
  if (flags.has("--write") && a.page) writeFileSync(`data/generated/${slug}.json`, JSON.stringify(a.page, null, 1));
  if (!flags.has("--quiet") || a.stale === true) {
    const fair = a.fair === null ? "none" : `$${a.fair}`;
    console.log(`PASS  ${name}  score ${a.score} (${a.scoreLabel})  fair ${fair}  TODO ${a.todoCount}  "to confirm" ${a.toConfirmCount}  reported ${a.latestReportDate ?? "-"}${staleText}`);
  }
}

console.log(`\n${targets.length} companies: ${passed} PASS, ${failed} FAIL, ${stale} stale.`);
if (flags.has("--write")) console.log("Saved data/generated/<slug>.json for every PASS.");
if (failed > 0 || strictFailed > 0) process.exit(1);