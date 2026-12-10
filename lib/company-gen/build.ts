/* eslint-disable @typescript-eslint/no-explicit-any */
// The page generator.
//
//   buildCompanyPage(slug, content)  ->  CompanyPageData   (the shape in lib/company-next/types.ts, which does not change)
//
// Inputs:  data/raw/<TICKER>.json and data/computed/<TICKER>.json (from scripts/fetch-company-data.ts)
//          + content/companies/<slug>.json (words, ratings and numbers from filings)
//
// Order of work (each step can stop the build with a clear message):
//   1. check the content file, the template and the saved data (split guard, targets, dates)
//   2. work out every number from the saved data and from the one-time items
//   3. fair value (Scope's DCF) from the underlying free cash flow
//   4. revenue split data, small calculations ("calc"), Scope Score
//   5. fill every placeholder in the text, then put numbers that are calculated over anything typed in the content
//   6. check the finished page: all required keys, no repeated React keys, no NaN or leftover {{ }}
//
// Templates: "standard" and "energy" (see templates.ts). "energy" builds the same page. It adds a note to the scoring text.
//
// Optional content features (all off by default, so a page that does not use them is built exactly as before):
//   sections.whatChanged.growth.bars          4 to 8 quarters (the last ones, oldest first). A bar whose year-ago quarter is not in the
//                                             saved data needs a typed "yoy".
//   sections.whatChanged.metricList           the four cards of "What changed", in order. A name from: Revenue, Operating income,
//                                             Net income, Free cash flow, Operating margin (its note is in metricNotes), or a whole
//                                             card typed as an object {label, value, change, tone, series, note}.
//   options.analystTargets                    {low, high, avg}: price targets typed from another source, used instead of the saved data.
//   sections.valuation.field.max / .title     replace the computed top of the scale / add a title to the range chart.
//   sections.valuation.history.extraMultiples more rows for the multiples chart: [{name, now, avg}].
//   sections.valuation.field.hideRows         names of range rows to leave out, for example ["Own P/E history"].
//   sections.sourcesMethod.valuationNote      replaces the standard sentence under "How fair value is estimated".
//   sections.valuation.history.peBars        P/E at fiscal year ends typed from another source (for example ten years from a data site):
//                                             [{year, value}], oldest first, at least 5. The dashed line is the average of the last 5 bars,
//                                             and the "Own P/E history" row uses all bars (its mark is called "<n>-yr avg").
//   data.productsPeriod                       "latestQuarter" | "lastFiscalYear" | "previousFiscalYear": product shares are taken of that revenue
//                                             instead of the sum of the listed products (use it when a small line, for example "OEM and other", is not listed).
//   sections.valuation.noFair                 for a company with no fair value (free cash flow is negative). dcf.cases is still needed (it is not used).
//                                             Writing noFair while the fair value model can run (free cash flow is positive) stops the build.
//   sections.spotlight.chart.years (capex-vs-cash) a chart that gives its own years (and ocf, capex, left) keeps them, for example
//                                             "FY25" and "Last 12 months", instead of the five fiscal years.
//   dcf.startFcf "avg5y"                      the fair value model starts from the average yearly free cash flow of the saved fiscal years
//                                             instead of the last 12 months (for a company whose cash flow moves with commodity prices).
//                                             The average must be positive. One-time items do not change it, and options.altStart cannot be used with it.
//                                             Variables: val.fcfBase is the starting cash flow in both modes, val.fcfAvg is the average.
//                                             The texts of the valuation section are typed in the content file: write them for the mode that is used.
//   Template "energy": the growth the price needs (val.needed) uses the base case's later-year growth, terminal growth and discount rate
//                                             (val.impliedG2, val.impliedGt, val.impliedR, in percent) instead of the fixed 6% / 3% / 8%. Other templates are unchanged.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CompanyPageData } from "../company-next/types";
import { applyScore, type DisplayValues } from "../scope-score/apply";
import type { RawInputs } from "../scope-score/calculate";
import { dcfCases, impliedGrowthPct } from "../company-data/dcf";
import { money, pct1, pts, signed } from "../company-data/format";
import { peAtYearEnd } from "../company-data/peHistory";
import { cashAndReturnsNumbers, financialHighlightsMetrics, heroFacts, profitHistoryNumbers, roicText } from "../company-data/sections";
import { closingShared, formulas, formulasNote, scoreHowToRead, scoringIntro, valuationNote } from "@/shared/methodology";
import { factsOf, peerCaveat, peerCompany, peerMetrics, rawOf } from "@/shared/peers";
import { deepInterpolate, runCalc, type Vars } from "./expr";
import { assertShape, assertUniqueLabels, fcfGrowthRate, guardSplit, guardTargets, needV, scanFinal } from "./guards";
import { resolveOneTime } from "./oneTime";
import { validateContent, type CompanyContent } from "./schema";
import { assertTemplate, defaultSections, ENERGY_SCORING_NOTE, SCORING_NOTE } from "./templates";
import { daysBetween, deepMerge, fixed, fmtDate, lastOf, round1, round2, round3, sum } from "./util";

const SCORE_KEYS = [
  "roic", "cashConversion", "marginRange", "marketCap", "revenueTtm", "operatingMargin", "netMargin", "fcfMargin",
  "growthTtm", "growthForecast", "growthCagr", "topProductShare", "netDebtEbitda", "worstGrowth", "peVsAvg", "evEbitdaVsAvg", "fcfYield",
] as const;
// Microsoft has no analyst forecast in the saved data, and the Score spreads that weight. Everything else must exist.
const SCORE_OPTIONAL = ["growthForecast"];

function readComputed(slug: string, ticker: string): Record<string, number | null> {
  const file = path.join(process.cwd(), "data", "computed", `${ticker}.json`);
  if (!existsSync(file)) {
    throw new Error(`${slug}: data/computed/${ticker}.json does not exist. Run: npx tsx --env-file=.env.local scripts/fetch-company-data.ts ${ticker}`);
  }
  const j = JSON.parse(readFileSync(file, "utf8"));
  if (!j.computed) throw new Error(`${slug}: data/computed/${ticker}.json has no "computed" block. Re-run fetch-company-data.ts ${ticker}.`);
  return j.computed;
}

const minus = (v: number) => `${v < 0 ? "−" : ""}${fixed(Math.abs(v), 2)}`;
// Score display texts use the same half-up rounding as the {{ |1 }} placeholders, so one value reads the same everywhere on a page.
const p1 = (v: number) => `${v < 0 ? "−" : ""}${fixed(Math.abs(v), 1)}%`;
const sg = (v: number) => `${v >= 0 ? "+" : "−"}${fixed(Math.abs(v), 1)}%`;

function scoreDisplay(raw: Record<string, number | null>, firstFy: string, lastFy: string, top: { value: number; label: string }): DisplayValues {
  const v = (k: string) => raw[k] as number;
  const d: DisplayValues = {
    roic: { value: p1(v("roic")) },
    cashConversion: { value: p1(v("cashConversion")) },
    marginRange: { value: `${fixed(v("marginRange"), 1)} points` },
    marketCap: { value: money(v("marketCap")) },
    revenueTtm: { value: money(v("revenueTtm")) },
    operatingMargin: { value: p1(v("operatingMargin")) },
    netMargin: { value: p1(v("netMargin")) },
    fcfMargin: { value: p1(v("fcfMargin")) },
    growthTtm: { value: sg(v("growthTtm")), name: "Revenue growth, last 12 months" },
    growthForecast: { value: raw.growthForecast === null || raw.growthForecast === undefined ? "n/a" : `${sg(v("growthForecast"))} a year` },
    growthCagr: { value: `${sg(v("growthCagr"))} a year`, name: `Revenue growth a year, ${firstFy} to ${lastFy}` },
    topProductShare: { value: `${fixed(top.value, 1)}% (${top.label})` },
    netDebtEbitda: { value: minus(v("netDebtEbitda")) },
    worstGrowth: { value: sg(v("worstGrowth")) },
    peVsAvg: { value: `${fixed(v("peVsAvg"), 2)}×` },
    evEbitdaVsAvg: { value: `${fixed(v("evEbitdaVsAvg"), 2)}×` },
    fcfYield: { value: p1(v("fcfYield")) },
  };
  return d;
}

export function buildCompanyPage(slug: string, content: CompanyContent): CompanyPageData {
  validateContent(slug, content);
  assertTemplate(slug, content.meta.template);

  const fail = (m: string) => new Error(`${slug}: ${m}`);
  const need = <T>(v: T | null | undefined, what: string): T => needV(slug, v, what);
  const arr = (a: (number | null)[], what: string) => a.map((v) => need(v, what));
  const meta = content.meta;
  const sec = content.sections;
  const T = meta.ticker;
  const template = meta.template;

  /* ---------- 1. Saved data and its guards ---------- */
  const raw = rawOf(T);
  const facts = factsOf(T);
  guardSplit(slug, T, facts);
  const fetchedDay = String(raw.fetchedAt).slice(0, 10);
  if (Math.abs(daysBetween(meta.priceDate, fetchedDay)) > 5) {
    throw fail(`meta.priceDate (${meta.priceDate}) is more than 5 days from when data/raw/${T}.json was fetched (${fetchedDay}). Set priceDate to the date of the quote in that file, or re-run fetch-company-data.ts ${T}.`);
  }
  if (meta.updated < meta.priceDate) throw fail("meta.updated is earlier than meta.priceDate");

  const years = facts.years;
  const lastFy = lastOf(years);
  const firstFy = years[0];
  if (years.length < 5) throw fail(`only ${years.length} fiscal years in data/raw/${T}.json, the page needs 5`);
  const priceDateText = fmtDate(meta.priceDate);
  const updatedText = fmtDate(meta.updated);

  /* ---------- 2. Numbers from the saved data ---------- */
  const price = need(facts.price, "share price (quote)");
  const epsLtm = need(facts.ttm.eps, "last-12-month diluted EPS");
  if (!(epsLtm > 0)) throw fail("last-12-month EPS is not positive, so P/E has no meaning. This company needs a decision (a page without P/E).");
  const pe = price / epsLtm;
  const revLtm = need(facts.ttm.revenue, "last-12-month revenue");
  const opLtm = need(facts.ttm.operatingIncome, "last-12-month operating income");
  const niLtm = need(facts.ttm.netIncome, "last-12-month net income");
  const fcfRep = need(facts.ttm.fcf, "last-12-month free cash flow");
  const ttmGrowth = need(facts.ttm.growth, "last-12-month revenue growth");
  const marketCapB = need(facts.marketCap, "market cap");
  const opMarginLtm = (opLtm / revLtm) * 100;

  const quarterDates = facts.quarters.date;
  const oneT = resolveOneTime(slug, content.oneTimeItems ?? [], quarterDates.slice(-4), quarterDates);
  const epsUnder = epsLtm - oneT.ltm.epsSigned;
  if (!(epsUnder > 0)) throw fail("EPS without one-time items is not positive, so P/E without them has no meaning. Check oneTimeItems.");
  const peEx = price / epsUnder;
  const fcfUnder = fcfRep - oneT.ltm.fcfSigned;

  // P/E at fiscal year ends: from the saved data, unless sections.valuation.history.peBars types them from another source.
  // Typed bars: the dashed line (peAverage) is the average of the last 5 bars, and the "Own P/E history" row uses the average of all bars.
  const typedBars = sec.valuation?.history?.peBars;
  let peHistory: ReturnType<typeof peAtYearEnd>;
  let peAverage: number;
  let ownAvgPe: number;
  let ownAvgName: string;
  if (typedBars !== undefined) {
    if (!Array.isArray(typedBars) || typedBars.length < 5) throw fail("sections.valuation.history.peBars needs at least 5 bars, each {year, value}, oldest first");
    typedBars.forEach((p: any, i: number) => {
      if (typeof p?.year !== "string" || p.year.trim() === "" || typeof p.value !== "number" || !Number.isFinite(p.value) || !(p.value > 0)) {
        throw fail(`sections.valuation.history.peBars[${i}] needs year (text) and value (a positive number)`);
      }
    });
    peHistory = typedBars.map((p: any) => ({ year: p.year, value: p.value })) as ReturnType<typeof peAtYearEnd>;
    peAverage = round1(sum(typedBars.slice(-5).map((p: any) => p.value)) / 5);
    ownAvgPe = sum(typedBars.map((p: any) => p.value)) / typedBars.length;
    ownAvgName = `${typedBars.length}-yr avg`;
  } else {
    peHistory = peAtYearEnd(raw);
    if (peHistory.length === 0) throw fail(`no P/E history in data/raw/${T}.json (ratios)`);
    peAverage = round1(peHistory.reduce((s, p) => s + p.value, 0) / peHistory.length);
    ownAvgPe = peAverage;
    ownAvgName = "5-yr avg";
  }
  const gap = (v: number) => Math.round((1 - v / peAverage) * 100);

  // Annual series
  const revS = arr(facts.revenue, "annual revenue");
  const opS = arr(facts.operatingIncome, "annual operating income");
  const fcfS = arr(facts.fcf, "annual free cash flow");
  const ocfS = arr(facts.ocf, "annual operating cash flow");
  const capexS = arr(facts.capex, "annual capital spending");
  const opmS = arr(facts.operatingMargin, "annual operating margin");
  const niS = arr(facts.netIncome, "annual net income");
  const cagr = (a: number[], what: string) => {
    if (!(a[0] > 0 && lastOf(a) > 0)) throw fail(`${what} is not positive in the first or last year, so a yearly growth rate does not exist`);
    return round1(((lastOf(a) / a[0]) ** (1 / (a.length - 1)) - 1) * 100);
  };
  const upPct = (a: number[]) => Math.round((lastOf(a) / a[0] - 1) * 100);
  const revG = revS.slice(1).map((v, i) => (v / revS[i] - 1) * 100);
  const opmMin = Math.min(...opmS);
  const opmChange = lastOf(opmS) - opmS[0];

  // Quarters: oldest first, the last five
  const rev5 = arr(facts.quarters.revenue.slice(-5), "quarterly revenue");
  const ni5 = arr(facts.quarters.netIncome.slice(-5), "quarterly net income");
  const opm5 = arr(facts.quarters.operatingMargin.slice(-5), "quarterly operating margin");
  const op5 = rev5.map((r, i) => (r * opm5[i]) / 100);
  const yoy5 = facts.quarters.yoy.slice(-5);
  const fcf5 = arr(facts.fcfQuarters, "quarterly free cash flow");
  if (rev5.length < 5 || fcf5.length < 5) throw fail(`fewer than 5 quarters in data/raw/${T}.json`);

  const cashNums = cashAndReturnsNumbers(facts);
  const profitNums = profitHistoryNumbers(facts);
  const dividends5 = cashNums.dividends;
  const buybacks5 = cashNums.buybacks;
  const returned5 = sum(dividends5) + sum(buybacks5);
  const fcf5y = sum(cashNums.fcf);
  if (!(fcf5y > 0 && lastOf(fcfS) > 0)) throw fail("free cash flow is not positive over five years or in the last year, so the cash-returned shares cannot be written. This company needs a decision.");
  const returnedLast = lastOf(dividends5) + lastOf(buybacks5);

  /* ---------- 3. Balance sheet, fair value, targets ---------- */
  const bl = content.balanceLatest;
  const bal = bl
    ? { cashB: bl.cashB, debtB: bl.debtB, sharesB: bl.dilutedSharesB, asOf: fmtDate(bl.asOf) }
    : { cashB: need(lastOf(facts.cash), "cash"), debtB: need(lastOf(facts.debt), "debt"), sharesB: need(lastOf(facts.shares), "diluted shares"), asOf: fmtDate(facts.fiscalYearEnd) };
  // Where the fair value model starts: the last 12 months without one-time items (default), or the average of the saved fiscal years.
  const startMode = content.dcf.startFcf ?? "ttm";
  const fcfAvg = sum(fcfS) / fcfS.length;
  if (startMode === "avg5y") {
    if (!(fcfAvg > 0)) throw fail(`dcf.startFcf is "avg5y", but the average free cash flow of ${firstFy} to ${lastFy} is not positive (${fcfAvg.toFixed(1)}B), so the fair value model cannot start from it. Use "ttm", or write sections.valuation.noFair.`);
    if (content.options?.altStart) throw fail('options.altStart cannot be used together with dcf.startFcf "avg5y"');
  }
  const dcfInput = { fcf0: startMode === "avg5y" ? fcfAvg : fcfUnder, netCash: bal.cashB - bal.debtB, shares: bal.sharesB };
  const model = dcfCases(dcfInput, content.dcf.cases);
  // Writing noFair while the model can run would give a page with a fair value and no texts for it, so the build stops.
  if (model && sec.valuation?.noFair) {
    throw fail("sections.valuation.noFair is written, but the fair value model can run now (free cash flow without one-time items is positive). Remove noFair and write the fair value texts (valuation.title, implied ...), or check the free cash flow.");
  }
  // Targets come from the saved data, unless the content file types them from another source (options.analystTargets).
  // The same sanity checks (wrong price basis) apply to both.
  const typedTargets = content.options?.analystTargets;
  const targets = typedTargets
    ? guardTargets(slug, price, { target: [{ targetLow: typedTargets.low, targetHigh: typedTargets.high, targetConsensus: typedTargets.avg }] })
    : guardTargets(slug, price, raw as any);

  const ownEps = content.options?.ownPeBasis === "reported" ? epsLtm : epsUnder;
  const peValues = peHistory.map((p) => p.value);
  const ownLow = Math.round(Math.min(...peValues) * ownEps);
  const ownHigh = Math.round(Math.max(...peValues) * ownEps);
  const ownMark = Math.round(ownAvgPe * ownEps);
  const fieldMax = Math.ceil((Math.max(model?.fairValues[2] ?? 0, targets.high, ownHigh) * 1.1) / 100) * 100;

  const val: Record<string, any> = {
    fcfBase: dcfInput.fcf0, fcfAvg,
    targetLow: targets.low, targetHigh: targets.high, targetAvg: targets.avg,
    ownLow, ownHigh, ownMark, fieldMax,
  };
  const flags: Record<string, any> = {};
  let needed = 0;
  let fcfG = { value: 0, label: "" };
  if (model) {
    // The growth the price needs is worked out with the base case's later-year growth, terminal growth and discount rate for an energy page,
    // so it agrees with the base-case fair value. Every other page keeps the fixed 6% / 3% / 8% that its texts describe.
    const baseCase = content.dcf.cases[1];
    const impliedBase = template === "energy" ? { g2: baseCase.g2, gt: baseCase.gt, r: baseCase.r } : { g2: 0.06, gt: 0.03, r: 0.08 };
    Object.assign(val, { impliedG2: round1(impliedBase.g2 * 100), impliedGt: round1(impliedBase.gt * 100), impliedR: round1(impliedBase.r * 100) });
    needed = need(impliedGrowthPct(dcfInput, price, impliedBase), "implied growth (no growth up to 300% reaches the price)");
    if (content.options?.altStart === "lastFiscalYear") {
      const alt = { ...dcfInput, fcf0: lastOf(fcfS) };
      const altModel = dcfCases(alt, content.dcf.cases);
      const altNeeded = impliedGrowthPct(alt, price, impliedBase);
      if (!altModel || altNeeded === null) throw fail("options.altStart: the fair value model cannot run from the last fiscal year's free cash flow (it must be positive, and the price must be reachable)");
      Object.assign(val, { altFcf: lastOf(fcfS), altFair: altModel.fair, altNeeded });
    }
    fcfG = fcfGrowthRate(slug, fcfS, years);
    const premium = Math.round((price / model.fair - 1) * 100);
    Object.assign(val, {
      fair: model.fair, premium, premiumAbs: Math.abs(premium), terminalSharePct: model.terminalSharePct,
      bear: model.fairValues[0], bull: model.fairValues[2], needed, fcfGrowth: fcfG.value, fcfGrowthLabel: fcfG.label,
    });
    flags.aboveFair = price > model.fair;
    if (startMode === "ttm" && oneT.ltm.fcfSigned !== 0) {
      const rep = dcfCases({ ...dcfInput, fcf0: fcfRep }, content.dcf.cases);
      if (rep) val.reportedFair = rep.fair;
    }
  } else if (!sec.valuation?.noFair) {
    throw fail("the fair value model cannot run (free cash flow without one-time items is not positive), and sections.valuation.noFair is missing. Write noFair (title, text, points) for this company.");
  }

  /* ---------- 4. Variables for the text ---------- */
  const V: Vars = {
    co: { short: meta.shortName, kind: meta.kind, name: String(sec.hero?.name ?? meta.shortName), ticker: T },
    flags,
    price, priceDate: priceDateText, updated: updatedText, mcap: money(marketCapB), marketCapB,
    pe, peAvg: peAverage, peAvgAbout: Math.round(peAverage), peGapPct: Math.abs(gap(pe)), peDir: gap(pe) >= 0 ? "below" : "above",
    peEx, peExGapPct: Math.abs(gap(peEx)), peExDir: gap(peEx) >= 0 ? "below" : "above", epsLtm, epsUnder,
    revLtm, opLtm, niLtm, opMarginLtm, ttmGrowth,
    fcfRep, fcfUnder, fcfMarginRep: (fcfRep / revLtm) * 100, fcfMarginUnder: (fcfUnder / revLtm) * 100, fcfYield: (fcfUnder / marketCapB) * 100,
    fy: { first: firstFy, last: lastFy, prev: years[years.length - 2], list: years, endDate: fmtDate(facts.fiscalYearEnd) },
    a: {
      revCagr: cagr(revS, "annual revenue"), opCagr: cagr(opS, "annual operating income"), revUp: upPct(revS), opUp: upPct(opS),
      revG: revG.map(round1), revLast: lastOf(revS), revPrev: revS[revS.length - 2],
      opMarginFirst: opmS[0], opMarginLast: lastOf(opmS), opMarginChangeAbs: Math.abs(opmChange), opMarginDir: opmChange >= 0 ? "higher" : "lower",
      opMarginMin: opmMin, opMarginMax: Math.max(...opmS), opMarginLow: opmMin, opMarginLowYear: years[opmS.indexOf(opmMin)],
      fcfFirst: fcfS[0], fcfLast: lastOf(fcfS), fcfMarginLast: (lastOf(fcfS) / lastOf(revS)) * 100,
      // The margin of the year before the last one (for "down from X in FY25" when the last 12 months are compared with it).
      fcfMarginPrev: (fcfS[fcfS.length - 2] / revS[revS.length - 2]) * 100,
      ocfLast: lastOf(ocfS), capexFirst: capexS[0], capexLast: lastOf(capexS),
      // Yearly growth of operating cash flow over the saved years. Empty (so a text that uses it stops) if the first or last year is not positive.
      ocfCagr: ocfS[0] > 0 && lastOf(ocfS) > 0 ? round1(((lastOf(ocfS) / ocfS[0]) ** (1 / (ocfS.length - 1)) - 1) * 100) : null,
      capexMultiple: capexS[0] > 0 ? lastOf(capexS) / capexS[0] : null,
      fcfStartWord: fcfS[0] < 0 ? "went from below zero to" : "is now",
      niLast: lastOf(niS),
    },
    q: { rev: rev5, ni: ni5, op: op5, opm: opm5, yoy: yoy5, fcf: fcf5 },
    val,
    bal: { cashB: bal.cashB, debtB: bal.debtB, sharesB: bal.sharesB, netDebt: bal.debtB - bal.cashB, netCash: bal.cashB - bal.debtB, netCashFy: need(lastOf(facts.cash), "cash") - need(lastOf(facts.debt), "debt"), netDebtFy: need(lastOf(facts.debt), "debt") - need(lastOf(facts.cash), "cash"), asOf: bal.asOf },
    cash: {
      returned5, fcf5y, returned5Pct: Math.round((returned5 / fcf5y) * 100), returnedLast,
      returnedLastPct: Math.round((returnedLast / lastOf(fcfS)) * 100),
      payoutLast: (lastOf(dividends5) / lastOf(niS)) * 100, buybackMax: Math.max(...buybacks5), divLast: lastOf(dividends5), buyLast: lastOf(buybacks5),
    },
    cur: {
      ratio: cashNums.currentAssets / cashNums.currentLiabilities,
      netDebtMonths: ((bal.debtB - bal.cashB) / opLtm) * 12,
    },
    profit: {
      ...profitNums.returns,
      roicTail: profitNums.returns.roic >= profitNums.returns.roicFrom ? ", and returns have risen as profit grew" : ", though returns have eased",
    },
    dates: { qEnd: fmtDate(facts.latestQuarter), report: fmtDate(meta.latestReportDate), qName: meta.latestQuarterName },
    n: content.numbers ?? {},
    ot: oneT.byId,
  };
  const where = `${slug}.json`;
  const I = (x: any, p: string) => deepInterpolate(x, V, `${where} sections.${p}`);

  // Revenue split data (numbers, or placeholders that give numbers)
  const data = deepInterpolate(content.data, V, `${where} data`);
  const asNum = (x: any, what: string): number => {
    if (typeof x !== "number" || !Number.isFinite(x)) throw fail(`data.${what} must be a number`);
    return x;
  };
  const regTotal = sum(data.regions.map((r: any) => asNum(r.current, `regions "${r.name}".current`)));
  const withinPct = (a: number, b: number) => Math.abs(a / b - 1) <= 0.02;
  // data.regionsPeriod says which revenue the regions must add up to. Without it, any of the current periods is accepted.
  const periods: Record<string, [string, number][]> = {
    latestQuarter: [["the latest quarter", rev5[4]]],
    lastFiscalYear: [["the last fiscal year", lastOf(revS)]],
    previousFiscalYear: [["the fiscal year before the last", revS[revS.length - 2]]],
  };
  const wanted: [string, number][] = periods[data.regionsPeriod as string] ?? [["the latest quarter", rev5[4]], ["the last fiscal year", lastOf(revS)], ["the last 12 months", revLtm]];
  if (data.regionsPeriod !== undefined && !periods[data.regionsPeriod as string]) throw fail(`data.regionsPeriod must be one of ${Object.keys(periods).join(", ")}`);
  if (!wanted.some(([, r]) => withinPct(regTotal, r))) {
    throw fail(`data.regions add up to ${regTotal.toFixed(2)}B, which is not the revenue of ${wanted.map(([n, r]) => `${n} (${r.toFixed(2)}B)`).join(", ")}. Check the amounts and the period.`);
  }
  const regPriorOk = data.regions.every((r: any) => typeof r.prior === "number");
  const regPriorTotal = regPriorOk ? sum(data.regions.map((r: any) => r.prior)) : null;
  const regV = data.regions.map((r: any) => {
    const yoy = typeof r.yoy === "number" ? r.yoy : typeof r.prior === "number" ? (r.current / r.prior - 1) * 100 : null;
    if (yoy === null) throw fail(`data.regions "${r.name}" needs prior or yoy`);
    return { name: String(r.name), share: round1((r.current / regTotal) * 100), value: round2(r.current), yoy: round1(yoy), priorShare: regPriorTotal ? round1((r.prior / regPriorTotal) * 100) : null };
  });
  const prodSum = sum(data.products.map((r: any) => asNum(r.valueB, `products "${r.name}".valueB`)));
  // Shares are taken of the sum of the listed products, unless data.productsPeriod names the revenue to use (a line that is not listed stays out of the chart).
  if (data.productsPeriod !== undefined && !periods[data.productsPeriod as string]) throw fail(`data.productsPeriod must be one of ${Object.keys(periods).join(", ")}`);
  const prodTotal = data.productsPeriod === undefined ? prodSum : periods[data.productsPeriod as string][0][1];
  if (prodSum > prodTotal * 1.02) throw fail(`data.products add up to ${prodSum.toFixed(2)}B, which is more than the revenue ${prodTotal.toFixed(2)}B that the shares are taken of. Check the amounts and data.productsPeriod.`);
  const prodV = data.products.map((r: any) => {
    const yoy = typeof r.yoy === "number" ? r.yoy : typeof r.priorB === "number" ? (r.valueB / r.priorB - 1) * 100 : null;
    if (yoy === null) throw fail(`data.products "${r.name}" needs priorB or yoy`);
    return { name: String(r.name), share: round1((r.valueB / prodTotal) * 100), value: round2(r.valueB), yoy: round1(yoy), note: String(r.note) };
  });
  V.reg = regV;
  V.prod = prodV;

  runCalc(content.calc, V, where);

  /* ---------- Scope Score ---------- */
  const computed = readComputed(slug, T);
  const top = deepInterpolate(content.scoreInputs.topProductShare, V, `${where} scoreInputs.topProductShare`);
  if (typeof top.value !== "number") throw fail("scoreInputs.topProductShare.value must be a number");
  const scoreRaw: Record<string, number | null> = { ...computed, ...(content.scoreInputs.overrides ?? {}), topProductShare: top.value };
  const missingScore = SCORE_KEYS.filter((k) => !SCORE_OPTIONAL.includes(k) && (scoreRaw[k] === null || scoreRaw[k] === undefined || !Number.isFinite(scoreRaw[k] as number)));
  if (missingScore.length) throw fail(`Scope Score inputs missing in data/computed/${T}.json: ${missingScore.join(", ")}. Re-run fetch-company-data.ts ${T}, or give them in scoreInputs.overrides.`);
  const scored = applyScore(scoreRaw as RawInputs, scoreDisplay(scoreRaw, firstFy, lastFy, top));
  V.score = {
    total: scored.total,
    Quality: scored.reason["Quality"].score, Scale: scored.reason["Scale"].score, Profitability: scored.reason["Profitability"].score,
    RevenueGrowth: scored.reason["Revenue growth"].score, Risk: scored.reason["Risk"].score, Valuation: scored.reason["Valuation"].score,
  };
  V.si = scoreRaw;
  const cats = ["Quality", "Scale", "Profitability", "Revenue growth", "Risk", "Valuation"].map((n) => ({ n, s: scored.reason[n].score }));
  const best = cats.reduce((x, y) => (y.s > x.s ? y : x));
  const worst = cats.reduce((x, y) => (y.s < x.s ? y : x));
  Object.assign(V.score, { bestName: best.n.toLowerCase(), bestValue: best.s, worstName: worst.n.toLowerCase(), worstValue: worst.s });
  V.top = { label: top.label, value: top.value };

  /* ---------- 5. The sections ---------- */
  const D = defaultSections();
  const S = (name: string) => deepMerge(D[name] ?? {}, sec[name] ?? {});

  // Hero
  const h = I(sec.hero, "hero");
  const hero = {
    name: h.name, ticker: T, sector: h.sector, ...(h.logo ? { logo: h.logo } : {}), description: h.description,
    score: Number(scored.total.toFixed(1)), scoreLabel: scored.label, scoreHref: "#score",
    dataStatus: h.dataStatus ?? "live",
    facts: heroFacts(facts, { pe, peAvg: peAverage }, priceDateText, h.factsOver ?? {}),
    source: h.source,
  };

  // Summary
  const sm = I(sec.summary, "summary");
  let highlight: any;
  if (sm.highlight) {
    const hl = sm.highlight;
    if (hl.from === "regions" || hl.from === "products") {
      const items = hl.from === "regions" ? regV : prodV;
      const labels: string[] = hl.labels ?? items.map((x: any) => x.name);
      highlight = {
        eyebrow: hl.eyebrow, value: hl.value ?? `${Math.round(items[0].share)}%`, caption: hl.caption,
        segments: items.map((x: any, i: number) => ({ label: labels[i] ?? x.name, share: x.share })),
      };
    } else highlight = hl;
  }
  const summary = { title: sm.title, ...(sm.label ? { label: sm.label } : {}), text: sm.text, ...(highlight ? { highlight } : {}) };

  // Score reasons
  const sr = I(S("scoreReasons"), "scoreReasons");
  const reasons = (sr.reasons as any[]).map((r) => {
    const g = scored.reason[r.name];
    if (!g) throw fail(`scoreReasons.reasons: "${r.name}" is not a score category (Quality, Scale, Profitability, Revenue growth, Risk, Valuation)`);
    return { name: r.name, grade: g.grade, value: r.value, label: r.label, href: r.href, score: g.score, weight: g.weight };
  });
  if (reasons.length !== 6) throw fail("scoreReasons.reasons needs the 6 score categories");
  const scoreReasons = {
    title: sr.title ?? `Why the Scope Score is ${scored.total.toFixed(1)}`, takeaway: sr.takeaway, reasons,
    howToRead: scoreHowToRead(sr.howToReadExtra),
  };

  // What changed
  const wc = I(S("whatChanged"), "whatChanged");
  const chg = (a: number, b: number) => (a > 0 && b > 0 ? signed((a / b - 1) * 100) : money(a - b));
  const tone = (a: number, b: number): "positive" | "negative" => (a >= b ? "positive" : "negative");
  const note = (label: string) => {
    const n = wc.metricNotes?.[label];
    if (typeof n !== "string") throw fail(`sections.whatChanged.metricNotes."${label}" is missing`);
    return n;
  };
  const metricBuilders: Record<string, () => any> = {
    "Revenue": () => ({ label: "Revenue", value: money(rev5[4]), change: `${chg(rev5[4], rev5[0])} vs a year ago`, tone: tone(rev5[4], rev5[0]), series: rev5.map(round1), note: note("Revenue") }),
    "Operating income": () => ({ label: "Operating income", value: money(op5[4]), change: `${chg(op5[4], op5[0])} vs a year ago`, tone: tone(op5[4], op5[0]), series: op5.map(round1), note: note("Operating income") }),
    "Net income": () => ({ label: "Net income", value: money(ni5[4]), change: `${chg(ni5[4], ni5[0])} vs a year ago`, tone: tone(ni5[4], ni5[0]), series: ni5.map(round1), note: note("Net income") }),
    "Free cash flow": () => ({ label: "Free cash flow", value: money(fcf5[4]), change: `${chg(fcf5[4], fcf5[0])} vs a year ago`, tone: tone(fcf5[4], fcf5[0]), series: fcf5.map(round1), note: note("Free cash flow") }),
    "Operating margin": () => ({ label: "Operating margin", value: pct1(opm5[4]), change: `${pts(opm5[4] - opm5[0])} vs a year ago`, tone: tone(opm5[4], opm5[0]), series: opm5.map(round1), note: note("Operating margin") }),
  };
  const metricList: any[] = Array.isArray(wc.metricList) ? wc.metricList : ["Revenue", "Operating income", "Net income", "Free cash flow"];
  const metrics = metricList.map((m, i) => {
    if (typeof m === "string") {
      const make = metricBuilders[m];
      if (!make) throw fail(`sections.whatChanged.metricList[${i}]: "${m}" is not a known card (${Object.keys(metricBuilders).join(", ")}). Type the whole card as an object (label, value, change, tone, series, note) instead.`);
      return make();
    }
    for (const k of ["label", "value", "change", "tone", "series", "note"]) {
      if (m?.[k] === undefined) throw fail(`sections.whatChanged.metricList[${i}].${k} is missing`);
    }
    return m;
  });
  if (metrics.length < 3 || metrics.length > 6) throw fail("sections.whatChanged.metricList needs 3 to 6 cards (4 is the usual number)");

  const barSpec = wc.growth?.bars as any[];
  const quartersSaved = facts.quarters.revenue.length;
  if (!Array.isArray(barSpec) || barSpec.length < 4 || barSpec.length > 8 || barSpec.length > quartersSaved) {
    throw fail(`sections.whatChanged.growth.bars needs 4 to 8 items (the last quarters, oldest first, with quarter and fy labels), and data/raw/${T}.json has ${quartersSaved} quarters`);
  }
  const revBars = arr(facts.quarters.revenue.slice(-barSpec.length), "quarterly revenue");
  const yoyBars = facts.quarters.yoy.slice(-barSpec.length);
  const bars = barSpec.map((b, i) => {
    const y = yoyBars[i] ?? (typeof b.yoy === "number" ? b.yoy : null);
    if (y === null) throw fail(`sections.whatChanged.growth.bars[${i}] needs "yoy": the saved data has no quarter a year before it (or use fewer, later quarters)`);
    return { quarter: b.quarter, fy: b.fy, value: round3(revBars[i]), yoy: round1(y) };
  });
  const y3 = need(yoy5[3], "revenue growth of the quarter before the latest");
  const y4 = need(yoy5[4], "revenue growth of the latest quarter");
  const whatChanged = {
    title: wc.title, lead: wc.lead, metrics,
    growth: { bars, verdictLabel: wc.growth.verdictLabel, before: `${round1(y3)}%`, after: `${round1(y4)}%`, verdict: wc.growth.verdict, watch: wc.growth.watch },
    estimates: wc.estimates, good: wc.good, watch: wc.watch, source: wc.source,
  };

  // Signals to watch
  const sg2 = I(S("signalsToWatch"), "signalsToWatch");
  const signalsToWatch = { title: sg2.title, lead: sg2.lead, labels: sg2.labels, next: sg2.next, howToRead: sg2.howToRead, signals: sg2.signals, source: sg2.source };

  // Where the money comes from
  const wm = I(S("whereMoneyComes"), "whereMoneyComes");
  const whereMoneyComes = {
    ...wm,
    products: prodV,
    regions: { ...wm.regions, items: regV.map((r: any) => ({ name: r.name, share: r.share, value: r.value, yoy: r.yoy })) },
  };

  // Financial highlights
  const fh = I(S("financialHighlights"), "financialHighlights");
  const financialHighlights = {
    title: fh.title, lead: fh.lead, labels: fh.labels, years,
    metrics: financialHighlightsMetrics(facts, fh.notes ?? {}),
    howToRead: fh.howToRead, source: fh.source,
  };

  // Valuation
  const va = I(S("valuation"), "valuation");
  const rows: any[] = [];
  if (model) rows.push({ name: "Cash flow (DCF)", low: model.fairValues[0], high: model.fairValues[2], mark: model.fair, markName: "Base" });
  rows.push({ name: "Own P/E history", low: ownLow, high: ownHigh, mark: ownMark, markName: ownAvgName });
  rows.push({ name: "Analyst targets", low: targets.low, high: targets.high, mark: targets.avg, markName: "Average" });
  const hiddenRows: string[] = Array.isArray(va.field?.hideRows) ? va.field.hideRows : [];
  const shownRows = rows.filter((r) => !hiddenRows.includes(r.name));
  const multiples: any[] = [{ name: "P/E", now: round1(pe), avg: peAverage }];
  if (oneT.ltm.count > 0) {
    if (typeof va.history?.exName !== "string") throw fail("there are one-time items in the last 12 months, so sections.valuation.history.exName is needed (the name of the P/E row without them)");
    multiples.push({ name: va.history.exName, now: round1(peEx), avg: peAverage });
  }
  // More multiples typed from another source (for example EV/EBITDA): the rows are added after the P/E rows.
  for (const m of (va.history?.extraMultiples ?? []) as any[]) {
    if (typeof m?.name !== "string" || typeof m.now !== "number" || !Number.isFinite(m.now) || typeof m.avg !== "number" || !Number.isFinite(m.avg)) {
      throw fail("sections.valuation.history.extraMultiples: every item needs name (text) and now and avg (numbers)");
    }
    multiples.push({ name: m.name, now: m.now, avg: m.avg, ...(typeof m.peers === "number" ? { peers: m.peers } : {}) });
  }
  const valuation: any = {
    title: va.title, lead: va.lead, labels: va.labels, price, priceDate: priceDateText, fair: model ? model.fair : null,
    ...(model ? {} : { noFair: va.noFair }),
    field: {
      max: typeof va.field.max === "number" ? va.field.max : fieldMax,
      ...(typeof va.field.title === "string" ? { title: va.field.title } : {}),
      howToRead: va.field.howToRead, rows: shownRows,
    },
    history: {
      title: va.history.title, years: [...peHistory, { year: "Now", value: round1(pe) }], peAverage, averagePeriod: "5-year",
      peSubtitle: va.history.peSubtitle, peHowToRead: va.history.peHowToRead, multiples, multiplesHowToRead: va.history.multiplesHowToRead,
    },
    source: va.source,
  };
  if (model) {
    valuation.implied = {
      title: va.implied.title, needed, actual: fcfG.value, actualLabel: fcfG.label, text: va.implied.text,
      cases: model.casesLabels, assumptions: model.assumptions, fairValues: model.fairValues, note: va.implied.note,
    };
  }

  // Profit history
  const ph = I(S("profitHistory"), "profitHistory");
  const profitHistory = {
    title: ph.title, lead: ph.lead, labels: ph.labels, years: profitNums.years,
    revenue: profitNums.revenue, grossProfit: profitNums.grossProfit, operatingIncome: profitNums.operatingIncome, netIncome: profitNums.netIncome, fcf: profitNums.fcf,
    growth: { title: ph.growth.title, howToRead: ph.growth.howToRead, note: ph.growth.note },
    margins: { title: ph.margins.title, howToRead: ph.margins.howToRead },
    returns: {
      title: ph.returns.title, roic: profitNums.returns.roic, roicFrom: profitNums.returns.roicFrom, roicFromYear: profitNums.returns.roicFromYear, wacc: 8,
      text: ph.returns.text ?? roicText(meta.shortName, profitNums.returns, ph.returns.why), note: ph.returns.note,
    },
    tableTitle: ph.tableTitle, source: ph.source,
  };

  // Cash and returns
  const cr = I(S("cashAndReturns"), "cashAndReturns");
  const cashAndReturns = {
    companyName: cr.companyName ?? meta.shortName, title: cr.title, lead: cr.lead, labels: cr.labels,
    years: cashNums.years, fcf: cashNums.fcf, dividends: cashNums.dividends, buybacks: cashNums.buybacks,
    returned: cr.returned,
    how: { title: cr.how.title, shares: cashNums.shares, sharesTitle: cr.how.sharesTitle, stats: cr.how.stats },
    cushion: {
      title: cr.cushion.title, cash: cashNums.cash, debt: cashNums.debt, equity: cashNums.equity,
      currentAssets: cashNums.currentAssets, currentLiabilities: cashNums.currentLiabilities,
      currentRatioNote: cr.cushion.currentRatioNote, howToRead: cr.cushion.howToRead,
    },
    source: cr.source,
  };

  // Strengths and risks, Moat and ecosystem: words and ratings from the content file
  const strengthsRisks = I(S("strengthsRisks"), "strengthsRisks");
  const moatEcosystem = I(S("moatEcosystem"), "moatEcosystem");

  // Competitors: numbers of the companies with data come from the saved API data
  // A rival can be written as "peer" (its numbers must exist) or "peerIfAvailable" (numbers are used when data/raw has them,
  // otherwise the rival is described in words only, with its chartNote). Content can use {{peers.count}} to follow that.
  const hasPeerData = (t: string) => {
    try {
      peerMetrics(t);
      return true;
    } catch {
      return false;
    }
  };
  const rawRivals: any[] = sec.competitors?.companies ?? [];
  V.peers = { count: rawRivals.filter((c) => c.kind !== "self" && (c.peer ?? c.peerIfAvailable) && hasPeerData(c.peer ?? c.peerIfAvailable)).length };
  const cp = I(S("competitors"), "competitors");
  const companies = (cp.companies as any[]).map((c) => {
    if (c.peer) {
      const { peer, ...rest } = c;
      return peerCompany(peer, rest);
    }
    if (c.peerIfAvailable) {
      const { peerIfAvailable, name, ticker, chartNote, ...rest } = c;
      if (hasPeerData(peerIfAvailable)) return peerCompany(peerIfAvailable, rest);
      return { ...rest, name, ticker: ticker ?? peerIfAvailable, ...(chartNote ? { chartNote } : {}) };
    }
    return c;
  });
  if (!Array.isArray(cp.caveatTickers) || cp.caveatTickers.length === 0) throw fail("sections.competitors.caveatTickers is needed (the tickers that have numbers in the charts, own company first)");
  const competitors: any = {
    title: cp.title, lead: cp.lead, labels: cp.labels, overviewTitle: cp.overviewTitle, overviewIntro: cp.overviewIntro,
    ...(cp.shares ? { shares: cp.shares } : {}),
    companies, compareTitle: cp.compareTitle, compareIntro: cp.compareIntro, compareHowToRead: cp.compareHowToRead,
    caveat: peerCaveat((cp.caveatTickers as string[]).filter((t) => t === T || hasPeerData(t)), cp.caveatExtra),
    valuationTitle: cp.valuationTitle, valuationIntro: cp.valuationIntro, valuationHowToRead: cp.valuationHowToRead, source: cp.source,
  };

  // Sources and method
  const sx = I(S("sourcesMethod"), "sourcesMethod");
  const tn = I(content.traceNotes ?? {}, "traceNotes");
  const tail = (x?: string) => (x ? `, ${x}` : "");
  const traces = [
    {
      metric: "Operating margin, last 12 months", value: pct1(opMarginLtm),
      steps: [
        `Form 10-K for ${lastFy} (year ended ${fmtDate(facts.fiscalYearEnd)}) and quarterly reports through ${meta.latestQuarterName} (quarter ended ${fmtDate(facts.latestQuarter)})`,
        `Operating income ${money(opLtm)} and revenue ${money(revLtm)} over the last four quarters`,
        `${opLtm.toFixed(1)} ÷ ${revLtm.toFixed(1)} × 100`,
        `${pct1(opMarginLtm)} operating margin${tail(tn.opMargin)}`,
        "Profitability score (40% of that category) and the competitor comparison",
      ],
    },
    {
      metric: "Free cash flow, last 12 months", value: money(fcfRep),
      steps: [
        `Cash flow statements in the ${lastFy} Form 10-K and the quarterly reports`,
        "Operating cash flow minus purchases of property and equipment, added over the last four quarters",
        "Operating cash flow − capital spending",
        `${money(fcfRep)} free cash flow${tail(tn.fcf)}`,
        startMode === "avg5y"
          ? "Profitability and Valuation scores. The fair value model starts from the average yearly free cash flow of the fiscal years instead"
          : "Profitability and Valuation scores, and the starting cash flow of the fair value model",
      ],
    },
    {
      metric: "P/E ratio", value: `${pe.toFixed(1)}×`,
      steps: [
        `Closing share price on ${priceDateText} from market data, and earnings per share from ${meta.shortName}’s filings`,
        `Share price $${price.toFixed(2)} and diluted earnings per share $${epsLtm.toFixed(2)} over the last four quarters`,
        `${price.toFixed(2)} ÷ ${epsLtm.toFixed(2)}`,
        `${pe.toFixed(1)}× P/E${tail(tn.pe)}`,
        "Valuation score (35% of that category), the Valuation section and Strengths and risks",
      ],
    },
  ];
  const fOver = I(content.formulaOverrides ?? {}, "formulaOverrides");
  const dcfStartText =
    startMode === "avg5y"
      ? `the average yearly free cash flow of ${firstFy} to ${lastFy} (a Scope estimate, because this company’s cash flow moves with commodity prices)`
      : "the last 12 months";
  const methods =
    sx.methods ??
    (model
      ? [
          { name: "Discounted cash flow", what: `Estimates value per share from future free cash flow under three stated cases, starting from ${dcfStartText}. This sets the fair value ($${model.fair} in the base case).`, limit: `The result moves a lot when assumptions change, and about ${model.terminalSharePct}% of the value comes from after year 10.` },
          { name: "Historical multiples", what: `Compares today’s P/E with ${meta.shortName}’s own range over the last five fiscal year ends.`, limit: "The past may not repeat if the business has changed." },
          { name: "Analyst price targets", what: `Shows the range and average of published targets from analysts who follow ${meta.shortName}.`, limit: "Targets are opinions, usually for 12 months ahead, and they often follow the share price." },
        ]
      : (() => {
          throw fail("sections.sourcesMethod.methods is needed when there is no fair value");
        })());
  const daysLater = daysBetween(facts.latestQuarter, meta.latestReportDate);
  const scoringNote = [SCORING_NOTE, template === "energy" ? ENERGY_SCORING_NOTE : null, content.scoringNoteExtra ? I(content.scoringNoteExtra, "scoringNoteExtra") : null]
    .filter(Boolean)
    .join(" ");
  const sourcesMethod = {
    title: sx.title, lead: sx.lead, labels: sx.labels, traceTitle: sx.traceTitle, traceIntro: sx.traceIntro, traces,
    sourcesTitle: sx.sourcesTitle, sourcesIntro: sx.sourcesIntro, sources: sx.sources, documents: sx.documents,
    formulasTitle: sx.formulasTitle, formulasIntro: sx.formulasIntro, formulas: formulas(fOver), formulasNote,
    scoringTitle: sx.scoringTitle, scoringIntro, categories: scored.categories,
    scoringNote,
    valuationTitle: sx.valuationTitle, valuationIntro: sx.valuationIntro, methods, valuationNote: typeof sx.valuationNote === "string" ? sx.valuationNote : valuationNote,
    freshnessTitle: sx.freshnessTitle, freshnessIntro: sx.freshnessIntro,
    timeline: [
      { date: fmtDate(facts.latestQuarter), label: "Latest reporting period ends" },
      { date: fmtDate(meta.latestReportDate), label: `Source date: reported ${daysLater} days later` },
      { date: updatedText, label: "Last updated by Scope" },
    ],
    freshness: sx.freshness, source: sx.source,
  };

  // Bottom line and closing
  const bl2 = I(S("bottomLine"), "bottomLine");
  const bottomLine = {
    title: bl2.title, lead: bl2.lead, score: hero.score, scoreLabel: hero.scoreLabel, scoreHref: "#score",
    ...(bl2.scoreSummary ? { scoreSummary: bl2.scoreSummary } : {}), items: bl2.items, note: bl2.note,
  };
  const cl = I(S("closing"), "closing");
  const closing = { title: cl.title, ...(cl.lead ? { lead: cl.lead } : {}), companies: cl.companies, ...closingShared };

  // Spotlight (optional)
  let spotlight: any;
  if (sec.spotlight) {
    const sp = I(S("spotlight"), "spotlight");
    const ch = sp.chart;
    let chart = ch;
    if (ch.kind === "capex-vs-cash") {
      chart = Array.isArray(ch.years) ? ch : { ...ch, years, ocf: ocfS.map(round1), capex: capexS.map(round1) };
    } else if (ch.kind === "stacked-share") {
      chart = {
        ...ch,
        rows: (ch.rows as any[]).map((r) => {
          const c = r.costs;
          if (!c || !Array.isArray(c.parts) || c.parts.length !== ch.legend.length) throw fail(`spotlight.chart.rows "${r.label}": costs.parts needs one number per legend entry (${ch.legend.length})`);
          const parts: number[] = c.parts.map((p: any) => asNum(p, `spotlight row "${r.label}" part`));
          if (c.adjust) {
            parts[c.adjust.from] -= c.adjust.amount;
            parts[c.adjust.to] += c.adjust.amount;
          }
          const rev = asNum(c.revenue, `spotlight row "${r.label}" revenue`);
          return { label: r.label, ...(r.tag ? { tag: r.tag } : {}), values: parts.map((p) => round1((p / rev) * 100)) };
        }),
      };
    }
    spotlight = { ...sp, chart };
  }

  /* ---------- 6. Assemble and check ---------- */
  const page = {
    hero, summary, scoreReasons, ...(spotlight ? { spotlight } : {}), whatChanged, signalsToWatch, whereMoneyComes, financialHighlights,
    valuation, profitHistory, cashAndReturns, strengthsRisks, moatEcosystem, competitors, sourcesMethod, bottomLine, closing,
  };
  assertShape(slug, page);
  assertUniqueLabels(slug, page);
  scanFinal(slug, page);
  return page as unknown as CompanyPageData;
}