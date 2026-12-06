// lib/company-next/pages.ts
// The list of company pages in the new version.
// The key is the slug in the URL (/company/<slug>). It must be the SAME slug the old version uses for that company:
// the page route shows the new version when the database has a row for the slug, and the old version when it does not.
//
// Two sources, merged:
//   1. legacyLoaders     the hand-written files that are not yet moved to the generator. It is empty now: every company is generated.
//   2. generatedLoaders  every content/companies/<slug>.json, found automatically (see lib/company-gen).
//
// If a slug is in BOTH, the hand-written one wins, so a company is switched to the generator by removing its line from legacyLoaders
// (check it with scripts/compare-company.ts first, which only works while the line exists).
// A new company needs no edit in this file at all.
//
// netflix, meta, microsoft, google, nvidia, amazon and apple were moved to the generator. Their hand-written files
// (lib/company-next/netflix.ts, meta.ts, microsoft.ts, google.ts, nvidia.ts, amazon.ts and apple.ts) are no longer imported. Keep them until the live pages are checked,
// then they can be deleted. scripts/compare-company.ts cannot be used for them any more.
//
// Each company is loaded only when it is asked for, so a problem in one company file (for example a missing number)
// does not stop another company from being saved.
import type { CompanyPageData } from "./types";
import { generatedLoaders } from "../company-gen/registry";

export const legacyLoaders: Record<string, () => Promise<CompanyPageData>> = {};

export { generatedLoaders };

export const companyPageLoaders: Record<string, () => Promise<CompanyPageData>> = {
  ...generatedLoaders(),
  ...legacyLoaders,
};