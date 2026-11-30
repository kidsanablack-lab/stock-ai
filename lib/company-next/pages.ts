// lib/company-next/pages.ts
// The list of company pages in the new version.
// The key is the slug in the URL (/company/<slug>). It must be the SAME slug the old version uses for that company:
// the page route shows the new version when the database has a row for the slug, and the old version when it does not.
//
// Two sources, merged:
//   1. legacyLoaders     the seven hand-written files. They stay exactly as they are.
//   2. generatedLoaders  every content/companies/<slug>.json, found automatically (see lib/company-gen).
//
// If a slug is in BOTH, the hand-written one wins, so nothing changes until you remove its line from legacyLoaders.
// That is how a company is switched to the generator: check it with scripts/build-company.ts, then delete its line here.
// A new company needs no edit in this file at all.
//
// Each company is loaded only when it is asked for, so a problem in one company file (for example a missing number)
// does not stop another company from being saved.
import type { CompanyPageData } from "./types";
import { generatedLoaders } from "../company-gen/registry";

export const legacyLoaders: Record<string, () => Promise<CompanyPageData>> = {
  apple: async () => (await import("./apple")).applePage,
  microsoft: async () => (await import("./microsoft")).microsoftPage,
  google: async () => (await import("./google")).googlePage,
  nvidia: async () => (await import("./nvidia")).nvidiaPage,
  amazon: async () => (await import("./amazon")).amazonPage,
  meta: async () => (await import("./meta")).metaPage,
  netflix: async () => (await import("./netflix")).netflixPage,
};

export { generatedLoaders };

export const companyPageLoaders: Record<string, () => Promise<CompanyPageData>> = {
  ...generatedLoaders(),
  ...legacyLoaders,
};