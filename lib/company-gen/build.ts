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
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CompanyPageData } from "../company-next/types";
import { applyScore, type DisplayValues } from "../scope-score/apply";
import type { RawInputs } from "../scope-score/calculate";
import { dcfCases, impliedGrowthPct } from "../company-data/dcf";
import { money, pct1, signed } from "../company-data/format";
import { peAtYearEnd } from "../company-data/peHistory";
import { cashAndReturnsNumbers, financialHighlightsMetrics, heroFacts, profitHistoryNumbers, roicText } from "../company-data/sections";
import { closingShared, formulas, formulasNote, scoreHowToRead, scoringIntro, valuationNote } from "@/shared/methodology";
import { factsOf, peerCaveat, peerCompany, rawOf } from "@/shared/peers";
import { deepInterpolate, runCalc, type Vars } from "./expr";
import { assertShape, assertUniqueLabels, fcfGrowthRate, guardSplit, guardTargets, needV, scanFinal } from "./guards";
import { resolveOneTime } from "./oneTime";
import { validateContent, type CompanyContent } from "./schema";
import { assertTemplate, defaultSections, SCORING_NOTE } from "./templates";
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

  const peHistory = peAtYearEnd(raw);
  if (peHistory.length === 0) throw fail(`no P/E history in data/raw/${T}.json (ratios)`);
  const peAverage = round1(peHistory.reduce((s, p) => s + p.value, 0) / peHistory.length);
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
  const dcfInput = { fcf0: fcfUnder, netCash: bal.cashB - bal.debtB, shares: bal.sharesB };
  const model = dcfCases(dcfInput, content.dcf.cases);
  const targets = guardTargets(slug, price, raw as any);

  const ownEps = content.options?.ownPeBasis === "reported" ? epsLtm : epsUnder;
  const peValues = peHistory.map((p) => p.value);
  const ownLow = Math.round(Math.min(...peValues) * ownEps);
  const ownHigh = Math.round(Math.max(...peValues) * ownEps);
  const ownMark = Math.round(peAverage * ownEps);
  const fieldMax = Math.ceil((Math.max(model?.fairValues[2] ?? 0, targets.high, ownHigh) * 1.1) / 100) * 100;

  const val: Record<string, any> = {
    fcfBase: fcfUnder,
    targetLow: targets.low, targetHigh: targets.high, targetAvg: targets.avg,
    ownLow, ownHigh, ownMark, fieldMax,
  };
  const flags: Record<string, any> = {};
  let needed = 0;
  let fcfG = { value: 0, label: "" };
  if (model) {
    const impliedBase = { g2: 0.06, gt: 0.03, r: 0.08 };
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
    if (oneT.ltm.fcfSigned !== 0) {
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
      fcfFirst: fcfS[0], fcfLast: lastOf(fcfS), fcfMarginLast: (lastOf(fcfS) / lastOf(revS)) * 100, ocfLast: lastOf(ocfS), capexFirst: capexS[0], capexLast: lastOf(capexS),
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
  const prodTotal = sum(data.products.map((r: any) => asNum(r.valueB, `products "${r.name}".valueB`)));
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
  const metrics = [
    { label: "Revenue", value: money(rev5[4]), change: `${chg(rev5[4], rev5[0])} vs a year ago`, tone: tone(rev5[4], rev5[0]), series: rev5.map(round1), note: note("Revenue") },
    { label: "Operating income", value: money(op5[4]), change: `${chg(op5[4], op5[0])} vs a year ago`, tone: tone(op5[4], op5[0]), series: op5.map(round1), note: note("Operating income") },
    { label: "Net income", value: money(ni5[4]), change: `${chg(ni5[4], ni5[0])} vs a year ago`, tone: tone(ni5[4], ni5[0]), series: ni5.map(round1), note: note("Net income") },
    { label: "Free cash flow", value: money(fcf5[4]), change: `${chg(fcf5[4], fcf5[0])} vs a year ago`, tone: tone(fcf5[4], fcf5[0]), series: fcf5.map(round1), note: note("Free cash flow") },
  ];
  const barSpec = wc.growth?.bars as any[];
  if (!Array.isArray(barSpec) || (barSpec.length !== 4 && barSpec.length !== 5)) throw fail("sections.whatChanged.growth.bars needs 4 or 5 items (the last 4 or 5 quarters, oldest first, with quarter and fy labels)");
  const off = 5 - barSpec.length;
  const bars = barSpec.map((b, i) => {
    const k = i + off;
    const y = yoy5[k] ?? (typeof b.yoy === "number" ? b.yoy : null);
    if (y === null) throw fail(`sections.whatChanged.growth.bars[${i}] needs "yoy": the saved data has no quarter a year before it (or use only the last 4 quarters)`);
    return { quarter: b.quarter, fy: b.fy, value: round3(rev5[k]), yoy: round1(y) };
  });
  const y3 = need(yoy5[3], "revenue growth of the quarter before the latest");
  const y4 = need(yoy5[4], "revenue growth of the latest quarter");
  const whatChanged = {
    title: wc.title, lead: wc.lead, metrics,
    growth: { bars, verdictLabel: wc.growth.verdictLabel, before: `${round1(y3)}%`, after: `${round1(y4)}%`, verdict: wc.growth.verdict, watch: wc.growth.watch },
    estimates: wc.estimates, good: wc.good, watch: wc.watch, source: wc.source,
  };

  // Signals to watch
  const sg = I(S("signalsToWatch"), "signalsToWatch");
  const signalsToWatch = { title: sg.title, lead: sg.lead, labels: sg.labels, next: sg.next, howToRead: sg.howToRead, signals: sg.signals, source: sg.source };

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
  rows.push({ name: "Own P/E history", low: ownLow, high: ownHigh, mark: ownMark, markName: "5-yr avg" });
  rows.push({ name: "Analyst targets", low: targets.low, high: targets.high, mark: targets.avg, markName: "Average" });
  const multiples: any[] = [{ name: "P/E", now: round1(pe), avg: peAverage }];
  if (oneT.ltm.count > 0) {
    if (typeof va.history?.exName !== "string") throw fail("there are one-time items in the last 12 months, so sections.valuation.history.exName is needed (the name of the P/E row without them)");
    multiples.push({ name: va.history.exName, now: round1(peEx), avg: peAverage });
  }
  const valuation: any = {
    title: va.title, lead: va.lead, labels: va.labels, price, priceDate: priceDateText, fair: model ? model.fair : null,
    ...(model ? {} : { noFair: va.noFair }),
    field: { max: fieldMax, howToRead: va.field.howToRead, rows },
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
  const cp = I(S("competitors"), "competitors");
  const companies = (cp.companies as any[]).map((c) => {
    if (c.peer) {
      const { peer, ...rest } = c;
      return peerCompany(peer, rest);
    }
    return c;
  });
  if (!Array.isArray(cp.caveatTickers) || cp.caveatTickers.length === 0) throw fail("sections.competitors.caveatTickers is needed (the tickers that have numbers in the charts, own company first)");
  const competitors: any = {
    title: cp.title, lead: cp.lead, labels: cp.labels, overviewTitle: cp.overviewTitle, overviewIntro: cp.overviewIntro,
    ...(cp.shares ? { shares: cp.shares } : {}),
    companies, compareTitle: cp.compareTitle, compareIntro: cp.compareIntro, compareHowToRead: cp.compareHowToRead,
    caveat: peerCaveat(cp.caveatTickers, cp.caveatExtra),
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
        "Profitability and Valuation scores, and the starting cash flow of the fair value model",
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
  const methods =
    sx.methods ??
    (model
      ? [
          { name: "Discounted cash flow", what: `Estimates value per share from future free cash flow under three stated cases, starting from the last 12 months. This sets the fair value ($${model.fair} in the base case).`, limit: `The result moves a lot when assumptions change, and about ${model.terminalSharePct}% of the value comes from after year 10.` },
          { name: "Historical multiples", what: `Compares today’s P/E with ${meta.shortName}’s own range over the last five fiscal year ends.`, limit: "The past may not repeat if the business has changed." },
          { name: "Analyst price targets", what: `Shows the range and average of published targets from analysts who follow ${meta.shortName}.`, limit: "Targets are opinions, usually for 12 months ahead, and they often follow the share price." },
        ]
      : (() => {
          throw fail("sections.sourcesMethod.methods is needed when there is no fair value");
        })());
  const daysLater = daysBetween(facts.latestQuarter, meta.latestReportDate);
  const sourcesMethod = {
    title: sx.title, lead: sx.lead, labels: sx.labels, traceTitle: sx.traceTitle, traceIntro: sx.traceIntro, traces,
    sourcesTitle: sx.sourcesTitle, sourcesIntro: sx.sourcesIntro, sources: sx.sources, documents: sx.documents,
    formulasTitle: sx.formulasTitle, formulasIntro: sx.formulasIntro, formulas: formulas(fOver), formulasNote,
    scoringTitle: sx.scoringTitle, scoringIntro, categories: scored.categories,
    scoringNote: content.scoringNoteExtra ? `${SCORING_NOTE} ${I(content.scoringNoteExtra, "scoringNoteExtra")}` : SCORING_NOTE,
    valuationTitle: sx.valuationTitle, valuationIntro: sx.valuationIntro, methods, valuationNote,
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
      chart = { ...ch, years, ocf: ocfS.map(round1), capex: capexS.map(round1) };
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