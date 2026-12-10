// The list of companies for the Compare page. Server only (reads files).
// It uses the same page generator and the same saved data as the company pages and the Valuation Lab,
// so every number on Compare matches the company page.
// Only the new-design companies (content/companies/<slug>.json) are included. One broken company file is skipped
// (and logged), so it cannot stop the whole page.

import { buildCompanyPage } from "../company-gen/build";
import { generatedSlugs, readContent } from "../company-gen/registry";
import type { CompanyContent } from "../company-gen/schema";
import { fmtDate } from "../company-gen/util";
import { factsOf, rawOf } from "@/shared/peers";
import type { CompareEntry, ComparePoint } from "./types";

export type { CompareEntry } from "./types";

const num = (v: number | null | undefined): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const lastOr0 = (a: number[]): number => (a.length > 0 ? a[a.length - 1] : 0);

const point = (p: { name: string; finding: string; evidence?: { value: string }[] }): ComparePoint => ({
  name: p.name,
  finding: p.finding,
  ...(p.evidence?.[0]?.value ? { value: p.evidence[0].value } : {}),
});

function entryOf(slug: string): CompareEntry | null {
  const content = readContent(slug) as CompanyContent;
  const page = buildCompanyPage(slug, content);
  const { ticker, shortName } = content.meta;

  // Amounts are shown in US dollars, so a company that reports in another currency is left out (same rule as the Valuation Lab).
  if (rawOf(ticker).incA[0]?.reportedCurrency !== "USD") return null;

  const facts = factsOf(ticker);
  const ph = page.profitHistory;
  const cushion = page.cashAndReturns.cushion;
  const multiples = page.valuation.history.multiples;
  const pe = multiples.find((m) => m.name === "P/E");

  return {
    slug,
    name: page.hero.name,
    shortName,
    ticker,
    sector: page.hero.sector,
    ...(page.hero.logo ? { logo: page.hero.logo } : {}),

    score: page.hero.score,
    scoreLabel: page.hero.scoreLabel,
    categories: page.scoreReasons.reasons.map((r) => {
      const grade = (r as unknown as { grade?: unknown }).grade;
      return { name: r.name, score: r.score ?? null, grade: typeof grade === "string" && grade !== "" ? grade : null };
    }),

    years: ph.years,
    periodEndIso: String(facts.fiscalYearEnd),
    periodEnd: fmtDate(facts.fiscalYearEnd),

    revenue: ph.revenue,
    grossProfit: ph.grossProfit,
    operatingIncome: ph.operatingIncome,
    netIncome: ph.netIncome,
    fcf: ph.fcf,

    cash: lastOr0(cushion.cash),
    debt: lastOr0(cushion.debt),
    currentAssets: cushion.currentAssets,
    currentLiabilities: cushion.currentLiabilities,

    marketCap: num(facts.marketCap),
    priceDate: fmtDate(String(facts.fetchedAt).slice(0, 10)),
    revenueLtm: num(facts.ttm.revenue),
    fcfLtm: num(facts.ttm.fcf),
    pe: num(pe?.now),
    peAvg: num(pe?.avg),

    mix: page.whereMoneyComes.products.map((p) => ({ name: p.name, share: p.share })),

    strengths: page.strengthsRisks.strengths.slice(0, 2).map(point),
    risks: page.strengthsRisks.risks.slice(0, 2).map(point),
  };
}

export function getCompareEntries(): CompareEntry[] {
  return generatedSlugs()
    .flatMap((slug) => {
      try {
        const entry = entryOf(slug);
        return entry ? [entry] : [];
      } catch (error) {
        console.warn(`Compare: skipped ${slug}: ${(error as Error).message}`);
        return [];
      }
    })
    .sort((x, y) => x.shortName.localeCompare(y.shortName));
}