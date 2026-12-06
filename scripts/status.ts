/* eslint-disable @typescript-eslint/no-explicit-any */
// One table for every company in content/companies: does it build, is it seeded, what is still open, is the data old.
// It only reads (files, and the slug and updated_at columns of company_pages). It changes nothing.
//
// Run:  npx tsx --env-file=.env.local scripts/status.ts
//       npx tsx --env-file=.env.local scripts/status.ts apple visa
//       npx tsx --env-file=.env.local scripts/status.ts --problems     (only rows that need attention)
//       npx tsx --env-file=.env.local scripts/status.ts --no-seed      (do not ask Supabase; the seed column shows "-")
//
// Columns:
//   build    PASS or FAIL (the generator builds the page in memory)
//   seed     the date of the row in company_pages, "no" when there is none, "-" when Supabase was not asked
//   TODO     texts in the content file that still say TODO
//   confirm  texts in the content file that say "to confirm" (all of them, not only texts with typed numbers)
//   reported meta.latestReportDate
//   age      days from meta.priceDate to today
//   stale    STALE when data/raw has a quarter that ends after meta.latestReportDate, "?" when it cannot be checked
import { createClient } from "@supabase/supabase-js";
import { inspectCompany, shortError, type CompanyAudit } from "../lib/company-gen/audit";
import { generatedSlugs } from "../lib/company-gen/registry";

const VALID_FLAGS = ["--problems", "--no-seed"];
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

async function seedDates(): Promise<{ map: Map<string, string> | null; note: string | null }> {
  if (flags.has("--no-seed")) return { map: null, note: "Seed column skipped (--no-seed)." };
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return { map: null, note: "Seed column skipped: SUPABASE_URL or SUPABASE_SECRET_KEY is not set." };
  try {
    const supabase = createClient(url, key);
    const { data, error } = await supabase.from("company_pages").select("slug, updated_at");
    if (error) return { map: null, note: `Seed column skipped: ${error.message}` };
    const map = new Map<string, string>();
    for (const r of (data ?? []) as any[]) map.set(String(r.slug), String(r.updated_at ?? "").slice(0, 10) || "yes");
    return { map, note: null };
  } catch (e) {
    return { map: null, note: `Seed column skipped: ${(e as Error).message}` };
  }
}

async function main() {
  const seed = await seedDates();
  type Row = { a: CompanyAudit; cells: string[]; problem: boolean };
  const rows: Row[] = targets.map((slug) => {
    const a = inspectCompany(slug);
    const seeded = seed.map ? seed.map.get(slug) ?? "no" : "-";
    const cells = [
      slug,
      a.buildOk ? "PASS" : "FAIL",
      seeded,
      String(a.todoCount),
      String(a.toConfirmCount),
      a.latestReportDate ?? "-",
      a.priceAgeDays === null ? "-" : `${a.priceAgeDays}d`,
      a.stale === null ? "?" : a.stale ? "STALE" : "ok",
    ];
    const problem = !a.buildOk || a.todoCount > 0 || a.stale !== false || seeded === "no";
    return { a, cells, problem };
  });

  const shown = flags.has("--problems") ? rows.filter((r) => r.problem) : rows;
  const header = ["slug", "build", "seed", "TODO", "confirm", "reported", "age", "stale"];
  const widths = header.map((h, i) => Math.max(h.length, ...shown.map((r) => r.cells[i].length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join("  ").trimEnd();
  console.log("");
  console.log(line(header));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const r of shown) console.log(line(r.cells));
  if (shown.length === 0) console.log("(no rows: nothing needs attention)");

  const failed = rows.filter((r) => !r.a.buildOk);
  if (failed.length) {
    console.log("\nBuild errors:");
    for (const r of failed) console.log(`  ${r.a.slug}: ${shortError(r.a.error ?? "unknown error")}`);
  }
  const unchecked = rows.filter((r) => r.a.stale === null && r.a.staleNote);
  if (unchecked.length) {
    console.log("\nStale check could not run:");
    for (const r of unchecked) console.log(`  ${r.a.slug}: ${r.a.staleNote}`);
  }

  const n = (f: (r: Row) => boolean) => rows.filter(f).length;
  console.log(
    `\n${rows.length} companies: ${n((r) => !!r.a.buildOk)} build PASS, ${failed.length} FAIL, ${n((r) => r.a.stale === true)} stale, ` +
      (seed.map ? `${n((r) => r.cells[2] === "no")} not seeded.` : "seed not checked."),
  );
  if (seed.note) console.log(seed.note);
}

main();