/* eslint-disable @typescript-eslint/no-explicit-any */
// The shape of content/companies/<slug>.json, and the checks on it.
// Page sections follow the shapes in lib/company-next/types.ts (which this system does not change). In the content file
// you write only what a person or an AI must decide: words, ratings and numbers that come from filings.
// Everything that can be calculated from data/raw is calculated, and any key you write for it is replaced.
import type { DcfCase } from "../company-data/dcf";
import { isIsoDate } from "./util";
import type { OneTimeItem } from "./oneTime";

export type CompanyContent = {
  meta: {
    ticker: string;
    /** Used in standard sentences: "What gives <shortName> an edge". */
    shortName: string;
    /** Used in "weights are Scope's own judgement for a <kind> company". */
    kind: string;
    template: string;
    /** Date of the share price in data/raw, ISO. */
    priceDate: string;
    /** Date the page was last checked by a person or AI, ISO. */
    updated: string;
    /** For example "Q3 2026". */
    latestQuarterName: string;
    /** When the company published that quarter, ISO. */
    latestReportDate: string;
  };
  options?: {
    /** "underlying" (default) uses EPS without one-time items for the P/E-history range. "reported" uses reported EPS. */
    ownPeBasis?: "underlying" | "reported";
    /** "lastFiscalYear" also runs the fair value model from the last fiscal year's free cash flow (vars val.altFcf, val.altFair, val.altNeeded). */
    altStart?: "lastFiscalYear";
    /** Analyst price targets typed from another source (a press report or a data site), used instead of the ones in data/raw.
     *  Say where they come from in sections.valuation.source. The same checks for a wrong price basis apply. */
    analystTargets?: { low: number; high: number; avg: number };
  };
  /** Named constants from filings (guidance, buybacks, costs ...). Use them in text as {{n.NAME}}. */
  numbers?: Record<string, number>;
  oneTimeItems?: OneTimeItem[];
  /** Balance sheet and shares newer than the saved annual data. Without it the latest annual balance sheet is used. */
  balanceLatest?: { asOf: string; cashB: number; debtB: number; dilutedSharesB: number; source: string };
  /** Revenue split data. Shares and growth are calculated. Values may be placeholders. */
  data: {
    regions: { name: string; current: number | string; prior?: number | string; yoy?: number }[];
    products: { name: string; valueB: number | string; priorB?: number | string; yoy?: number; note: string }[];
    /** Which revenue the regions must add up to (default: the latest quarter, the last fiscal year or the last 12 months). */
    regionsPeriod?: "latestQuarter" | "lastFiscalYear" | "previousFiscalYear";
    /** Which revenue the product shares are taken of. Without it the shares are of the sum of the listed products. */
    productsPeriod?: "latestQuarter" | "lastFiscalYear" | "previousFiscalYear";
  };
  /** Small calculations used in text as {{c.NAME}}. Run in order. */
  calc?: Record<string, string>;
  scoreInputs: { topProductShare: { value: number | string; label: string }; overrides?: Record<string, number> };
  dcf: {
    cases: [DcfCase, DcfCase, DcfCase];
    /**
     * Which free cash flow the fair value model starts from.
     *   "ttm"   (default) the last 12 months, without one-time items.
     *   "avg5y" the average of the saved fiscal years (five in data/raw), for a company whose cash flow moves with commodity
     *           prices. It is a Scope estimate. One-time items do not change it. It cannot be combined with options.altStart.
     * Texts that say "in the last 12 months" next to the starting cash flow must be written for the mode that is used.
     */
    startFcf?: "ttm" | "avg5y";
  };
  /** Standard formula notes that differ for this company. */
  formulaOverrides?: Record<string, string | { formula?: string; note?: string }>;
  /** Extra clause added to step 4 of the three traces in Sources and method. */
  traceNotes?: { opMargin?: string; fcf?: string; pe?: string };
  scoringNoteExtra?: string;
  sections: Record<string, any>;
};

const SECTIONS = [
  "hero", "summary", "scoreReasons", "whatChanged", "signalsToWatch", "whereMoneyComes", "financialHighlights", "valuation",
  "profitHistory", "cashAndReturns", "strengthsRisks", "moatEcosystem", "competitors", "sourcesMethod", "bottomLine", "closing",
];

export function validateContent(slug: string, c: any): asserts c is CompanyContent {
  const file = `content/companies/${slug}.json`;
  const errs: string[] = [];
  const str = (path: string, v: unknown) => {
    if (typeof v !== "string" || v.trim() === "" || /\bTODO\b/.test(v)) errs.push(`${path} must be filled in (it is empty or still TODO)`);
  };
  if (!c || typeof c !== "object") throw new Error(`${file} is empty or not an object`);
  const m = c.meta ?? {};
  for (const k of ["ticker", "shortName", "kind", "template", "latestQuarterName"]) str(`meta.${k}`, m[k]);
  for (const k of ["priceDate", "updated", "latestReportDate"]) if (!isIsoDate(m[k])) errs.push(`meta.${k} must be a date like 2026-11-27`);
  if (typeof m.ticker === "string" && m.ticker !== m.ticker.toUpperCase()) errs.push("meta.ticker must be upper case");

  if (!c.sections || typeof c.sections !== "object") errs.push("sections is missing");
  else for (const s of SECTIONS) if (!c.sections[s] || typeof c.sections[s] !== "object") errs.push(`sections.${s} is missing`);

  const d = c.data ?? {};
  if (!Array.isArray(d.regions) || d.regions.length < 2) errs.push("data.regions needs at least 2 regions (name, current, prior or yoy)");
  if (!Array.isArray(d.products) || d.products.length < 1) errs.push("data.products needs at least 1 product (name, valueB, prior or yoy, note)");

  const cases = c.dcf?.cases;
  if (!Array.isArray(cases) || cases.length !== 3) errs.push("dcf.cases needs exactly 3 cases: bear, base, bull");
  else {
    cases.forEach((k: any, i: number) => {
      for (const key of ["g1", "g2", "gt", "r"]) if (typeof k?.[key] !== "number") errs.push(`dcf.cases[${i}].${key} must be a number (0.08 means 8%)`);
    });
  }
  const sf = c.dcf?.startFcf;
  if (sf !== undefined && sf !== "ttm" && sf !== "avg5y") errs.push('dcf.startFcf must be "ttm" or "avg5y"');
  const t = c.scoreInputs?.topProductShare;
  if (!t || (typeof t.value !== "number" && typeof t.value !== "string") || typeof t.label !== "string") {
    errs.push("scoreInputs.topProductShare needs value and label (it is not in the API data)");
  }
  const b = c.balanceLatest;
  if (b !== undefined) {
    if (!isIsoDate(b.asOf)) errs.push("balanceLatest.asOf must be a date like 2026-09-30");
    for (const k of ["cashB", "debtB", "dilutedSharesB"]) if (typeof b[k] !== "number") errs.push(`balanceLatest.${k} must be a number`);
    str("balanceLatest.source", b.source);
  }
  const at = c.options?.analystTargets;
  if (at !== undefined) {
    for (const k of ["low", "high", "avg"]) if (typeof at?.[k] !== "number" || !Number.isFinite(at[k])) errs.push(`options.analystTargets.${k} must be a number`);
    if (typeof at?.low === "number" && typeof at?.high === "number" && typeof at?.avg === "number" && !(at.low <= at.avg && at.avg <= at.high)) {
      errs.push("options.analystTargets must satisfy low <= avg <= high");
    }
  }
  if (errs.length) throw new Error(`${file} has problems:\n  - ${errs.join("\n  - ")}`);
}