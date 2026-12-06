/* eslint-disable @typescript-eslint/no-explicit-any */
// One place that looks at one company and answers: does it build, what is still open, is the data out of date?
// Used by scripts/build-all.ts, scripts/status.ts and scripts/seed-company.ts, so the three always agree.
// It reads files only. It does not write anything and does not touch the database.
//
// "Out of date" means: data/raw/<TICKER>.json holds a quarter that ENDS after meta.latestReportDate.
// The page was written from an earlier report, but the numbers (which come from data/raw) already include the newer quarter,
// so the text and the numbers no longer describe the same period. We compare dates, not quarter names,
// so fiscal years that end in January or September need no special case.
import type { CompanyPageData } from "../company-next/types";
import { factsOf } from "@/shared/peers";
import { buildCompanyPage } from "./build";
import { readContent } from "./registry";
import { daysBetween, isIsoDate } from "./util";

export type CompanyAudit = {
  slug: string;
  ticker: string | null;
  /** null = the build was not run (build: false), true/false = result. */
  buildOk: boolean | null;
  error: string | null;
  score: number | null;
  scoreLabel: string | null;
  fair: number | null;
  /** Number of texts in the content file that still hold the word TODO (the "_todo" list is not counted). */
  todoCount: number;
  /** Number of texts in the content file that say "to confirm". */
  toConfirmCount: number;
  latestReportDate: string | null;
  priceDate: string | null;
  /** Days from meta.priceDate to today. */
  priceAgeDays: number | null;
  /** End date of the newest quarter in data/raw. */
  latestQuarterRaw: string | null;
  /** true = out of date, false = fine, null = could not be checked (see staleNote). */
  stale: boolean | null;
  staleNote: string | null;
  page?: CompanyPageData;
};

/** The first line of an error, plus the second line when the first one only introduces a list. */
export function shortError(message: string, full = false): string {
  if (full) return message;
  const lines = message.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return "unknown error";
  let first = lines[0];
  let used = 1;
  if (first.endsWith(":") && lines.length > 1) {
    first += " " + lines[1].replace(/^-\s*/, "");
    used = 2;
  }
  return lines.length > used ? `${first} (+${lines.length - used} more lines)` : first;
}

function countTexts(content: any): { todo: number; confirm: number } {
  let todo = 0;
  let confirm = 0;
  const walk = (v: any) => {
    if (typeof v === "string") {
      if (/\bTODO\b/.test(v)) todo++;
      if (/to confirm/i.test(v)) confirm++;
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k]);
  };
  if (content && typeof content === "object") {
    for (const k of Object.keys(content)) if (k !== "_todo") walk(content[k]);
  }
  return { todo, confirm };
}

/** Throws when data/raw/<TICKER>.json does not exist. Callers catch it. */
export function stalenessOf(ticker: string, latestReportDate: string): { latestQuarter: string; stale: boolean } {
  const latestQuarter = factsOf(ticker).latestQuarter;
  return { latestQuarter, stale: latestQuarter > latestReportDate };
}

export function inspectCompany(slug: string, opts: { build?: boolean; keepPage?: boolean } = {}): CompanyAudit {
  const out: CompanyAudit = {
    slug, ticker: null, buildOk: null, error: null, score: null, scoreLabel: null, fair: null,
    todoCount: 0, toConfirmCount: 0, latestReportDate: null, priceDate: null, priceAgeDays: null,
    latestQuarterRaw: null, stale: null, staleNote: null,
  };

  let content: any;
  try {
    content = readContent(slug);
  } catch (e) {
    out.buildOk = false;
    out.error = (e as Error).message;
    out.staleNote = "content file could not be read";
    return out;
  }

  const meta = content?.meta ?? {};
  out.ticker = typeof meta.ticker === "string" ? meta.ticker : null;
  out.latestReportDate = isIsoDate(meta.latestReportDate) ? meta.latestReportDate : null;
  out.priceDate = isIsoDate(meta.priceDate) ? meta.priceDate : null;
  if (out.priceDate) out.priceAgeDays = daysBetween(out.priceDate, new Date().toISOString().slice(0, 10));

  const counts = countTexts(content);
  out.todoCount = counts.todo;
  out.toConfirmCount = counts.confirm;

  if (!out.ticker) out.staleNote = "meta.ticker is missing";
  else if (!out.latestReportDate) out.staleNote = "meta.latestReportDate is missing or not a date";
  else {
    try {
      const s = stalenessOf(out.ticker, out.latestReportDate);
      out.latestQuarterRaw = s.latestQuarter;
      out.stale = s.stale;
    } catch (e) {
      out.staleNote = shortError((e as Error).message);
    }
  }

  if (opts.build === false) return out;

  try {
    const page: any = buildCompanyPage(slug, content);
    out.buildOk = true;
    out.score = page.hero.score;
    out.scoreLabel = page.hero.scoreLabel;
    out.fair = page.valuation.fair ?? null;
    if (opts.keepPage) out.page = page as CompanyPageData;
  } catch (e) {
    out.buildOk = false;
    out.error = (e as Error).message;
  }
  return out;
}