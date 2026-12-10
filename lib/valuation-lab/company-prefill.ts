// Values that fill the Valuation Lab when a company is picked. Server only (reads files).
// Uses the same saved data and the same rules as lib/company-gen/build.ts, so the Lab matches the company page.

import { buildCompanyPage } from "../company-gen/build";
import { resolveOneTime } from "../company-gen/oneTime";
import { generatedSlugs, readContent } from "../company-gen/registry";
import type { CompanyContent } from "../company-gen/schema";
import { factsOf, rawOf } from "@/shared/peers";
import type { ScenarioForm, ScenarioFormSet } from "./analysis-form";
import { INITIAL_FORM, type FormState } from "./form";

export interface CompanyPreset {
  slug: string;
  name: string;
  priceDate: string;
  balanceDate: string;
  quarterEnd: string;
  /** false when the company page shows no fair value, so no DCF is filled in. */
  hasDcf: boolean;
  /** Past free cash flow growth, as shown on the company page. */
  pastGrowth: { value: number; label: string } | null;
  form: FormState;
  /** Bear, base and bull cases of the company page. null when there is no DCF. */
  scenarios: ScenarioFormSet | null;
}

const text = (v: number, digits = 3) => String(+v.toFixed(digits));

function presetOf(slug: string): CompanyPreset | null {
  const content = readContent(slug) as CompanyContent;
  const page = buildCompanyPage(slug, content);
  const { meta } = content;

  // The price is in US dollars, so statements in another currency cannot be mixed with it.
  const reported = rawOf(meta.ticker).incA[0]?.reportedCurrency;
  if (reported !== "USD") return null;

  const facts = factsOf(meta.ticker);
  const { price } = facts;
  const { eps, revenue, fcf } = facts.ttm;
  const latest = content.balanceLatest;
  const cash = latest ? latest.cashB : facts.cash[facts.cash.length - 1];
  const debt = latest ? latest.debtB : facts.debt[facts.debt.length - 1];
  const shares = latest ? latest.dilutedSharesB : facts.shares[facts.shares.length - 1];
  if (price === null || eps === null || revenue === null || fcf === null || cash === null || debt === null || shares === null) {
    return null;
  }

  const quarterDates = facts.quarters.date;
  const oneTime = resolveOneTime(slug, content.oneTimeItems ?? [], quarterDates.slice(-4), quarterDates);

  const balanceDate = latest ? latest.asOf : facts.fiscalYearEnd;
  const hasDcf = page.valuation.fair !== null;

  // Same rule as the company page (dcf.startFcf): the last 12 months without one-time items, or the average of the saved fiscal years.
  const averageStart = content.dcf?.startFcf === "avg5y";
  let startingFcff: number | null = fcf - oneTime.ltm.fcfSigned;
  if (averageStart) {
    const annual = facts.fcf;
    startingFcff = annual.length > 0 && annual.every((v) => v !== null) ? (annual as number[]).reduce((a, b) => a + b, 0) / annual.length : null;
    if (hasDcf && startingFcff === null) return null;
  }
  const sourceNote = averageStart
    ? `Scope company data. Amounts and shares in billions. Balance sheet ${balanceDate}. Starting free cash flow is the average of the last ${facts.years.length} fiscal years (a Scope estimate), as on the company page.`
    : `Scope company data. Amounts and shares in billions. Balance sheet ${balanceDate}.`;

  let form: FormState = {
    ...INITIAL_FORM,
    companyName: meta.shortName,
    ticker: meta.ticker,
    currency: "USD",
    sharePrice: text(price, 2),
    priceDate: meta.priceDate,
    sourceNote,
    eps: text(eps, 2),
    epsPeriod: "ttm",
    revenue: text(revenue),
    revenuePeriod: "ttm",
    sharesOutstanding: text(shares),
    sharesMeasure: "diluted",
    fcffPeriod: "ttm",
    cash: text(cash),
    debt: text(debt),
    otherClaims: "0",
    dilutedShares: text(shares),
  };

  const percent = (v: number) => text(v * 100, 2);
  const scenarioOf = (c: CompanyContent["dcf"]["cases"][number]): ScenarioForm => ({
    growth: percent(c.g1),
    growthLater: percent(c.g2),
    discountRate: percent(c.r),
    terminalGrowth: percent(c.gt),
  });
  const [bear, base, bull] = content.dcf?.cases ?? [];
  const scenarios: ScenarioFormSet | null = hasDcf
    ? { bear: scenarioOf(bear), base: scenarioOf(base), bull: scenarioOf(bull) }
    : null;

  if (hasDcf) {
    form = {
      ...form,
      startingFcff: text(startingFcff as number),
      forecastYears: "10",
      growthRates: Array.from({ length: 10 }, (_, i) => percent(i < 5 ? base.g1 : base.g2)),
      discountRate: percent(base.r),
      terminalGrowth: percent(base.gt),
    };
  }

  const implied = page.valuation.implied;
  const pastGrowth = implied ? { value: implied.actual, label: implied.actualLabel } : null;

  return { slug, name: meta.shortName, priceDate: meta.priceDate, balanceDate, quarterEnd: facts.latestQuarter, hasDcf, pastGrowth, form, scenarios };
}

/** One broken company file is skipped (and logged), so it cannot stop the whole page. */
export function companyPresets(): CompanyPreset[] {
  return generatedSlugs()
    .flatMap((slug) => {
      try {
        const preset = presetOf(slug);
        return preset ? [preset] : [];
      } catch (error) {
        console.warn(`Valuation Lab: skipped ${slug}: ${(error as Error).message}`);
        return [];
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}