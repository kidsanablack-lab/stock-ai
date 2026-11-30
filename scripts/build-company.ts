// Builds a company page with the GENERATOR and saves it to data/generated/<slug>.json.
// It does not touch the database and does not change any page. Use it to check a content file.
//
// Run:  npx tsx --env-file=.env.local scripts/build-company.ts netflix
//       npx tsx --env-file=.env.local scripts/build-company.ts netflix meta
import { mkdirSync, writeFileSync } from "node:fs";
import { generatedSlugs, readContent } from "../lib/company-gen/registry";
import { buildCompanyPage } from "../lib/company-gen/build";

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log("Content files:", generatedSlugs().join(", ") || "(none)");
    console.log("Usage: npx tsx --env-file=.env.local scripts/build-company.ts <slug> [<slug> ...]");
    process.exit(1);
  }
  mkdirSync("data/generated", { recursive: true });
  let failed = 0;
  for (const slug of args) {
    try {
      const page = buildCompanyPage(slug, readContent(slug) as never);
      writeFileSync(`data/generated/${slug}.json`, JSON.stringify(page, null, 1));
      console.log(`Built ${slug}: score ${page.hero.score} (${page.hero.scoreLabel}), fair value ${page.valuation.fair ?? "none"}, saved data/generated/${slug}.json`);
    } catch (e) {
      failed++;
      console.error(`Failed ${slug}: ${(e as Error).message}`);
    }
  }
  if (failed > 0) process.exit(1);
}

main();