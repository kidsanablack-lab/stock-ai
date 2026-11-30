import type {
  CompanyPageData,
  CompanyHeroData,
  CompanySummaryData,
  ScoreReasonsData,
  WhatChangedData,
  SignalsToWatchData,
  WhereMoneyComesData,
  FinancialHighlightsData,
  ValuationData,
  ProfitHistoryData,
  CashAndReturnsData,
  StrengthsRisksData,
  MoatEcosystemData,
  CompetitorsData,
  SourcesMethodData,
  BottomLineData,
  ClosingPanelData,
  SpotlightData,
} from "./types";
import { applyScore } from "../scope-score/apply";
import { netflixScore } from "../scope-score/inputs";
import rawNflx from "../../data/raw/NFLX.json";
import { buildFacts, type RawFmp } from "../company-data/facts";
import { dcfCases, impliedGrowthPct, type DcfCase } from "../company-data/dcf";
import { money, pct1, signed } from "../company-data/format";
import { peAtYearEnd } from "../company-data/peHistory";
import { cashAndReturnsNumbers, financialHighlightsMetrics, heroFacts, profitHistoryNumbers, roicText } from "../company-data/sections";
import { closingShared, formulas, formulasNote, scoreHowToRead, scoringIntro, valuationNote } from "@/shared/methodology";
import { peerCaveat, peerCompany } from "@/shared/peers";

// Scope Score: numbers come from lib/scope-score (inputs.ts + config.ts).
const scored = applyScore(netflixScore.raw, netflixScore.display);

// Numbers from filings come from the saved API data (data/raw/NFLX.json), not from typing.
// Update them by running: npx tsx --env-file=.env.local scripts/fetch-company-data.ts NFLX
const facts = buildFacts(rawNflx as unknown as RawFmp);
const cashNums = cashAndReturnsNumbers(facts);
const profitNums = profitHistoryNumbers(facts);

// A missing number must stop the build with a clear message. A silent 0 or an invented value is worse.
function need<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v))) {
    throw new Error(`netflix.ts: ${what} is missing. Check data/raw/NFLX.json (re-run fetch-company-data.ts NFLX).`);
  }
  return v;
}
const lastOf = <T,>(a: T[]) => a[a.length - 1];
const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const round3 = (v: number) => Math.round(v * 1000) / 1000;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

// The score inputs can be null in the type, so read the ones the text needs through need().
const scoreRaw = {
  cashConversion: need(netflixScore.raw.cashConversion, "score input cashConversion"),
  marginRange: need(netflixScore.raw.marginRange, "score input marginRange"),
  netDebtEbitda: need(netflixScore.raw.netDebtEbitda, "score input netDebtEbitda"),
  netMargin: need(netflixScore.raw.netMargin, "score input netMargin"),
  fcfMargin: need(netflixScore.raw.fcfMargin, "score input fcfMargin"),
  fcfYield: need(netflixScore.raw.fcfYield, "score input fcfYield"),
  peVsAvg: need(netflixScore.raw.peVsAvg, "score input peVsAvg"),
  topProductShare: need(netflixScore.raw.topProductShare, "score input topProductShare"),
};

// Meta, Apple and others have no stock split in the saved data. Netflix split its stock 10-for-1 on Nov 14, 2025.
// Check: diluted EPS x diluted shares must be close to net income in every saved year. If it is not, the saved data
// mixes numbers from before and after the split, and per-share figures on the page would be wrong.
facts.years.forEach((y, i) => {
  const e = facts.eps[i];
  const s = facts.shares[i];
  const n = facts.netIncome[i];
  if (e === null || s === null || n === null || n === 0) throw new Error(`netflix.ts: EPS, shares or net income is missing for ${y}.`);
  if (Math.abs((e * s) / n - 1) > 0.1) {
    throw new Error(`netflix.ts: ${y} EPS x diluted shares does not match net income. The saved data may mix pre-split and post-split numbers (10-for-1 split on Nov 14, 2025). Re-run fetch-company-data.ts NFLX.`);
  }
});

// Dates. PRICE_DATE is the date of the share price in data/raw/NFLX.json. To confirm: check the quote's date after the fetch.
const PRICE_DATE = "Nov 27, 2026";
const UPDATED = "Nov 28, 2026";

// ---- One-time items that Netflix itself discloses ----
// Q1 2026: $2.8B termination fee for the abandoned Warner Bros. deal, booked in "interest and other income" (below operating income).
// Tax rate of that quarter: provision $1.264B / income before tax $6.547B = 19.3% (Q1 2026 Form 10-Q). The fee's cash was also received in Q1.
const TERMINATION_FEE = 2.8; // $B, before tax
const TAX_RATE_Q1_2026 = 0.193;
const DILUTED_SHARES_Q1_2026 = 4.298; // billions
const feeAfterTax = TERMINATION_FEE * (1 - TAX_RATE_Q1_2026); // about $2.26B, Scope estimate
const feeEps = feeAfterTax / DILUTED_SHARES_Q1_2026; // about $0.53 per share, Scope estimate
// Q3 2025: $619M one-time expense for a dispute with Brazilian tax authorities, booked in cost of revenues (covers 2022 to Q3 2025).
const BRAZIL_Q3_2025 = 0.619; // $B

// ---- Q3 2026 and guidance, from Netflix's Q3 2026 shareholder letter (Oct 20, 2026) ----
const DILUTED_SHARES_Q3 = 4.195; // billions, Q3 2026 weighted average
const DILUTED_SHARES_Q3_2025 = 4.34; // billions
const CASH_AND_SECURITIES_SEP30 = 8.22; // $B: cash $8.194B + short-term investments $0.029B
const DEBT_SEP30 = 15.13; // $B: short-term debt $2.475B + long-term debt $12.658B
const BUYBACK_Q3 = 4.797; // $B
const BUYBACK_SHARES_Q3 = 0.0639; // billions of shares (63.9 million)
const BUYBACK_9M_2026 = 10.78; // $B, nine months to Sep 30, 2026
const BUYBACK_LEFT = 22.3; // $B left under authorizations
const ADS_2025 = 1.5; // $B, "over $1.5B" (Netflix, Jan 2026); 2.5 times 2024
const ADS_2026 = 2.7; // $B, forecast in Oct 2026 (was about $3B)
const REV_2026 = 51.1; // $B, forecast
const OPM_2026 = 31.5; // %, forecast
const FCF_2026 = 12.0; // $B, forecast (includes the after-tax termination fee)
const Q4_REV = 13.442; // $B, forecast
const Q4_OPM = 26.0; // %, forecast, includes about 1.2 points from the headcount reductions
const VIEW_HOURS_H1_2026 = 97; // billions of hours, up 2% on a year earlier

// ---- Market numbers, all from the saved data ----
const priceNow = need(facts.price, "share price");
const epsLtm = need(facts.ttm.eps, "last-12-month diluted EPS");
const pe = priceNow / epsLtm;
const peNowText = pe.toFixed(1);
const epsUnderlying = epsLtm - feeEps; // without the termination fee
const peExFee = round1(priceNow / epsUnderlying);
const mcap = money(facts.marketCap); // "$250.2B"
const revLtm = need(facts.ttm.revenue, "last-12-month revenue");
const opLtm = need(facts.ttm.operatingIncome, "last-12-month operating income");
const niLtm = need(facts.ttm.netIncome, "last-12-month net income");
const opMarginLtm = (opLtm / revLtm) * 100;
const fcfLtmReported = need(facts.ttm.fcf, "last-12-month free cash flow");
const fcfLtm = fcfLtmReported - feeAfterTax; // underlying, without the after-tax fee. Scope estimate.

// P/E at each fiscal year end, read from the saved API data (shared helper), and its average.
const peHistory = peAtYearEnd(rawNflx as unknown as RawFmp);
if (peHistory.length === 0) throw new Error("netflix.ts: no P/E history in data/raw/NFLX.json");
const peAverage = round1(peHistory.reduce((s, p) => s + p.value, 0) / peHistory.length);
const peAvgAbout = Math.round(peAverage);
const peVsAvgPct = Math.round((1 - pe / peAverage) * 100); // positive = below its own average
const peExVsAvgPct = Math.round((1 - peExFee / peAverage) * 100);

// ---- Recent quarters, from the saved data (oldest first: Q3 2025, Q4 2025, Q1 2026, Q2 2026, Q3 2026) ----
const last5 = <T,>(a: T[]) => a.slice(-5);
const rev5 = last5(facts.quarters.revenue).map((v) => need(v, "quarterly revenue"));
const ni5 = last5(facts.quarters.netIncome).map((v) => need(v, "quarterly net income"));
const opm5 = last5(facts.quarters.operatingMargin).map((v) => need(v, "quarterly operating margin"));
const op5 = rev5.map((r, i) => (r * opm5[i]) / 100);
const yoy5 = last5(facts.quarters.yoy);
const fcf5 = facts.fcfQuarters.map((v) => need(v, "quarterly free cash flow"));
if (rev5.length < 5 || fcf5.length < 5) throw new Error("netflix.ts: fewer than 5 quarters in data/raw/NFLX.json");
const yoyLast = need(yoy5[4], "revenue growth of the latest quarter");
const yoyYearAgo = need(yoy5[1], "revenue growth of Q4 2025");
const nineMonthFcf = sum(fcf5.slice(2));
const q4FcfImplied = FCF_2026 - nineMonthFcf;
const q4GrowthGuide = (Q4_REV / rev5[1] - 1) * 100;
// Q3 2025 without the one-time Brazil expense, and growth against that cleaner base.
const opQ3Clean = op5[0] + BRAZIL_Q3_2025;
const opMarginQ3Clean = (opQ3Clean / rev5[0]) * 100;
const opGrowthClean = (op5[4] / opQ3Clean - 1) * 100;

// ---- Fair value: Scope's discounted cash flow model (lib/company-data/dcf.ts) ----
// Net debt and shares are from the Sep 30, 2026 balance sheet and Q3 2026 results, which are newer than the saved annual data.
// Debt is short-term plus long-term debt. Leases and content obligations are not deducted (content cash is already inside free cash flow).
// The starting cash flow EXCLUDES the after-tax termination fee, because it will not repeat. Scope estimate.
const dcfInput = {
  fcf0: fcfLtm,
  netCash: CASH_AND_SECURITIES_SEP30 - DEBT_SEP30,
  shares: DILUTED_SHARES_Q3,
};
const netflixCases: [DcfCase, DcfCase, DcfCase] = [
  { g1: 0.04, g2: 0.03, gt: 0.025, r: 0.09 }, // Bear
  { g1: 0.12, g2: 0.07, gt: 0.03, r: 0.08 }, // Base: about the revenue growth Netflix guides, with margin gains
  { g1: 0.18, g2: 0.1, gt: 0.035, r: 0.08 }, // Bull
];
const model = need(dcfCases(dcfInput, netflixCases), "fair value model (free cash flow must be positive)");
const reportedModel = need(dcfCases({ ...dcfInput, fcf0: fcfLtmReported }, netflixCases), "fair value model from reported free cash flow");
// The "growth the price needs" uses the same fixed years 6-10 (6%), terminal (3%) and discount rate (8%) on every page.
const impliedBase = { g2: 0.06, gt: 0.03, r: 0.08 };
const neededGrowth = need(impliedGrowthPct(dcfInput, priceNow, impliedBase), "implied growth");
const fair = model.fair;
const premium = Math.round((priceNow / fair - 1) * 100);
const aboveFair = priceNow > fair;

const fcfSeries = facts.fcf.map((v) => need(v, "annual free cash flow"));
const ocfSeries = facts.ocf.map((v) => need(v, "annual operating cash flow"));
const capexSeries = facts.capex.map((v) => need(v, "annual capital spending"));
const cagr = (a: number[]) => round1(((a[a.length - 1] / a[0]) ** (1 / (a.length - 1)) - 1) * 100);
// Free cash flow was below zero in the first saved year, so a five-year growth rate does not exist. Use the last three years.
const fcfLast3 = fcfSeries.slice(-3);
if (!fcfLast3.every((v) => v > 0)) throw new Error("netflix.ts: free cash flow is not positive in the last three years, so its growth rate cannot be worked out.");
const fcfGrowth = cagr(fcfLast3);
const fcfGrowthLabel = `${facts.years[facts.years.length - 3]} to ${lastOf(facts.years)}`;

// Analyst targets come from the saved data, so they are always the same ones the page was built with.
const targetRow = (((rawNflx as unknown as RawFmp).target ?? [])[0] ?? {}) as Record<string, unknown>;
const target = (k: string) => need(typeof targetRow[k] === "number" ? (targetRow[k] as number) : null, `analyst price target ${k}`);
const targetLow = Math.round(target("targetLow"));
const targetHigh = Math.round(target("targetHigh"));
const targetAvg = Math.round(target("targetConsensus"));
if (targetHigh > priceNow * 6) {
  throw new Error(`netflix.ts: the analyst target high ($${targetHigh}) is far above the share price ($${priceNow}). The targets may be from before the 10-for-1 split.`);
}

// What the stock's own P/E history says per share: the lowest, average and highest year-end P/E times last-12-month EPS without the fee.
const peValues = peHistory.map((p) => p.value);
const ownLow = Math.round(Math.min(...peValues) * epsUnderlying);
const ownHigh = Math.round(Math.max(...peValues) * epsUnderlying);
const ownMark = Math.round(peAverage * epsUnderlying);
const fieldMax = Math.ceil((Math.max(model.fairValues[2], targetHigh, ownHigh) * 1.1) / 100) * 100;

const marketCapB = need(facts.marketCap, "market cap");
const fcfYieldReported = (fcfLtmReported / marketCapB) * 100;
const fcfYield = (fcfLtm / marketCapB) * 100;
const fcfMarginNow = (fcfLtmReported / revLtm) * 100;
const fcfMarginUnderlying = (fcfLtm / revLtm) * 100;
const fcfMarginPrev = need(lastOf(facts.fcfMargin), "last fiscal year free cash flow margin");
const lastFy = lastOf(facts.years); // "FY25"
const firstFy = facts.years[0];
const netDebtSep30 = DEBT_SEP30 - CASH_AND_SECURITIES_SEP30; // positive = net debt

// Growth since the first of the five years, from the saved data.
const revSeries = facts.revenue.map((v) => need(v, "annual revenue"));
const opSeries = facts.operatingIncome.map((v) => need(v, "annual operating income"));
const upPct = (a: number[]) => Math.round((a[a.length - 1] / a[0] - 1) * 100);
const opMarginSeries = facts.operatingMargin.map((v) => need(v, "annual operating margin"));
const opMarginChange = lastOf(opMarginSeries) - opMarginSeries[0];
const opMarginLowIdx = opMarginSeries.indexOf(Math.min(...opMarginSeries));
const revGrowth = revSeries.slice(1).map((v, i) => (v / revSeries[i] - 1) * 100); // growth of FY22..FY25
if (revGrowth.length !== 4) throw new Error("netflix.ts: the growth text expects five fiscal years of data.");
const fg = (i: number) => `${round1(revGrowth[i]).toFixed(1)}%`;

// Five-year cash returned versus earned, from the saved data. Netflix pays no dividend.
const dividends5 = cashNums.dividends;
const buybacks5 = cashNums.buybacks;
const returned5 = sum(dividends5) + sum(buybacks5);
const fcf5y = sum(cashNums.fcf);
const returnedLastYear = lastOf(dividends5) + lastOf(buybacks5);
const returnedLastYearPct = Math.round((returnedLastYear / lastOf(fcfSeries)) * 100);
const avgPriceQ3Buyback = BUYBACK_Q3 / BUYBACK_SHARES_Q3;

// ---- Revenue by region, Q3 2026 and Q3 2025 ($B, from the Q3 2026 shareholder letter) ----
const REGION_NAMES = {
  ucan: "United States & Canada",
  emea: "Europe, Middle East & Africa",
  latam: "Latin America",
  apac: "Asia-Pacific",
} as const;
type RegionKey = keyof typeof REGION_NAMES;
const REGION_KEYS = Object.keys(REGION_NAMES) as RegionKey[];
const REGIONS_Q3_26: Record<RegionKey, number> = { ucan: 5.628215, emea: 4.106572, latam: 1.602603, apac: 1.536786 };
const REGIONS_Q3_25: Record<RegionKey, number> = { ucan: 5.071781, emea: 3.699052, latam: 1.370913, apac: 1.368561 };
const regionTotal26 = sum(REGION_KEYS.map((k) => REGIONS_Q3_26[k]));
const regionTotal25 = sum(REGION_KEYS.map((k) => REGIONS_Q3_25[k]));
const regionItems = REGION_KEYS.map((k) => ({
  name: REGION_NAMES[k],
  share: round1((REGIONS_Q3_26[k] / regionTotal26) * 100),
  value: round2(REGIONS_Q3_26[k]),
  yoy: round1((REGIONS_Q3_26[k] / REGIONS_Q3_25[k] - 1) * 100),
}));
const ucan = regionItems[0];
const latam = regionItems[2];
const ucanShare25 = round1((REGIONS_Q3_25.ucan / regionTotal25) * 100);

// ---- Revenue by type: Netflix reports only a rounded ad figure, once a year. 2026 is Netflix's own forecast. ----
const rev25 = lastOf(revSeries);
const rev24 = revSeries[revSeries.length - 2];
const adsShare26 = (ADS_2026 / REV_2026) * 100;
const subsShare26 = 100 - adsShare26;
const subs26 = REV_2026 - ADS_2026;
const subs25 = rev25 - ADS_2025;
const ads24 = ADS_2025 / 2.5; // "2.5 times 2024"
const adsShare25 = (ADS_2025 / rev25) * 100;
const adsShare24 = (ads24 / rev24) * 100;

// ---- Where $100 of sales goes, Q3 2025 and Q3 2026 ($M, from the shareholder letters and cash flow statements) ----
// "Other cost of revenues" = cost of revenues minus amortization of content assets (this matches the 10-Q for Q3 2026).
const COSTS = {
  q325: { revenue: 11510.307, content: 4002.744, otherCost: 6164.25 - 4002.744, sm: 786.295, td: 853.584, ga: 457.931, op: 3248.247 },
  q326: { revenue: 12874.176, content: 4235.454, otherCost: 6079.016 - 4235.454, sm: 837.051, td: 1033.142, ga: 466.367, op: 4458.6 },
};
const shareRow = (c: (typeof COSTS)["q325"], brazil = 0) => {
  const r = c.revenue;
  return [c.content, c.otherCost - brazil, c.sm, c.td, c.ga, c.op + brazil].map((v) => round1((v / r) * 100));
};

const hero: CompanyHeroData = {
  name: "Netflix, Inc.",
  ticker: "NFLX",
  sector: "Streaming & media",
   logo: "/logos/netflix-icon-svgrepo-com.svg",
  description:
    "The world’s largest paid streaming service, with series, films, live events and games. It earns almost all of its money from monthly memberships, and from ads on its cheaper plan.",
  score: Number(scored.total.toFixed(1)),
  scoreLabel: scored.label,
  scoreHref: "#score",
  dataStatus: "live",
  facts: heroFacts(facts, { pe, peAvg: peAverage }, PRICE_DATE, {
    "P/E ratio": { note: `vs ${peAverage.toFixed(1)}× 5-year average. Includes a $2.8B one-time fee`, noteTone: "neutral" },
    "Free cash flow, last 12 months": {
      note: `${pct1(fcfMarginNow)} of sales, including the Warner Bros. fee`,
      noteTone: "neutral",
    },
  }),
  source:
    `Financials from Netflix’s FY25 Form 10-K (year ended Dec 31, 2025) and the Q3 2026 shareholder letter (quarter ended Sep 30, 2026, reported Oct 20). Market data as of ${PRICE_DATE}. Next report: around Jan 19, 2027, date not yet confirmed.`,
};

const summary: CompanySummaryData = {
  title: "Netflix in 30 seconds",
  label: "AI summary",
  text: `Netflix is the biggest paid streaming service. It sells memberships and, on its cheaper plan, ads. In the last 12 months sales grew ${(facts.ttm.growth ?? 0).toFixed(1)}% to ${money(revLtm)}, and Netflix kept $${opMarginLtm.toFixed(1)} of every $100 as operating profit. Subscriptions are about 95% of sales, and ads, forecast at about $2.7B this year, are the growth lever. The worry is viewing: hours watched grew only 2% in the first half of 2026, growth has slowed every quarter this year, and the shares are down sharply.`,
  highlight: {
    eyebrow: "Where the sales come from",
    value: `${Math.round(ucan.share)}%`,
    caption: "from the US and Canada, Q3 2026",
    segments: [
      { label: "United States & Canada", share: regionItems[0].share },
      { label: "Europe, Middle East & Africa", share: regionItems[1].share },
      { label: "Latin America", share: regionItems[2].share },
      { label: "Asia-Pacific", share: regionItems[3].share },
    ],
  },
};

const scoreReasons: ScoreReasonsData = {
  title: `Why the Scope Score is ${scored.total.toFixed(1)}`,
  // The category scores in this sentence come from the score itself, so they cannot drift from the grades below.
  // The words about what holds quality and risk back are Netflix's own reading: check them if the inputs change.
  takeaway: `Netflix scores a top ${scored.reason["Profitability"].score.toFixed(1)} for profitability and ${scored.reason["Valuation"].score.toFixed(1)} for valuation, with high marks for revenue growth (${scored.reason["Revenue growth"].score.toFixed(1)}). Quality (${scored.reason["Quality"].score.toFixed(1)}) is held back by free cash flow of only ${scoreRaw.cashConversion.toFixed(0)}% of net income over five years and an operating margin that moved by ${scoreRaw.marginRange.toFixed(1)} points. Risk (${scored.reason["Risk"].score.toFixed(1)}) is held back because ${subsShare26.toFixed(0)}% of sales are one subscription service, and scale (${scored.reason["Scale"].score.toFixed(1)}) is context.`,
  reasons: [
    { name: "Quality", ...scored.reason["Quality"], value: `${profitNums.returns.roic}%`, label: `return on invested capital in ${lastFy}, but free cash flow was ${scoreRaw.cashConversion.toFixed(0)}% of net income over five years and the operating margin moved between ${Math.min(...opMarginSeries).toFixed(1)}% and ${Math.max(...opMarginSeries).toFixed(1)}%`, href: "#history" },
    { name: "Scale", ...scored.reason["Scale"], value: mcap, label: `market cap, with $${Math.round(revLtm)}B of revenue in the last 12 months`, href: "#competitors" },
    { name: "Profitability", ...scored.reason["Profitability"], value: pct1(opMarginLtm), label: `operating margin in the last 12 months, and ${pct1(fcfMarginNow)} of sales kept as free cash flow, which includes the Warner Bros. fee`, href: "#highlights" },
    { name: "Revenue growth", ...scored.reason["Revenue growth"], value: signed(facts.ttm.growth), label: `growth in the last 12 months, and ${cagr(revSeries)}% a year from ${firstFy} to ${lastFy}`, href: "#latest" },
    { name: "Risk", ...scored.reason["Risk"], value: `${subsShare26.toFixed(1)}%`, label: `of 2026 forecast sales from subscriptions, one service. Net debt is from the FY25 balance sheet, and by Sep 30, 2026 it was about ${money(netDebtSep30)}`, href: "#strengths-risks" },
    { name: "Valuation", ...scored.reason["Valuation"], value: `${peNowText}×`, label: `P/E, against its own 5-year average of ${peAverage.toFixed(1)}×, and the last 12 months include a $2.8B one-time fee`, href: "#valuation" },
  ],
  howToRead: scoreHowToRead(
    "Net margin, free cash flow and P/E use reported figures, which include the $2.8B Warner Bros. termination fee received in Q1 2026, so the Profitability and Valuation grades move with that one-time item. The Valuation grade also compares with Netflix’s own 5-year average, which comes from years when the shares traded at much higher multiples.",
  ),
};

const whatChanged: WhatChangedData = {
  title: `Sales grew 12% to $12.9B and operating profit 37%, but about half of that profit jump is an easy comparison with a $619M tax charge a year ago`,
  lead: "What changed since the last report: Q3 2026, the quarter ended Sep 30, 2026 (reported Oct 20). The next report, Q4 2026, is expected around Jan 19, 2027 (date not confirmed).",
  metrics: [
    { label: "Revenue", value: money(rev5[4]), change: `${signed(yoyLast)} vs a year ago`, tone: "positive", series: rev5.map(round1), note: "Subscriptions drove the growth, as more people joined and prices rose, with ads and a small currency gain on top. Without currency effects growth was 11%. It has slowed from 17.6% in Q4 2025." },
    { label: "Operating income", value: money(op5[4]), change: `${signed((op5[4] / op5[0] - 1) * 100)} vs a year ago`, tone: "positive", series: op5.map(round1), note: `The margin was 34.6% against 28.2% a year ago and Netflix’s own forecast of 33.2%, mostly because some costs landed later. Q3 2025 included a one-time $619M Brazilian tax expense. Without it, last year’s margin was about ${opMarginQ3Clean.toFixed(1)}% and operating income grew about ${Math.round(opGrowthClean)}%. Scope estimate.` },
    { label: "Net income", value: money(ni5[4]), change: `${signed((ni5[4] / ni5[0] - 1) * 100)} vs a year ago`, tone: "positive", series: ni5.map(round1), note: "Earnings per share were $0.87 against $0.59, up 49%, helped by 3% fewer shares after record buybacks and by the same Brazil charge a year ago. Q1 2026 included the $2.8B Warner Bros. fee, so operating income is the cleaner measure." },
    {
      label: "Free cash flow",
      value: money(fcf5[4]),
      change: `${signed((fcf5[4] / fcf5[0] - 1) * 100)} vs a year ago`,
      tone: fcf5[4] >= fcf5[0] ? "positive" : "negative",
      series: fcf5.map(round1),
      note: `Operating cash flow of $3.16B minus capital spending of $0.28B, the same definition Netflix uses. Q1 2026 ($5.1B) included the Warner Bros. fee. Netflix now guides about $12.0B for 2026, down from $12.5B, mainly because of a real estate purchase in Q4.`,
    },
  ],
  growth: {
    bars: [
      { quarter: "Q3", fy: "FY25", value: round3(rev5[0]), yoy: 17.2 },
      { quarter: "Q4", fy: "FY25", value: round3(rev5[1]), yoy: round1(yoyYearAgo) },
      { quarter: "Q1", fy: "FY26", value: round3(rev5[2]), yoy: round1(need(yoy5[2], "Q1 2026 growth")) },
      { quarter: "Q2", fy: "FY26", value: round3(rev5[3]), yoy: round1(need(yoy5[3], "Q2 2026 growth")) },
      { quarter: "Q3", fy: "FY26", value: round3(rev5[4]), yoy: round1(yoyLast) },
    ],
    verdictLabel: "Slowing but steady",
    before: `${round1(need(yoy5[3], "Q2 2026 growth"))}%`,
    after: `${round1(yoyLast)}%`,
    verdict: "Sales growth eased to about 12% from 13% a quarter earlier and 16% in Q1, the third slowdown in a row, but it is still double-digit growth.",
    watch: `Next is the December quarter. Netflix guides $${Q4_REV.toFixed(2)}B, or about ${q4GrowthGuide.toFixed(1)}% growth, against $${rev5[1].toFixed(2)}B a year ago, so growth is expected to ease a little again.`,
  },
  estimates: [
    { label: "Revenue", unit: "B", actual: 12.87, estimate: 12.88 },
    { label: "EPS (earnings per share)", unit: "$", actual: 0.87, estimate: 0.82 },
  ],
  good: [
    { title: "Profit grew faster than sales", detail: `Operating income $4.46B, up 37% · about +${Math.round(opGrowthClean)}% without last year’s Brazil charge`, meaning: "Netflix beat its own margin forecast mostly because some costs landed later, so part of the beat is timing. Even against a clean base, profit grew faster than revenue." },
    { title: "A record buyback", detail: `63.9M shares for $${BUYBACK_Q3.toFixed(1)}B · $${BUYBACK_LEFT}B left to use`, meaning: "Diluted shares fell to 4.195B from 4.340B a year ago, down 3%, which lifts earnings per share. The average price paid was about $75, above today’s price." },
    { title: "Members are staying, even after price rises", detail: "Churn improved year over year, globally and in the US", meaning: "Netflix says member response to its 2026 price changes matched its expectations. In India, view hours grew 24% and Q3 was its largest quarter ever for paid net additions." },
  ],
  watch: [
    { title: "The 2026 ad forecast was cut", detail: `About $${ADS_2026}B for 2026, from about $3B`, meaning: "Netflix blames a slower rollout of some ad product capabilities. Ads are about 5% of 2026 sales, so revenue is little changed, but ads were meant to be a main growth engine. 2025 ad revenue was over $1.5B." },
    { title: "Viewing is growing slowly", detail: `${VIEW_HOURS_H1_2026}B hours in the first half of 2026, up 2%`, meaning: "Netflix itself says it wants to speed up view-hour growth. Revenue has grown mainly through price rises and ads, so slow viewing growth is the main worry behind the share price fall." },
    { title: "The margin is guided down in Q4", detail: `${Q4_OPM.toFixed(1)}% guided vs 34.6% in Q3 · 24.5% a year ago`, meaning: "Q4 carries the heaviest content spending, and about 1.2 points of the guided margin come from the job cuts announced in October (about 1,000 people, around 5%). Netflix keeps its 31.5% margin target for 2026." },
  ],
  source:
    "Sources: Netflix Q3 2026 shareholder letter (Form 8-K, Oct 20, 2026), Form 10-Q and earnings interview; Q3 2025 shareholder letter and press coverage (Variety, Zacks) for the Brazilian tax expense; Zacks and 24/7 Wall St for analyst estimates; earlier quarterly letters for year-ago figures. Quarterly revenue, net income and free cash flow come from the saved API data; operating income is calculated by Scope from the operating margin. The Q3 2025 figures without the Brazil expense are a Scope estimate. The revenue estimate is an approximate consensus figure and differs slightly between providers.",
};

const signalsToWatch: SignalsToWatchData = {
  title: `Next report: growth has to hold near the guided ${q4GrowthGuide.toFixed(1)}%, and the operating margin has to land near the guided ${Q4_OPM.toFixed(0)}%`,
  lead: "Three numbers will show whether Netflix’s December quarter is good or not. Each one shows where last quarter, a year ago and Netflix’s own guidance sit, and what counts as strong or weak.",
  labels: ["Real data", "Scope’s own thresholds"],
  next: {
    date: "Around Tuesday, Jan 19, 2027 (tentative)",
    note: "Q4 2026 and full year 2026. Netflix reported its December quarter on Jan 20 last year, but has not confirmed this year’s date. The report usually includes the outlook for the next year.",
  },
  howToRead:
    "Each track runs from weak (red) to strong (green). The dot is last quarter and the tick is the same quarter a year ago. The red and green zones are Scope’s own thresholds, set around Netflix’s guidance.",
  signals: [
    {
      name: "Revenue growth",
      question: `Does growth land near the guided ${q4GrowthGuide.toFixed(1)}% against last year’s $${rev5[1].toFixed(1)}B December quarter?`,
      guidance: `Revenue of $${Q4_REV.toFixed(1)}B, about ${q4GrowthGuide.toFixed(1)}% growth (11% without currency effects)`,
      format: "signedPercent",
      range: [5, 20],
      weakBelow: 11,
      strongFrom: 12.5,
      yearAgo: round1(yoyYearAgo),
      lastQuarter: round1(yoyLast),
    },
    {
      name: "Operating margin",
      question: "Does the margin land near the guided level after the job cuts, or does the timing of costs help again?",
      guidance: `${Q4_OPM.toFixed(1)}% for Q4, including about 1.2 points from the headcount reductions. ${OPM_2026}% for the full year 2026`,
      format: "percent",
      range: [20, 40],
      weakBelow: 25,
      strongFrom: 27,
      yearAgo: round1(opm5[1]),
      lastQuarter: round1(opm5[4]),
    },
    {
      name: "Free cash flow",
      question: "Does cash flow close the year near the guided $12.0B, which includes the after-tax Warner Bros. fee?",
      guidance: `About $${FCF_2026.toFixed(1)}B for 2026 leaves about $${q4FcfImplied.toFixed(1)}B for Q4, calculated by Scope: $${FCF_2026.toFixed(1)}B minus $${nineMonthFcf.toFixed(1)}B in the first nine months`,
      format: "billions",
      range: [0, 6],
      weakBelow: 2,
      strongFrom: 3,
      yearAgo: round1(fcf5[1]),
      lastQuarter: round1(fcf5[4]),
    },
  ],
  source:
    "Sources: Netflix Q3 2026 shareholder letter (Oct 20, 2026) for the revenue, margin and free cash flow guidance; Q4 2025 results for the year-ago values. The Q4 free cash flow figure is calculated by Scope from the full-year guide. The next report date is tentative and based on Netflix’s reporting history. Red and green zones are Scope’s own thresholds and are not a forecast.",
};

const whereMoneyComes: WhereMoneyComesData = {
  title: "Almost all sales are subscriptions, and advertising is still about 5% of sales, but it is the fastest-growing part",
  lead: "Netflix sells one service, so it gives revenue by type only in rounded outline (the 2026 forecast) and in full by region (Q3 2026, the quarter ended Sep 30, 2026). It does not report profit by type or by region.",
  labels: ["2026 company forecast", "From Q3 2026 results"],
  periodLabel: "2026 forecast",
  comparedWith: "2025",
  products: [
    { name: "Subscriptions and other", share: round1(subsShare26), value: round1(subs26), yoy: round1((subs26 / subs25 - 1) * 100), note: "Monthly membership fees on all plans, with and without ads" },
    { name: "Advertising", share: round1(adsShare26), value: ADS_2026, yoy: round1((ADS_2026 / ADS_2025 - 1) * 100), note: "Ads on the cheaper plans. Netflix cut this forecast from about $3B in October 2026" },
  ],
  donutHowToRead:
    "Each slice is a type of revenue, sized by its share of Netflix’s forecast 2026 sales of $51.1B. Hover or tap a slice or a row to see its dollars. The pill shows growth versus 2025. Netflix gives ad revenue only as a rounded figure (over $1.5B in 2025), so the ad growth rate is approximate.",
  profit: {
    title: "Advertising is about 5% of sales, but Netflix does not say how much profit it brings",
    explain:
      `Netflix reports one business and no profit by type of revenue. So the profit bars repeat the sales split, and both groups show the whole-company operating margin that Netflix forecasts for 2026 (${OPM_2026}%). Read this card as a size check on advertising, not as a profit result. The history below shows how fast ads have grown as a share of sales.`,
    revenueTotal: money(REV_2026),
    profitTotal: money((REV_2026 * OPM_2026) / 100),
    groupNames: { a: "Subscriptions and other", b: "Advertising" },
    profitLabel: "operating profit (not reported by type)",
    revenueShareA: round1(subsShare26),
    revenueShareB: round1(adsShare26),
    profitShareA: round1(subsShare26),
    profitShareB: round1(adsShare26),
    marginA: `${OPM_2026}%`,
    marginB: `${OPM_2026}%`,
    historyTitleB: "Advertising share of Netflix’s sales",
    historyB: [
      { year: "2024", share: round1(adsShare24) },
      { year: "2025", share: round1(adsShare25) },
      { year: "2026E", share: round1(adsShare26) },
    ],
  },
  regions: {
    title: `The US and Canada bring in ${Math.round(ucan.share)}% of sales but grew only ${Math.round(ucan.yoy)}%, while Latin America grew ${Math.round(latam.yoy)}%`,
    lead: "Where Netflix earned its revenue in Q3 2026, by the member’s region, and how each region changed versus Q3 2025.",
    items: regionItems,
    focus: {
      name: "United States & Canada",
      value: ucan.value,
      yoy: ucan.yoy,
      historyTitle: "Share of Netflix’s sales",
      history: [
        { year: "Q3 ’25", share: ucanShare25 },
        { year: "Q3 ’26", share: ucan.share },
      ],
      note: "The US and Canada is Netflix’s biggest and highest-priced market, so it earns far more per member than other regions. Its growth was 17% in Q3 2025 and 18% in Q4 2025, then 14%, 10% and 11% in the next three quarters. Without currency effects, Latin America grew 12%, Asia-Pacific 15%, and Europe, Middle East and Africa 9%.",
    },
    howToRead:
      "Each box’s area is the region’s share of Q3 2026 sales. The pill shows growth versus Q3 2025 as reported, with currency effects included. Every region grew.",
  },
  source:
    "Sources: Netflix Q3 2026 shareholder letter (Oct 20, 2026): revenue by region and the 2026 forecast of $51.1B of revenue and about $2.7B of ad revenue; Q4 2025 shareholder letter and press coverage (AdNews, S&P Global Market Intelligence) for 2025 ad revenue (over $1.5B, 2.5 times 2024). 2024 ad revenue is implied by that ‘2.5 times’ statement, and 2025 ad revenue is a rounded figure, so the ad shares and growth are approximate. Netflix reports one business, so profit by type is not available. Shares are rounded to one decimal, so a total can differ from 100% by 0.1.",
};

const financialHighlights: FinancialHighlightsData = {
  title: `Sales are up ${upPct(revSeries)}% since ${firstFy} and operating profit ${upPct(opSeries)}%, and free cash flow ${fcfSeries[0] < 0 ? "went from below zero to" : "is now"} ${money(lastOf(fcfSeries))}`,
  lead: `Fiscal year 2025 (ended Dec 31, 2025) compared with FY24 and the four years before it. Per-share figures are after the 10-for-1 stock split of Nov 14, 2025.`,
  labels: ["From FY25 10-K"],
  years: facts.years,
  metrics: financialHighlightsMetrics(facts, {
    "Net income": "Final profit after all costs and tax. FY25 includes a one-time $619M Brazilian tax expense booked in Q3 2025. The $2.8B Warner Bros. fee came in 2026 and is not in these numbers.",
    "Earnings per share": "Diluted profit per share, adjusted for the 10-for-1 split. FY25 includes the same Brazilian tax expense.",
    "Free cash flow": `Operating cash flow (${money(lastOf(ocfSeries))}) minus spending on equipment and buildings (${money(lastOf(capexSeries))}). Spending on content is already inside operating cash flow. Netflix uses the same definition.`,
    "Operating margin": "Netflix keeps about $30 of every $100 sold after running the business, before tax. FY25 includes about 1.4 points of cost from the Brazilian tax expense.",
  }),
  howToRead:
    "The big number is FY25. The pill compares it with FY24: green is better, red is worse. The bars show five years and the colored bar is FY25.",
  source:
    "Source: Netflix Form 10-K for FY25 (year ended Dec 31, 2025), income statement and cash flow statement. Free cash flow is calculated by Scope as operating cash flow minus capital spending (purchases of property and equipment), which is also Netflix’s own definition.",
};

const valuation: ValuationData = {
  title: aboveFair
    ? `Netflix trades about ${premium}% above our base-case fair value, even though its P/E is far below its own 5-year average`
    : `Netflix trades about ${Math.abs(premium)}% below our base-case fair value, and its P/E is far below its own 5-year average`,
  lead: "Is the share price high or low compared with what Netflix’s future cash is worth, what it used to trade at, and what analysts expect? All prices and values are per share, after the 10-for-1 split of November 2025.",
  labels: [`Market data as of ${PRICE_DATE}`, "Scope estimate"],
  price: priceNow,
  priceDate: PRICE_DATE,
  fair,
  field: {
    max: fieldMax,
    rows: [
      { name: "Cash flow (DCF)", low: model.fairValues[0], high: model.fairValues[2], mark: fair, markName: "Base" },
      { name: "Own P/E history", low: ownLow, high: ownHigh, mark: ownMark, markName: "5-yr avg" },
      { name: "Analyst targets", low: targetLow, high: targetHigh, mark: targetAvg, markName: "Average" },
    ],
    howToRead:
      "Each bar is the range of value per share from one reference point, and the dot is its middle estimate. The dashed line is today’s price: where it sits to the left of the dot, the price looks low by that measure. The own P/E row uses last-12-month earnings without the Warner Bros. fee. The cash flow range is wide because small changes in growth move a long-term model a lot.",
  },
  implied: {
    title: `To justify $${Math.round(priceNow)} from ${money(dcfInput.fcf0)} of underlying free cash flow, it would have to grow about ${Math.round(neededGrowth)}% a year for five years`,
    needed: neededGrowth,
    actual: fcfGrowth,
    actualLabel: fcfGrowthLabel,
    text: `That is ${neededGrowth.toFixed(1)}% a year for the next 5 years, then 6% a year for 5 more and 3% after that, discounted at 8% a year. The starting point is the last 12 months of free cash flow (${money(fcfLtmReported)}) minus the after-tax Warner Bros. fee (${money(feeAfterTax)}, a Scope estimate), because the fee will not repeat. Free cash flow grew ${fcfGrowth.toFixed(1)}% a year from ${fcfGrowthLabel}. It was below zero in ${firstFy}, so a longer growth rate does not exist.`,
    cases: model.casesLabels,
    assumptions: model.assumptions,
    fairValues: model.fairValues,
    note: `About ${model.terminalSharePct}% of the base-case value comes from after year 10, so a small change in growth or the discount rate moves the answer a lot. All three cases start from ${money(dcfInput.fcf0)} of underlying free cash flow, subtract ${money(netDebtSep30)} of net debt (cash and short-term investments of ${money(CASH_AND_SECURITIES_SEP30, 2)} minus ${money(DEBT_SEP30, 2)} of debt on Sep 30, 2026) and divide by ${dcfInput.shares.toFixed(3)}B diluted shares. Not deducted: lease obligations and Netflix’s $25.2B of streaming content obligations, because cash spent on content is already taken out of free cash flow. If the model started from the reported ${money(fcfLtmReported)}, which includes the fee, the base case would be about $${reportedModel.fair}. Important limit: this is the same method used for every company, and it assumes today’s content spending keeps paying off.`,
  },
  history: {
    title: `Netflix’s P/E of ${peNowText}× is about ${Math.abs(peVsAvgPct)}% ${peVsAvgPct >= 0 ? "below" : "above"} its own 5-year average of about ${peAvgAbout}×, and ${Math.abs(peExVsAvgPct)}% ${peExVsAvgPct >= 0 ? "below" : "above"} it without the one-time fee`,
    years: [...peHistory, { year: "Now", value: round1(pe) }],
    peAverage,
    averagePeriod: "5-year",
    peSubtitle: "Price divided by the last 12 months of earnings, at each fiscal year end, and now",
    peHowToRead:
      "P/E is the price you pay for each $1 of yearly profit. The blue bar is now, and the dashed line is the 5-year average, taken at fiscal year ends. The last 12 months include the $2.8B termination fee received in Q1 2026, which lifts earnings, and the average comes from years when Netflix grew faster and traded at higher multiples.",
    multiples: [
      { name: "P/E", now: round1(pe), avg: peAverage },
      { name: "P/E without the termination fee (Scope estimate)", now: peExFee, avg: peAverage },
    ],
    multiplesHowToRead:
      `Each bar shows how far Netflix’s multiple is above or below its own 5-year average, taken at fiscal year ends. A full bar means 50% or more away from it. The second row removes the after-tax fee (about $${feeEps.toFixed(2)} a share), calculated with Netflix’s tax rate for Q1 2026, so it is an estimate, not a reported figure.`,
  },
  source:
    `Sources: share price $${priceNow.toFixed(2)} (${PRICE_DATE}), the P/E average and analyst targets (low $${targetLow}, high $${targetHigh}, average $${targetAvg}) from Financial Modeling Prep; Netflix Q3 2026 shareholder letter and Form 10-Q (cash, debt, free cash flow, diluted shares); Q1 2026 Form 10-Q (the $2.8B termination fee and the tax rate). Many analyst targets were set before the share price fell in the second half of November. P/E without the fee and underlying free cash flow are calculated by Scope. Fair value is Scope’s own discounted cash flow estimate under the assumptions shown, not a price target or investment advice.`,
};

const profitHistory: ProfitHistoryData = {
  title: `Sales grew ${cagr(revSeries)}% a year and operating profit ${cagr(opSeries)}% a year, and growth sped up after ${facts.years[2]}`,
  lead: `Five years of results, ${firstFy} to ${lastFy}: how fast Netflix grew, how much profit it keeps from each sale, and how well it uses its money.`,
  labels: ["From 10-K filings"],
  years: profitNums.years,
  revenue: profitNums.revenue,
  grossProfit: profitNums.grossProfit,
  operatingIncome: profitNums.operatingIncome,
  netIncome: profitNums.netIncome,
  fcf: profitNums.fcf,
  growth: {
    title: `Growth was ${fg(0)} and ${fg(1)} in ${facts.years[1]} and ${facts.years[2]}, then picked up to ${fg(2)} and ${fg(3)}, with no down year`,
    howToRead:
      "Top: average growth per year over four years. Bottom: change from the year before, with one group of bars per year. Bars above the line are growth, bars below are a fall.",
    note: `Growth stayed near ${fg(0)} to ${fg(1)} in ${facts.years[1]} and ${facts.years[2]}, then rose to ${fg(2)} in ${facts.years[3]} and ${fg(3)} in ${facts.years[4]}, after Netflix launched a plan with ads in late 2022 and began charging for password sharing in 2023. Profit grew faster than sales: the operating margin rose from ${opMarginSeries[0].toFixed(1)}% to ${lastOf(opMarginSeries).toFixed(1)}%. ${lastFy} operating income and net income include a one-time $619M Brazilian tax expense booked in Q3 2025.`,
  },
  margins: {
    title: `Operating margin is ${Math.abs(opMarginChange).toFixed(1)} points ${opMarginChange >= 0 ? "higher" : "lower"} than in ${firstFy}, and ${facts.years[opMarginLowIdx]} was the low point at ${opMarginSeries[opMarginLowIdx].toFixed(1)}%`,
    howToRead:
      "Each line is one margin over five years, with the ring on FY25. The pill is the change in percentage points since FY21. Netflix’s own target for 2026 is a 31.5% operating margin, which is a forecast and is not shown in the chart. FY25 is held down by about 1.4 points from the one-time Brazilian tax expense.",
  },
  returns: {
    title: `Netflix earns far more on its money than the money costs${profitNums.returns.roic >= profitNums.returns.roicFrom ? ", and returns have risen as profit grew" : ", though returns have eased"}`,
    roic: profitNums.returns.roic,
    roicFrom: profitNums.returns.roicFrom,
    roicFromYear: profitNums.returns.roicFromYear,
    wacc: 8,
    text: roicText("Netflix", profitNums.returns),
    note: "ROIC is operating profit after tax divided by average shareholders’ equity plus debt. Cost of capital (8%) is Scope’s own assumption, the same as in the other company pages. Large buybacks shrink shareholders’ equity ($33.2B of treasury stock on Sep 30, 2026), which lifts ROIC. Lease obligations are not counted as debt here.",
  },
  tableTitle: "Every number behind the charts",
  source:
    `Source: Netflix Form 10-K for ${firstFy} to ${lastFy} (income statement, balance sheet and cash flow statement). Fiscal years end on Dec 31. Margins, growth rates, free cash flow and returns are calculated by Scope.`,
};

const cashAndReturns: CashAndReturnsData = {
  companyName: "Netflix",
  title: `Netflix pays no dividend, and buybacks took ${returnedLastYearPct}% of its ${lastFy} free cash flow`,
  lead: "How much cash Netflix makes, how much it gives back through buybacks, and whether it holds more cash than debt.",
  labels: ["From 10-K filings"],
  years: cashNums.years,
  fcf: cashNums.fcf,
  dividends: cashNums.dividends,
  buybacks: cashNums.buybacks,
  returned: {
    title: `In five years Netflix returned ${money(returned5)}, about ${Math.round((returned5 / fcf5y) * 100)}% of the ${money(fcf5y)} of free cash flow it earned`,
    howToRead:
      "Each year has two bars: the free cash flow Netflix earned and what it paid out as dividends and buybacks. Netflix pays no dividend, so every payout is a buyback. The pill is payout as a share of free cash flow, and turns dark blue above 100%.",
    fcfNote: `Free cash flow is cash from operations (${money(lastOf(ocfSeries))} in ${lastFy}) minus spending on equipment and buildings (${money(lastOf(capexSeries))}), which leaves ${money(lastOf(fcfSeries))}. Cash spent on content is already inside operating cash flow.`,
  },
  how: {
    title: `Buybacks are shrinking Netflix’s share count, and ${BUYBACK_9M_2026 > Math.max(...buybacks5) ? "2026 is already its biggest buyback year" : "2026 is a big buyback year"}: ${money(BUYBACK_9M_2026)} in nine months`,
    sharesTitle: "Diluted shares (billions)",
    shares: cashNums.shares,
    stats: [
      { label: `Returned in ${lastFy}`, value: money(returnedLastYear), note: `${returnedLastYearPct}% of free cash flow` },
      { label: "Dividend", value: "None", note: "Netflix pays no dividend, so all cash is returned through buybacks" },
      { label: "Bought back in 2026", value: money(BUYBACK_9M_2026), note: `Nine months to Sep 30, 2026. $${BUYBACK_LEFT}B is left in authorizations` },
      { label: "Average price paid, Q3 2026", value: `$${Math.round(avgPriceQ3Buyback)}`, note: `$${BUYBACK_Q3.toFixed(1)}B for 63.9M shares, against a share price of $${priceNow.toFixed(2)} on ${PRICE_DATE}` },
    ],
    // tsr: add later, when real price history is available.
  },
  cushion: {
    title: `Netflix has more debt than cash, but net debt of about ${money(netDebtSep30)} on Sep 30, 2026 is only about ${Math.round((netDebtSep30 / opLtm) * 12)} months of operating profit`,
    cash: cashNums.cash,
    debt: cashNums.debt,
    equity: cashNums.equity,
    currentAssets: cashNums.currentAssets,
    currentLiabilities: cashNums.currentLiabilities,
    currentRatioNote: `A ratio above 1 means current assets cover bills due within a year. At the end of 2025 Netflix’s ratio was about ${(cashNums.currentAssets / cashNums.currentLiabilities).toFixed(1)}. It does not include Netflix’s $25.2B of streaming content obligations on Sep 30, 2026, only $5.6B of which is on the balance sheet.`,
    howToRead: `Net cash is cash and short-term investments minus interest-bearing debt, so a negative number is net debt. The charts use the ${lastFy} year-end balance sheet (Dec 31, 2025). On Sep 30, 2026 Netflix had ${money(CASH_AND_SECURITIES_SEP30, 2)} of cash and short-term investments and ${money(DEBT_SEP30, 2)} of debt, so net debt was about ${money(netDebtSep30)}. Netflix’s own measure is $7.1B because it adds debt costs and a hedging adjustment. It sold a $1B bond in Q3 to repay $1B due in Q4. Leases are not counted as debt.`,
  },
  source:
    `Sources: Netflix Form 10-K for ${firstFy} to ${lastFy} (cash flow statement and balance sheet; ${lastFy} as of Dec 31, 2025); Netflix Q3 2026 shareholder letter (balance sheet at Sep 30, 2026, buybacks and content obligations). Buybacks are the cash paid in the year. Debt is short-term plus long-term debt, without leases. Free cash flow is calculated by Scope.`,
};

const strengthsRisks: StrengthsRisksData = {
  title: "Netflix’s strengths are scale, profit and cash, but slow growth in viewing, a cut ad forecast and a falling share of TV time are growing worries",
  lead: "What Netflix does well, what could go wrong, and how big each risk is. Every point comes with a number that backs it up.",
  labels: ["Real data", "Scope’s own ratings"],
  strengthsIntro: "What gives Netflix an edge, and the numbers that back it up.",
  strengths: [
    { icon: "ti-shield-check", name: "Competitive advantage", finding: "Netflix is the biggest paid streaming service, so it can spread the cost of its shows over more members than most rivals.", evidence: [{ value: "325M+", label: "paid memberships at the end of 2025, the last count Netflix gave" }, { value: "~1B", label: "people in Netflix’s audience, as Netflix describes it in Q3 2026" }], why: "A large paying audience funds content that smaller services find hard to match." },
    { icon: "ti-chart-bar", name: "Strong profitability", finding: "Netflix keeps about a third of each dollar as operating profit, and the margin is rising.", evidence: [{ value: pct1(opMarginLtm), label: "operating margin, last 12 months" }, { value: "34.6%", label: "operating margin in Q3 2026, up from 28.2% a year ago, which included a one-time tax charge" }], why: "More profit left to reinvest in content and to buy back shares." },
    { icon: "ti-coin", name: "Cash generation", finding: "Netflix pays for its content in cash and still has billions left over.", evidence: [{ value: money(nineMonthFcf), label: "free cash flow in the first nine months of 2026, including the after-tax Warner Bros. fee" }, { value: "~1.1×", label: "cash content spending for each $1 of content cost expected in 2026" }], why: "Cash spending on content is only a little above what is booked as cost, so profit is backed by cash." },
    { icon: "ti-rocket", name: "Growth runway", finding: "Prices, ads and new countries keep adding revenue, even at Netflix’s size.", evidence: [{ value: "+12%", label: "revenue growth in Q3 2026, with churn better than a year earlier" }, { value: "+24%", label: "view hours in India in Q3 2026, with its largest quarter ever for paid net additions there" }], why: "Netflix will also launch ads in 15 more countries in 2027, starting in March." },
    { icon: "ti-movie", name: "Content and live events", finding: "Netflix owns its biggest hits and is adding live sports, which draw large audiences and advertisers.", evidence: [{ value: "~$20B", label: "cash content spending planned for 2026, about 10% more than 2025" }, { value: "3", label: "NFL games in Q4 2026, on Thanksgiving Eve and Christmas Day" }], why: "Live events are watched when they happen, which suits ads and keeps people subscribed." },
    { icon: "ti-building-bank", name: "Financial strength", finding: "Netflix can buy back stock at a record pace and still carry a modest debt load.", evidence: [{ value: `$${BUYBACK_LEFT}B`, label: "left in share repurchase authorizations on Sep 30, 2026" }, { value: `${scoreRaw.netDebtEbitda.toFixed(2)}×`, label: `net debt divided by EBITDA at the end of ${lastFy}` }], why: "Debt is small against yearly profit, so buybacks do not strain the balance sheet." },
  ],
  risksIntro: "Ranked from highest to lowest. Every rating comes with the reason for it.",
  risks: [
    { icon: "ti-device-tv", name: "Viewing and competition", level: 3, finding: "Hours watched on Netflix are growing slowly while YouTube takes a growing share of US TV time.", evidence: [{ value: "+2%", label: `growth in hours watched in the first half of 2026 (${VIEW_HOURS_H1_2026}B hours)` }, { value: "7.7% vs 15.8%", label: "share of US TV viewing time in August 2026, Netflix against YouTube (Nielsen)" }], why: "Netflix grows revenue by raising prices, which only works if members keep watching. Netflix itself says it wants to speed up view-hour growth. A year earlier Netflix had 8.7% and YouTube 13.1%." },
    { icon: "ti-trending-down", name: "Slowing growth", level: 2, finding: "Revenue growth has eased every quarter in 2026, and the ad forecast was cut.", evidence: [{ value: signed(yoyLast), label: "revenue growth in Q3 2026, down from +17.6% in Q4 2025" }, { value: `~$${ADS_2026}B`, label: "advertising revenue now expected in 2026, from about $3B" }], why: `Netflix guides about ${q4GrowthGuide.toFixed(1)}% growth for Q4. Press reports say the shares have fallen after each of the last six earnings reports.` },
    { icon: "ti-movie", name: "Content cost", level: 2, finding: "Netflix has to keep spending about $20B a year on content, and the bills are due whether or not shows are hits.", evidence: [{ value: "$25.2B", label: "streaming content obligations on Sep 30, 2026" }, { value: "~1.1×", label: "cash content spending for each $1 of content cost expected in 2026" }], why: "If hits dry up, the content still has to be paid for, and write-offs would cut margin. Q4 is the heaviest content quarter, and its guided margin is 26.0%." },
    { icon: "ti-chart-pie", name: "Concentration risk", level: 2, finding: "Almost all revenue is subscriptions, and the biggest region is slowing.", evidence: [{ value: `${subsShare26.toFixed(1)}%`, label: "of 2026 forecast sales from subscriptions and other" }, { value: `${ucan.share.toFixed(1)}%`, label: "of Q3 2026 sales from the US and Canada, where growth was 11%" }], why: "Price rises have done much of the work in the biggest market. If members cancel after a price rise, there is little else to offset it yet, because ads are still about 5% of sales." },
    { icon: "ti-trending-down", name: "Market risk", level: 2, finding: "The share price is down sharply this year and has moved hard after earnings reports.", evidence: [{ value: "−12%", label: "share price fall the day after the Q2 2026 report in July, per press reports" }, { value: "−6.7%", label: "low point the morning after the Q3 report on Oct 21, 2026, per press reports" }], why: "The shares reached new one-year lows in the second half of November and trade near levels last seen in May 2024. Several analysts cut their ratings or targets after the Q3 report." },
    { icon: "ti-building-skyscraper", name: "Big deals", level: 1, finding: "Netflix tried to buy Warner Bros. for $83B, and says it will keep doing selective deals.", evidence: [{ value: "$83B", label: "value of the December 2025 offer including debt, dropped on Feb 26, 2026" }, { value: "$2.8B", label: "termination fee Netflix received after Paramount Skydance won Warner Bros." }], why: "Management says it stayed disciplined on price. A large deal would change the debt load and the story, and the shares rose more than 13% after hours when Netflix walked away." },
    { icon: "ti-users", name: "Leadership and restructuring", level: 1, finding: "A co-founder is leaving the board, and Netflix is cutting about 1,000 jobs.", evidence: [{ value: "~1,000", label: "jobs cut, around 5% of staff, announced in October 2026" }, { value: "2026", label: "year co-founder Reed Hastings said he would not stand for re-election to the board" }], why: "Co-CEOs Ted Sarandos and Greg Peters remain. The cuts add about 1.2 points of cost to the Q4 margin and are meant to free money for higher-impact areas." },
  ],
  risksHowToRead:
    "Three filled bars mean High, two mean Medium, one means Low. Ratings are Scope’s own assessment from the evidence shown, not investment advice.",
  source:
    "Sources: Netflix Q3 2026 shareholder letter and Form 10-Q (Oct 20, 2026); Nielsen’s August 2026 Gauge as reported by TheWrap and Tubefilter; press coverage of the Warner Bros. bid and termination fee (AP, Bloomberg Law), of the share price after the Q2 and Q3 reports (Nasdaq, Zacks, 24/7 Wall St, Benzinga) and of the job cuts (Advanced Television). All risk ratings are Scope’s own.",
};

const moatEcosystem: MoatEcosystemData = {
  title: "Netflix’s moat rests on the scale of its content spending and its brand, not on lock-in, and the main threats are free video and rivals for time",
  lead: "Why rivals struggle to match Netflix’s content and audience, how the loop keeps members paying, and who Netflix depends on in return.",
  labels: ["Real data", "Scope’s own ratings"],
  moatTitle: "How wide is the moat",
  moatIntro: "Five possible sources of advantage. A source only scores high if we can show evidence for it. Being famous or large is not enough.",
  sources: [
    { name: "Intangible assets", score: 8, weight: 30, test: "Does Netflix own things rivals cannot copy?", answer: "Yes. Its original shows and films, years of viewing data and its recommendation system are its own.", evidence: { value: "91M", label: "views so far of The Last House, one of the Q3 2026 hits Netflix owns" }, wear: "Studios can license shows to rivals, and Netflix itself now licenses content from others, such as Disney and TF1, which lowers how exclusive its own library is.", trend: "stable" },
    { name: "Cost advantage", score: 8, weight: 25, test: "Can Netflix make or buy things cheaper than rivals?", answer: "Yes. It spreads about $20B of yearly content spending over a very large audience, which smaller services cannot do.", evidence: { value: "~$20B", label: "cash content spending planned for 2026" }, wear: "YouTube’s free videos need no such spending, and Paramount is combining with Warner Bros. to get bigger.", trend: "stable" },
    { name: "Brand power", score: 7, weight: 20, test: "Can Netflix charge more because of its name?", answer: "Partly. Netflix raised prices in 2026, and member response matched its expectations, but members can leave at any time.", evidence: { value: "$5.6B", label: "revenue from the US and Canada in Q3 2026, up 11% after the 2026 price changes" }, wear: "If viewing keeps growing slowly, each price rise gets harder to justify.", trend: "stable" },
    { name: "Switching costs", score: 4, weight: 15, test: "Would a customer lose something by leaving?", answer: "Little. A member can cancel monthly and come back, and watch history and profiles are the only things left behind.", evidence: { value: "Lower", label: "churn than a year earlier, globally and in the US, in Q3 2026 (Netflix)" }, wear: "Free services such as YouTube and cheaper bundles make leaving easy.", trend: "stable" },
    { name: "Network effects", score: 3, weight: 10, test: "Does the product get better as more people join?", answer: "Hardly. More members pay for more content, but members do not choose Netflix because their friends do.", evidence: { value: "~1B", label: "people in Netflix’s audience, which also draws advertisers" }, wear: "There is little to wear down, because the effect is small.", trend: "stable" },
  ],
  notCounted: { name: "Efficient scale", text: "Not counted. Streaming is a large market with several strong rivals, so market size alone does not protect Netflix." },
  narrowing:
    "Free video taking more TV time, rivals combining into bigger services, and content licensed to others could narrow the advantage.",
  moatHowToRead:
    "Each source is scored from 0 to 10. Strong is 8 to 10, Moderate 5 to 7, Weak 0 to 4. The moat score is a weighted average, and the weights are Scope’s own judgement for a streaming and media company. The scores are ratings, not measured figures.",
  loop: {
    title: "Why members keep paying",
    intro: "Each turn makes the next one more likely.",
    steps: [
      { title: "Members pay a monthly fee", text: "More than 325 million paid memberships at the end of 2025, and an audience approaching one billion people." },
      { title: "Revenue funds content", text: "About $20B of cash content spending planned for 2026, spread over a very large audience." },
      { title: "Hits keep people watching", text: "Non-English viewing is now more than a third of all viewing, and local hits can travel the world." },
      { title: "Viewing lets Netflix raise prices and sell ads", text: "Member response to the 2026 price changes met expectations, and ads are forecast at about $2.7B." },
      { title: "More revenue pays for more content", text: "Netflix expects operating income to grow more than 20% in 2026, which funds the next slate." },
    ],
    center: "Flywheel",
    centerSub: "each turn adds revenue",
    note: "This is a loop that can happen, not a result that is guaranteed. Slow growth in view hours would weaken the second half of the loop.",
  },
  reliance: {
    companyName: "Netflix",
    title: "Who Netflix relies on",
    intro: "Ranked by how hard the group would be to replace. More filled bars mean more reliance.",
    rows: [
      { group: "Creators and studios", level: 3, who: "Writers, directors, actors, producers and studios that license shows and films", gives: "The shows, films and live events members watch", gets: "Payment and a global audience", note: "Netflix makes its own originals and licenses third-party content, including a new deal with Disney. Hits come from a small number of creators, so top talent is hard to replace." },
      { group: "Sports and live rights", level: 2, who: "The NFL, Major League Baseball, boxing promoters and, for 2030, possibly FIFA", gives: "Live events that draw large audiences at once", gets: "Rights fees and reach", note: "Rights are costly and few. Netflix, Amazon and Fox were reported to be bidding for the 2030 men’s World Cup rights." },
      { group: "Device and platform owners", level: 2, who: "TV makers, Apple, Google and set-top box makers", gives: "The screens and app stores Netflix runs on", gets: "An app that people want on every device", note: "Netflix reaches members through other companies’ devices, so changes to their rules can affect sign-ups and how Netflix is found." },
      { group: "Competitors", level: 2, who: "YouTube, Disney, Amazon Prime Video, Paramount Skydance and others", gives: "Pressure on viewing time, prices and talent costs", gets: "A rival to beat, and sometimes a customer", note: "Some rivals also license shows to Netflix. YouTube takes more than twice Netflix’s share of US TV time.", rival: true },
      { group: "Advertisers and ad partners", level: 1, who: "Brands and ad-tech partners such as MercadoLibre and Adform", gives: "Ad spending and tools to buy ads", gets: "Access to a large audience", note: "Ads are about 5% of 2026 sales, so no one advertiser matters much yet, but ads are meant to grow." },
      { group: "Lenders and investors", level: 1, who: "Bond buyers and shareholders", gives: "Money and the share price that funds stock awards", gets: "Interest and buybacks", note: "Netflix has $15.1B of debt and sold a $1B bond in Q3 2026 to repay $1B due in Q4. It funds its buybacks from cash flow." },
    ],
    howToRead: "Reliance is Scope’s assessment of how hard it would be to replace the group, not a measured figure. Only groups named in company filings or press reports are shown.",
  },
  source:
    "Sources: Netflix FY25 10-K, Q3 2026 shareholder letter and Form 10-Q; Nielsen’s August 2026 Gauge as reported by TheWrap and Tubefilter; press reports on the Disney licensing deal and the 2030 World Cup bids (CNBC). Scores, weights and reliance ratings are Scope’s own judgement, not measured figures.",
};

const competitors: CompetitorsData = {
  title: "Netflix is far smaller than Alphabet and Amazon and grows slower than both, but it turns much more of each sale into free cash",
  lead: "Who Netflix competes with, how it compares with Alphabet and Amazon on the same basis, and how the biggest platforms split US TV time.",
  labels: [],
  overviewTitle: "Who Netflix competes with",
  overviewIntro: "Rivals split by how they compete for Netflix’s viewers and advertisers.",
  shares: {
    title: "Share of US TV viewing time, August 2026",
    memberNoun: "platforms",
    measureLabel: "share of TV time",
    items: [
      { name: "YouTube", value: 15.8 },
      { name: "Netflix", value: 7.7, self: true },
      { name: "Disney streaming", value: 4.8 },
      { name: "Other streaming", value: round1(49.6 - 15.8 - 7.7 - 4.8), muted: true },
      { name: "Broadcast and cable", value: round1(100 - 49.6), muted: true },
    ],
    note: "Nielsen’s The Gauge, August 2026 (published Oct 22, 2026): share of all TV viewing time in the US, not of revenue. YouTube means YouTube Main and leaves out YouTube TV’s live channels. Streaming in total was 49.6%. ‘Other streaming’ and ‘Broadcast and cable’ are calculated by Scope from the totals. Nielsen changes its method from September 2026, so later figures may not compare.",
  },
  // Numbers for Netflix, Alphabet and Amazon come from the saved API data through shared/peers.ts.
  companies: [
    peerCompany("NFLX", { id: "nflx", kind: "self", desc: "Series, films, live events and games, on plans with and without ads" }),
    peerCompany("GOOGL", { id: "goog", kind: "direct", desc: "YouTube, the biggest platform for time spent on TV screens in the US" }),
    peerCompany("AMZN", { id: "amzn", kind: "direct", desc: "Prime Video, which also sells ads, and shopping" }),
    {
      id: "dis", name: "Disney", ticker: "DIS", kind: "direct",
      desc: "Disney+, Hulu and ESPN, and a licensing partner that now supplies titles to Netflix",
      chartNote: "Not in the charts: its figures were not loaded into Scope’s data yet.",
    },
    {
      id: "psky", name: "Paramount Skydance", ticker: "PSKY", kind: "direct",
      desc: "Paramount+ and live TV. Agreed in February 2026 to buy Warner Bros. Discovery, owner of HBO Max (closing status to confirm)",
      chartNote: "Not in the charts: its figures were not loaded into Scope’s data yet.",
    },
    {
      id: "tiktok", name: "TikTok (ByteDance)", ticker: "Private", kind: "indirect",
      desc: "Short video that competes for the same time and ad budgets",
      chartNote: "Not in the charts: ByteDance is a private company with no public financials.",
    },
    {
      id: "roku", name: "Roku", ticker: "ROKU", kind: "indirect",
      desc: "The Roku Channel and the TV platform that many members use to watch",
      chartNote: "Not in the charts: its figures were not loaded into Scope’s data yet.",
    },
    {
      id: "aapl", name: "Apple", ticker: "AAPL", kind: "indirect",
      desc: "Apple TV, and the iPhone and App Store that Netflix’s app runs on",
      chartNote: "Not in the charts: it is mainly a device maker, and its business is very different.",
    },
  ],
  compareTitle: "How Netflix compares on results",
  compareIntro: "One card per measure, one bar per company, best first. Blue is Netflix, grey bars are Alphabet and Amazon.",
  compareHowToRead:
    "Dots to the right are higher values. The label under each line lists every company in rank order, best first. For net debt, lower is better, so rank 1 is the biggest net cash.",
  caveat: peerCaveat(
    ["NFLX", "GOOGL", "AMZN"],
    `Netflix’s last-12-month free cash flow includes the after-tax $2.8B Warner Bros. termination fee received in Q1 2026. Without it the margin would be about ${fcfMarginUnderlying.toFixed(1)}% instead of ${fcfMarginNow.toFixed(1)}%. Alphabet and Amazon spent far more on equipment in 2026, so their free cash flow is low. Netflix’s main investment, content, is taken out of operating cash flow, so its free cash flow is not the same kind of number. Netflix’s balance sheet here is as of Dec 31, 2025, and by Sep 30, 2026 its net debt had risen to about ${money(netDebtSep30)} (see Cash and returns).`,
  ),
  valuationTitle: "Growth against profitability",
  valuationIntro: "The best place to be is fast growth and a high margin at the same time. Check both together.",
  valuationHowToRead:
    "Each dot is a company. Further right means faster growth, and further up means a higher operating margin. A dot in the top right is both fast and profitable.",
  source:
    "Sources: Netflix, Alphabet and Amazon numbers from their filings, loaded from the saved API data (Financial Modeling Prep) on the same day as the rest of this page. Growth compares with the same 12 months a year earlier. Shares of US TV time are from Nielsen’s August 2026 Gauge, as reported by TheWrap and Tubefilter. Disney, Paramount Skydance, TikTok, Roku and Apple are described in words because comparable figures were not loaded.",
};

const sourcesMethod: SourcesMethodData = {
  title: "Every number on this page can be traced to a filing, a formula and a score",
  lead: "Where Scope’s data comes from, how each figure is calculated, and how far a score can be trusted.",
  labels: ["Real data", "Scope methodology"],
  traceTitle: "Trace a number",
  traceIntro: "From the filing to the conclusion, for three numbers used across this page.",
  traces: [
    {
      metric: "Operating margin, last 12 months",
      value: pct1(opMarginLtm),
      steps: [
        "Form 10-K for FY25 (year ended Dec 31, 2025) and quarterly reports through Q3 2026 (quarter ended Sep 30, 2026)",
        `Operating income ${money(opLtm)} and revenue ${money(revLtm)} over the last four quarters`,
        `${opLtm.toFixed(1)} ÷ ${revLtm.toFixed(1)} × 100`,
        `${pct1(opMarginLtm)} operating margin, which does not include the Warner Bros. fee (it is booked below operating income)`,
        "Profitability score (40% of that category) and the competitor comparison",
      ],
    },
    {
      metric: "Free cash flow, last 12 months",
      value: money(fcfLtmReported),
      steps: [
        "Cash flow statements in the FY25 Form 10-K and the quarterly reports",
        "Operating cash flow minus purchases of property and equipment, added over the last four quarters",
        "Operating cash flow − capital spending",
        `${money(fcfLtmReported)} free cash flow, which includes the after-tax Warner Bros. fee. The fair value model starts from ${money(fcfLtm)} without it`,
        "Profitability and Valuation scores, and the starting cash flow of the fair value model",
      ],
    },
    {
      metric: "P/E ratio",
      value: `${peNowText}×`,
      steps: [
        `Closing share price on ${PRICE_DATE} from market data, and earnings per share from Netflix’s filings`,
        `Share price $${priceNow.toFixed(2)} and diluted earnings per share $${epsLtm.toFixed(2)} over the last four quarters`,
        `${priceNow.toFixed(2)} ÷ ${epsLtm.toFixed(2)}`,
        `${peNowText}× P/E, which includes the $2.8B termination fee received in Q1 2026 (${peExFee}× without it)`,
        "Valuation score (35% of that category), the Valuation section and Strengths and risks",
      ],
    },
  ],
  sourcesTitle: "Data sources",
  sourcesIntro: "Where each kind of data comes from, and the documents Scope reads for Netflix.",
  sources: [
    { title: "SEC filings", topic: "Reported financials", text: "Annual (10-K) and quarterly (10-Q) reports and event reports (8-K) for Netflix, Alphabet and Amazon. The primary source for financial figures." },
    { title: "Company investor relations", topic: "Outlook and guidance", text: "Quarterly shareholder letters and earnings interviews published by Netflix. Management’s outlook and comments come from here." },
    { title: "Market data providers", topic: "Share price, market cap, estimates and price targets", text: "Share price, market cap, fiscal-year-end multiples and analyst targets from Financial Modeling Prep. Prices are closing prices, and Scope shows the date." },
    { title: "Industry data and news", topic: "Industry and news context", text: "Nielsen’s monthly viewing data and press coverage of earnings, the Warner Bros. bid and the share price (AP, Bloomberg Law, Variety, Zacks). Where a figure comes only from the press, Scope says so." },
  ],
  documents: [
    { name: "FY25 annual report", date: "Jan 2026", type: "10-K", source: "SEC filings", use: "Business, risks and annual financials" },
    { name: "Q3 2026 shareholder letter", date: "Oct 20, 2026", type: "8-K", source: "SEC filings", use: "Headline results, revenue by region, guidance, balance sheet and cash flow" },
    { name: "Q3 2026 quarterly report", date: "Oct 2026", type: "10-Q", source: "SEC filings", use: "Cost breakdown, the termination fee and debt" },
    { name: "Q1 2026 quarterly report", date: "Apr 2026", type: "10-Q", source: "SEC filings", use: "The $2.8B termination fee and the tax rate of that quarter" },
    { name: "Q3 2026 earnings interview", date: "Oct 20, 2026", type: "Interview", source: "Company investor relations", use: "Engagement, ads and capital allocation comments, kept as press summaries" },
    { name: "Q3 2025 shareholder letter", date: "Oct 21, 2025", type: "8-K", source: "SEC filings", use: "The one-time Brazilian tax expense in the year-ago quarter" },
    { name: "The Gauge, August 2026", date: "Oct 22, 2026", type: "Nielsen", source: "Industry data and news", use: "Share of US TV viewing time by platform" },
    { name: "Alphabet and Amazon financials", date: "Nov 2026", type: "Data feed", source: "Market data providers", use: "Rival financials, each on its own latest 12 months" },
    { name: "Analyst price targets", date: "Nov 2026", type: "Estimates", source: "Market data providers", use: "Average price target and range" },
  ],
  formulasTitle: "How each metric is calculated",
  formulasIntro: "The exact formula behind each metric, and the definition choices that go with it.",
  formulas: formulas({
    "Net margin": "GAAP net income. For Netflix it includes the $2.8B Warner Bros. termination fee in Q1 2026, and FY25 includes a $619M Brazilian tax expense.",
    "Free cash flow": "Capital spending is purchases of property and equipment from the cash flow statement, which is also Netflix’s own definition. Cash spent on content is part of operating cash flow. The last 12 months include the after-tax termination fee. Quarterly figures come from subtracting cumulative year-to-date totals.",
    "Net cash": "Positive means net cash, negative means net debt. Leases are not counted. Scope’s Score input uses the FY25 year-end balance sheet; the Sep 30, 2026 figures are given in the text.",
    "P/E": "GAAP earnings, after the 10-for-1 split of Nov 14, 2025. The history uses the price at each fiscal year end and that year’s earnings. For Netflix, a second figure removes the after-tax termination fee and is marked as a Scope estimate.",
    "EV/EBITDA": "Last 12 months. The average used in the Score is the 5-year average at fiscal year ends.",
  }),
  formulasNote,
  scoringTitle: "How the Scope Score is built",
  scoringIntro,
  categories: scored.categories,
  scoringNote:
    `If an input is missing, its weight is spread over the other inputs in that category, never set to zero. If more than 40% of a category’s weight is missing, the category shows “Not enough data” and the overall score is marked partial. The cut-offs are the same for every company, so a score does not depend on which other companies are on the list. For Netflix, net margin (${scoreRaw.netMargin.toFixed(1)}%), free cash flow margin (${scoreRaw.fcfMargin.toFixed(1)}%), the free cash flow yield (${scoreRaw.fcfYield.toFixed(1)}%) and the P/E against its average (${scoreRaw.peVsAvg.toFixed(2)}×) include the Q1 2026 termination fee. Net debt uses the Dec 31, 2025 balance sheet, before it rose to about ${money(netDebtSep30)}. The largest product’s share of sales is subscriptions and other as a share of the 2026 forecast (${scoreRaw.topProductShare}%), entered by hand because Netflix reports one business.`,
  valuationTitle: "How fair value is estimated",
  valuationIntro: "Three reference points, each with its own limit. None of them is a price forecast, and only the cash flow model sets the fair value.",
  methods: [
    { name: "Discounted cash flow", what: `Estimates value per share from future free cash flow under three stated cases, starting from the last 12 months without the one-time fee. This sets the fair value ($${fair} in the base case).`, limit: `The result moves a lot when assumptions change, and about ${model.terminalSharePct}% of the value comes from after year 10. The range between the cases is wide.` },
    { name: "Historical multiples", what: "Compares today’s P/E with Netflix’s own range over the last five fiscal year ends.", limit: "The past may not repeat: Netflix grew faster and traded at much higher multiples in some of those years." },
    { name: "Analyst price targets", what: "Shows the range and average of published targets from analysts who follow Netflix.", limit: "Targets are opinions, usually for 12 months ahead, and they often follow the share price. Many were set before the fall in November." },
  ],
  valuationNote,
  freshnessTitle: "Data quality and freshness",
  freshnessIntro: "When a period ended, when it was published and when Scope loaded it are three different dates.",
  timeline: [
    { date: "Sep 30, 2026", label: "Latest reporting period ends" },
    { date: "Oct 20, 2026", label: "Source date: reported 20 days later" },
    { date: UPDATED, label: "Last updated by Scope" },
  ],
  freshness: [
    { dataset: "Income statement", period: "Q3 2026 (ended Sep 30, 2026)", sourceDate: "Oct 20, 2026", updated: UPDATED, status: "Verified", limit: "GAAP basis. Annual figures use FY25 (ended Dec 31, 2025). Last-12-month figures add the last four quarters and include the $2.8B termination fee, which is booked below operating income." },
    { dataset: "Balance sheet", period: "Dec 31, 2025 (annual) and Sep 30, 2026 (text)", sourceDate: "Jan 2026 and Oct 20, 2026", updated: UPDATED, status: "Verified", limit: "Charts and the Score use the year-end snapshot. Net debt changed in 2026, so the Sep 30, 2026 figures are given in the text." },
    { dataset: "Cash flow", period: "FY25 plus the latest quarters", sourceDate: "Oct 20, 2026", updated: UPDATED, status: "Verified", limit: "Last-12-month free cash flow includes the after-tax termination fee. Scope removes it only in the fair value model." },
    { dataset: "Share price and market cap", period: "Not applicable", sourceDate: `${PRICE_DATE} close`, updated: UPDATED, status: "Verified", limit: "Closing price only, after the 10-for-1 split of Nov 14, 2025. It moves every trading day." },
    { dataset: "Analyst estimates and targets", period: "Next 12 months", sourceDate: "Nov 2026", updated: UPDATED, status: "Pending", limit: "Consensus differs between providers and many targets pre-date the fall in November. Scope shows the range from Financial Modeling Prep." },
    { dataset: "Advertising revenue", period: "2025 and the 2026 forecast", sourceDate: "Jan 2026 and Oct 20, 2026", updated: UPDATED, status: "Pending", limit: "Netflix gives ad revenue once a year as a rounded figure (over $1.5B for 2025, about $2.7B forecast for 2026), so ad shares and growth are approximate." },
    { dataset: "Revenue by region", period: "Q3 2026 (ended Sep 30, 2026)", sourceDate: "Oct 20, 2026", updated: UPDATED, status: "Verified", limit: "Reported in dollars, with constant-currency growth given by Netflix. Netflix reports no profit by region." },
    { dataset: "Share of US TV time", period: "August 2026", sourceDate: "Oct 22, 2026", updated: UPDATED, status: "Verified", limit: "Nielsen changes its method from September 2026, and the September and October data had not been published yet, so the August figures are the latest." },
    { dataset: "Rival financials", period: "Each company’s latest 12 months", sourceDate: "Oct to Nov 2026", updated: "Nov 2026", status: "Verified", limit: "Each company is on its own latest 12 months and latest fiscal year-end balance sheet, so the dates differ slightly. The exact dates are in the note under the Competitors charts. Disney, Paramount Skydance, TikTok, Roku and Apple are not in the charts." },
    { dataset: "Customer counts", period: "Not applicable", sourceDate: "Not applicable", updated: "Not applicable", status: "Unavailable", limit: "Netflix no longer reports quarterly membership counts. It gave one milestone, more than 325 million, for the end of 2025, so Scope shows revenue by region and view hours instead." },
  ],
  source:
    `Sources: Netflix, Alphabet and Amazon filings and earnings materials, Financial Modeling Prep market data, Nielsen viewing data and press coverage of Netflix’s results and the Warner Bros. bid, as of ${UPDATED}. The score, fair value and ratings are Scope’s own methods, shown in full above.`,
};

const bottomLine: BottomLineData = {
  title: "A very profitable streaming leader at a lower price, with slower growth and a question mark over viewing time",
  lead: "Three things to take away from this page before you read the sources.",
  score: hero.score,
  scoreLabel: hero.scoreLabel,
  scoreHref: "#score",
  scoreSummary: "Top grades for profit and valuation and good marks for growth, held back by dependence on one subscription service and cash flow that trails profit.",
  items: [
    { icon: "ti-briefcase", label: "The business", verdict: "Strong", tone: "positive", text: `Sales up 12%, a ${pct1(opMarginLtm)} operating margin over the last 12 months, and record buybacks. The soft spots: hours watched grew only 2% in the first half of 2026, and the ad forecast was cut to about $2.7B.`, href: "#moat", hrefLabel: "See the moat" },
    {
      icon: "ti-tag",
      label: "The price",
      verdict: aboveFair ? "Full" : "Below our estimate",
      tone: aboveFair ? "caution" : "positive",
      text: `A P/E of ${peNowText}× (${peExFee}× without the one-time fee) against ${peAverage.toFixed(1)}× on average, and about ${Math.abs(premium)}% ${aboveFair ? "above" : "below"} our base-case fair value of $${fair}. The shares are near their one-year low, which reflects real doubts about growth.`,
      href: "#valuation",
      hrefLabel: "See the valuation",
    },
    { icon: "ti-alert-triangle", label: "What to watch", verdict: "Viewing and margin", tone: "caution", text: `Q4 operating margin is guided down to ${Q4_OPM.toFixed(1)}% with the job cuts, growth is guided near ${q4GrowthGuide.toFixed(1)}%, and ads launch in 15 new countries in 2027. The next report is around Jan 19, 2027.`, href: "#strengths-risks", hrefLabel: "See the risks" },
  ],
  note: "This is Scope’s summary of the evidence above, not a call to buy or sell. A low price can reflect real doubts about growth, and a high margin can still shrink if viewing stays weak.",
};

const closing: ClosingPanelData = {
  title: ["That is one company.", "Here is where to go next."],
  lead: "You have seen what Netflix earns, what protects it and what it costs. Keep building the picture.",
  companies: [
    { name: "Alphabet", ticker: "GOOGL", reason: "YouTube holds twice Netflix’s share of US TV viewing time: 15.8% against 7.7% in August 2026.", href: "/company/google", logo: "/logos/google-svgrepo-com.svg" },
    { name: "Amazon", ticker: "AMZN", reason: "Prime Video competes for the same viewers, and Amazon also sells ads on it.", href: "/company/amazon", logo: "/logos/amazon-color-svgrepo-com.svg" },
    { name: "Meta", ticker: "META", reason: "Instagram and Facebook compete with streaming for screen time, and Meta also earns its money from ads.", href: "/company/meta", logo: "/logos/meta-color.svg" },
  ],
  ...closingShared,
};

const spotlight: SpotlightData = {
  title: "Netflix is keeping more of each sales dollar, but viewing hours are barely growing, which is why the shares fell",
  lead:
    "Netflix grows by raising prices, adding ads and live events, and keeping its content costs steady against sales. In Q3 2026 content cost took 32.9% of each sales dollar, down from 34.8% a year earlier, so more reached profit. The worry is the other half: hours watched grew only 2% in the first half of 2026, and YouTube now holds twice Netflix’s share of US TV time. Netflix also cut its ad forecast, announced job cuts and bought back a record $4.8B of stock in Q3.",
  labels: [],
  chart: {
    kind: "stacked-share",
    title: "Where $100 of Netflix sales goes, Q3 2025 and Q3 2026",
    howToRead:
      "Each bar adds up to 100% of that quarter’s sales. The blue part is operating profit. Q3 2025 included a one-time $619M Brazilian tax expense in other costs of revenue, so the middle bar removes it, as a Scope estimate. Content cost is the amortization of content, which is the cost of the shows Netflix owns or licenses.",
    legend: [
      { name: "Content cost", color: "#E50914" },
      { name: "Other costs of revenue", color: "#9CA3AF" },
      { name: "Sales and marketing", color: "#CBD5E1" },
      { name: "Technology and development", color: "#94A3B8" },
      { name: "General and administrative", color: "#E2E8F0" },
      { name: "Operating profit", color: "#2563EB" },
    ],
    rows: [
      { label: "Q3 2025 reported", tag: "with Brazil charge", values: shareRow(COSTS.q325) },
      { label: "Q3 2025 adjusted", tag: "without it (estimate)", values: shareRow(COSTS.q325, BRAZIL_Q3_2025) },
      { label: "Q3 2026", tag: "latest quarter", values: shareRow(COSTS.q326) },
    ],
    callout: `Content cost fell to 32.9% of sales from 34.8%. Against last year without the Brazil charge, the operating margin rose about 1 point, to 34.6% from about ${opMarginQ3Clean.toFixed(1)}%.`,
  },
  numbers: [
    { value: "+2%", label: `growth in hours watched in the first half of 2026 (${VIEW_HOURS_H1_2026}B hours)`, tone: "negative" },
    { value: "34.6%", label: "operating margin in Q3 2026, about 1 point above last year without the Brazil charge", tone: "positive" },
    { value: `$${BUYBACK_Q3.toFixed(1)}B`, label: "of shares bought back in Q3 2026, the most in any quarter", tone: "positive" },
    { value: `~$${ADS_2026}B`, label: "advertising revenue now expected in 2026, cut from about $3B", tone: "negative" },
  ],
  wins: [
    {
      title: "Cost discipline is showing",
      detail:
        "Content cost fell to 32.9% of sales from 34.8%, and Netflix expects content cost growth to slow to mid-to-high single digits in the second half of 2026.",
    },
    {
      title: "Prices and ads add revenue without more viewing",
      detail:
        "Member response to the 2026 price changes matched Netflix’s expectations, and ads launch in 15 more countries in 2027, starting in March.",
    },
  ],
  breaks: [
    {
      title: "Viewing is not keeping up",
      detail:
        "Hours watched grew 2% in the first half of 2026, Netflix says it wants to speed that up, and YouTube had 15.8% of US TV time against Netflix’s 7.7% in August (Nielsen).",
    },
    {
      title: "Growth keeps slowing",
      detail:
        `Revenue growth fell from 17.6% in Q4 2025 to ${round1(yoyLast)}% in Q3 2026, and Q4 is guided near ${q4GrowthGuide.toFixed(1)}%. The Q4 margin guide of ${Q4_OPM.toFixed(1)}% is the next test of costs.`,
    },
  ],
  watch: {
    title: `Next report: does growth hold near ${q4GrowthGuide.toFixed(1)}% while the margin lands near ${Q4_OPM.toFixed(0)}%?`,
    text:
      `Netflix guides Q4 revenue of $${Q4_REV.toFixed(2)}B and an operating margin of ${Q4_OPM.toFixed(1)}%, which includes about 1.2 points of cost from the job cuts. The report expected around Jan 19, 2027 (date not yet confirmed) usually also gives the outlook for the next year.`,
    href: "#signals",
    hrefLabel: "See all signals to watch",
  },
  source:
    "Sources: Netflix Q3 2026 and Q3 2025 shareholder letters (income statements and cash flow statements, Oct 20, 2026 and Oct 21, 2025); Nielsen’s August 2026 Gauge as reported by TheWrap and Tubefilter; press coverage of the Brazilian tax expense (Variety, Zacks). Other costs of revenue are calculated by Scope as cost of revenues minus content amortization. The middle bar for Q3 2025 is a Scope estimate. Shares are rounded to one decimal, so a bar can differ from 100% by 0.1.",
};

export const netflixPage: CompanyPageData = {
  hero,
  summary,
  scoreReasons,
  spotlight,
  whatChanged,
  signalsToWatch,
  whereMoneyComes,
  financialHighlights,
  valuation,
  profitHistory,
  cashAndReturns,
  strengthsRisks,
  moatEcosystem,
  competitors,
  sourcesMethod,
  bottomLine,
  closing,
};