/* eslint-disable @typescript-eslint/no-explicit-any */
// The gate before seed-company.ts. For every content file it says PASS, REVIEW or FAIL, and why. It only reads: no file is written.
//
// Run:  npx tsx --env-file=.env.local scripts/gate-company.ts                 (every company)
//       npx tsx --env-file=.env.local scripts/gate-company.ts exxon-mobil visa
//       npx tsx --env-file=.env.local scripts/gate-company.ts --max-confirm 8 --max-age 7
//
// FAIL    the page does not build, or a TODO is left. Do not seed.
// REVIEW  it builds, but a person must look first. The reasons are listed:
//           - a constant in "numbers" has no line in "_sources" (it is typed with no source)
//           - a constant in "numbers" is not used in any text (a leftover that will be wrong after the next quarter)
//           - "to confirm" appears more often than --max-confirm (default 8; the count includes the _sources lines)
//           - data/raw holds a quarter newer than meta.latestReportDate (STALE)
//           - meta.priceDate is older than --max-age days (default 7)
// PASS    none of the above. It still needs the human checks in docs/ai-content-guide.md (events, 8-K list, a sample of the typed numbers).
//
// What it cannot see: news and filings (12b-25, 8-K, a change of CEO), and whether a typed number is right. A person checks those.
import { inspectCompany } from "../lib/company-gen/audit";
import { generatedSlugs, readContent } from "../lib/company-gen/registry";

const VALID = ["--max-confirm", "--max-age"];
const argv = process.argv.slice(2);
let maxConfirm = 8;
let maxAge = 7;
const named: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--max-confirm") maxConfirm = Number(argv[++i]);
  else if (a === "--max-age") maxAge = Number(argv[++i]);
  else if (a.startsWith("--")) {
    console.error(`Unknown option: ${a}. Options: ${VALID.join(", ")}`);
    process.exit(1);
  } else named.push(a);
}
if (!(maxConfirm >= 0) || !(maxAge >= 0)) {
  console.error("--max-confirm and --max-age must be numbers");
  process.exit(1);
}
const known = generatedSlugs();
const unknown = named.filter((s) => !known.includes(s));
if (unknown.length) {
  console.error(`Unknown slug: ${unknown.join(", ")}. Content files: ${known.join(", ") || "(none)"}`);
  process.exit(1);
}
const targets = named.length ? named : known;

/** Names in "_sources" (a line can list several names, separated by commas; a name that ends in * covers every name that starts with it). */
function sourceKeys(content: any): string[] {
  return Object.keys(content?._sources ?? {})
    .filter((k) => k !== "note")
    .flatMap((k) => k.split(",").map((s) => s.trim().replace(/^numbers\./, "")))
    .filter(Boolean);
}
const hasSource = (keys: string[], name: string) => keys.some((k) => k === name || (k.endsWith("*") && name.startsWith(k.slice(0, -1))));

/** Constants without a source line, and constants that no text uses. Text is searched as {{n.NAME}} or n.NAME inside calc. */
function numbersAudit(content: any): { unsourced: string[]; unused: string[] } {
  const names = Object.keys(content?.numbers ?? {});
  const keys = sourceKeys(content);
  const body: Record<string, unknown> = {};
  for (const k of Object.keys(content ?? {})) if (k !== "_sources" && k !== "_todo" && k !== "numbers") body[k] = content[k];
  const text = JSON.stringify(body);
  return {
    unsourced: names.filter((n) => !hasSource(keys, n)),
    unused: names.filter((n) => !new RegExp(`\\bn\\.${n}\\b`).test(text)),
  };
}

type Row = { slug: string; verdict: "PASS" | "REVIEW" | "FAIL"; reasons: string[] };
const rows: Row[] = targets.map((slug) => {
  const a = inspectCompany(slug);
  const reasons: string[] = [];
  if (!a.buildOk) {
    return { slug, verdict: "FAIL" as const, reasons: [a.error ? a.error.split("\n")[0] : "does not build"] };
  }
  if (a.todoCount > 0) return { slug, verdict: "FAIL" as const, reasons: [`${a.todoCount} texts still say TODO`] };

  const content: any = readContent(slug);
  const { unsourced, unused } = numbersAudit(content);
  if (unsourced.length) reasons.push(`no source line for: ${unsourced.join(", ")}`);
  if (unused.length) reasons.push(`not used in any text: ${unused.join(", ")}`);
  if (a.toConfirmCount > maxConfirm) reasons.push(`"to confirm" ${a.toConfirmCount} times (limit ${maxConfirm})`);
  if (a.stale === true) reasons.push(`STALE: data/raw has a quarter ending ${a.latestQuarterRaw}, after the report date ${a.latestReportDate}`);
  if (a.stale === null) reasons.push(`stale check could not run${a.staleNote ? ` (${a.staleNote})` : ""}`);
  if (a.priceAgeDays !== null && a.priceAgeDays > maxAge) reasons.push(`price date ${a.priceDate} is ${a.priceAgeDays} days old (limit ${maxAge})`);
  return { slug, verdict: reasons.length ? ("REVIEW" as const) : ("PASS" as const), reasons };
});

const width = Math.max(...rows.map((r) => r.slug.length));
console.log("");
for (const r of rows) {
  console.log(`${r.verdict.padEnd(6)}  ${r.slug.padEnd(width)}${r.reasons.length ? "  " + r.reasons[0] : ""}`);
  for (const extra of r.reasons.slice(1)) console.log(`${" ".repeat(8 + width)}  ${extra}`);
}
const n = (v: Row["verdict"]) => rows.filter((r) => r.verdict === v).length;
console.log(`\n${rows.length} companies: ${n("PASS")} PASS, ${n("REVIEW")} REVIEW, ${n("FAIL")} FAIL.`);
console.log("PASS is not approval: a person still checks the events and a sample of the typed numbers (docs/ai-content-guide.md).");
if (n("FAIL") > 0) process.exit(1);