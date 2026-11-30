// Finds every content/companies/<slug>.json by itself, so adding a company never needs an edit in pages.ts.
// Files whose name starts with "_" (for example _template.json) are ignored.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CompanyPageData } from "../company-next/types";
import { buildCompanyPage } from "./build";

const DIR = path.join(process.cwd(), "content", "companies");

export function generatedSlugs(): string[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => f.slice(0, -5))
    .sort();
}

export function readContent(slug: string): unknown {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`"${slug}" is not a slug (lower case letters, digits and "-").`);
  const file = path.join(DIR, `${slug}.json`);
  if (!existsSync(file)) throw new Error(`content/companies/${slug}.json does not exist.`);
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`content/companies/${slug}.json is not valid JSON: ${(e as Error).message}`);
  }
}

/** One loader per content file. The page is built only when the loader is called, so a problem in one company does not stop another. */
export function generatedLoaders(): Record<string, () => Promise<CompanyPageData>> {
  const out: Record<string, () => Promise<CompanyPageData>> = {};
  for (const slug of generatedSlugs()) {
    out[slug] = async () => buildCompanyPage(slug, readContent(slug) as never);
  }
  return out;
}