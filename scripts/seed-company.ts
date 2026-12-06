/* eslint-disable @typescript-eslint/no-explicit-any */
// Saves company pages into Supabase (table company_pages). One script for every company.
// It replaces seed-apple.ts and the other one-company scripts.
//
// Run:  npx tsx --env-file=.env.local scripts/seed-company.ts meta
//       npx tsx --env-file=.env.local scripts/seed-company.ts apple microsoft
//       npx tsx --env-file=.env.local scripts/seed-company.ts all
//       npx tsx --env-file=.env.local scripts/seed-company.ts --list
//       npx tsx --env-file=.env.local scripts/seed-company.ts --dry-run apple
//
// --dry-run builds the page exactly as a real seed would, and prints what would be saved (score, fair value, size,
// and whether the table already has a row). It writes NOTHING to the database. When SUPABASE_URL and SUPABASE_SECRET_KEY
// are set it reads one row per company (slug, updated_at) to tell "would be created" from "would be replaced".
//
// A company whose data/raw holds a quarter newer than meta.latestReportDate gets a WARNING (in a real seed and in a dry run).
// The warning does not stop the seed: you decide.
import { createClient } from "@supabase/supabase-js";
import { inspectCompany } from "../lib/company-gen/audit";
import { companyPageLoaders } from "../lib/company-next/pages";

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = argv.includes("--dry-run");
  const args = argv.filter((a) => a !== "--dry-run");
  const known = Object.keys(companyPageLoaders);

  if (args.length === 0 || args[0] === "--list") {
    console.log("Companies in lib/company-next/pages.ts:", known.join(", "));
    console.log("Usage: npx tsx --env-file=.env.local scripts/seed-company.ts [--dry-run] <slug> [<slug> ...] | all");
    process.exit(args.length === 0 ? 1 : 0);
  }

  const badFlags = args.filter((a) => a.startsWith("--"));
  if (badFlags.length > 0) {
    console.error(`Unknown option: ${badFlags.join(", ")}. Options: --dry-run, --list`);
    process.exit(1);
  }

  const slugs = args[0] === "all" ? known : args;
  const unknown = slugs.filter((s) => !known.includes(s));
  if (unknown.length > 0) {
    console.error(`Unknown slug: ${unknown.join(", ")}. Known slugs: ${known.join(", ")}`);
    console.error("Add the company to lib/company-next/pages.ts first.");
    process.exit(1);
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!dryRun && (!url || !key)) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  }
  const supabase = url && key ? createClient(url, key) : null;

  const warnStale = (slug: string) => {
    const a = inspectCompany(slug, { build: false });
    if (a.stale === true) {
      console.warn(
        `WARNING ${slug}: data/raw has a quarter ending ${a.latestQuarterRaw}, which is after meta.latestReportDate ${a.latestReportDate}. ` +
          "The numbers are newer than the text. Update the content file first (task 5), or seed only if you know this is fine.",
      );
    }
  };

  if (dryRun) console.log("Dry run: nothing is written to the database.\n");

  let failed = 0;
  for (const slug of slugs) {
    try {
      // The page file is read here. A missing number stops that company with a clear message, not the others.
      const data: any = await companyPageLoaders[slug]();
      warnStale(slug);

      if (dryRun) {
        let rowText = "not checked (no Supabase keys)";
        if (supabase) {
          const { data: row, error } = await supabase.from("company_pages").select("slug, updated_at").eq("slug", slug).maybeSingle();
          if (error) rowText = `row check failed: ${error.message}`;
          else if (row) rowText = `a row exists (updated ${String((row as any).updated_at).slice(0, 10)}), it would be replaced`;
          else rowText = "no row yet, it would be created";
        }
        const kb = (Buffer.byteLength(JSON.stringify(data), "utf8") / 1024).toFixed(0);
        const fair = data.valuation?.fair ?? null;
        console.log(`Would save ${slug}: score ${data.hero?.score} (${data.hero?.scoreLabel}), fair value ${fair === null ? "none" : `$${fair}`}, ${kb} KB. ${rowText}.`);
        continue;
      }

      const { error } = await supabase!
        .from("company_pages")
        .upsert({ slug, data, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
      console.log(`Saved ${slug}.`);
    } catch (e) {
      failed++;
      console.error(`Failed ${slug}: ${(e as Error).message}`);
    }
  }

  if (failed > 0) process.exit(1);
}

main();