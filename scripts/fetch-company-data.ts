/* eslint-disable @typescript-eslint/no-explicit-any */
// Pulls raw numbers for one company from FMP, saves them, and computes the Scope Score inputs.
// It does NOT change any page. It prints a comparison with the numbers currently in lib/scope-score/inputs.ts.
//
// Run:  npx tsx --env-file=.env.local scripts/fetch-company-data.ts AAPL
//       npx tsx --env-file=.env.local scripts/fetch-company-data.ts MSFT
//       npx tsx --env-file=.env.local scripts/fetch-company-data.ts AAPL --force     (save even when a call failed)
//
// Safety: when a call that the page needs fails (an error from the API, or an empty answer), NOTHING is saved and the old
// files stay as they are. The price targets, the analyst estimates and the profile are optional: a company can have none of them.
// The profile (sector and industry) is saved in data/raw as "profile". scripts/new-company.ts uses it to check the company kind.
// Before saving, the script prints what changes against the file that is already saved (newest quarter, price).
// Exit codes: 0 saved, 1 failed (nothing saved), 2 blocked (FMP says Premium for this ticker, one call used).
// Commit data/raw and data/computed before you fetch, so a bad fetch can always be undone.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { appleScore, microsoftScore } from "../lib/scope-score/inputs";
import type { RawInputs } from "../lib/scope-score/calculate";
import { CASH_INCLUDES_LONG_TERM_INVESTMENTS } from "../lib/company-data/policy";

const KEY = process.env.FMP_API_KEY;
const cliArgs = process.argv.slice(2);
const force = cliArgs.includes("--force");
const ticker = (cliArgs.find((a) => !a.startsWith("--")) ?? "").toUpperCase();
if (!KEY) throw new Error("FMP_API_KEY not found in .env.local");
if (!ticker) throw new Error("Give a ticker, for example: AAPL");

const CURRENT: Record<string, RawInputs> = { AAPL: appleScore.raw, MSFT: microsoftScore.raw };

type Row = Record<string, unknown>;
const warnings: string[] = [];
const failedLabels: string[] = [];
// A company may have no price target, no analyst estimates and no profile. Everything else is needed by the page.
const OPTIONAL_PREFIXES = ["price target", "analyst estimates", "profile"];

async function get(label: string, path: string): Promise<Row[]> {
  try {
    const res = await fetch(`https://financialmodelingprep.com/stable/${path}&apikey=${KEY}`);
    const body = await res.json();
    if (!Array.isArray(body)) {
      warnings.push(`${label}: HTTP ${res.status} ${JSON.stringify(body).slice(0, 120)}`);
      failedLabels.push(label);
      return [];
    }
    return body as Row[];
  } catch (e) {
    warnings.push(`${label}: ${(e as Error).message}`);
    failedLabels.push(label);
    return [];
  }
}

// The free plan allows only 5 rows per call, and ignores page=1. So we ask for each fiscal quarter
// separately (Q1, Q2, Q3, Q4), two years each, and join them: 8 quarters, newest first.
async function getQuarters(label: string, path: string): Promise<Row[]> {
  const parts = await Promise.all(["Q1", "Q2", "Q3", "Q4"].map((q) => get(`${label} ${q}`, `${path}&period=${q}&limit=2`)));
  const seen = new Set<string>();
  return parts.flat()
    .filter((r) => { const d = String(r.date); if (seen.has(d)) return false; seen.add(d); return true; })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

// Read a number from a row, trying several possible field names.
function n(row: Row | undefined, ...names: string[]): number | null {
  if (!row) return null;
  for (const k of names) {
    const v = row[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}
const sum = (a: (number | null)[]) => (a.some((x) => x === null) ? null : (a as number[]).reduce((x, y) => x + y, 0));
const B = 1e9;
const r2 = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);

async function main() {
  const s = ticker;
  // The quote goes first. When FMP answers "Premium", the plan does not cover this ticker: stop after this one call and save nothing
  // (exit code 2, so scripts/fetch-many.ts can tell "blocked" from "failed"). Without this, a blocked ticker would use all 14 calls.
  const quote = await get("quote", `quote?symbol=${s}`);
  if (quote.length === 0 && warnings.some((w) => /premium|special endpoint/i.test(w))) {
    console.error(`\nBLOCKED. ${s}: FMP answers "Premium" for this ticker, so the plan does not cover it. Nothing was saved (1 call used).`);
    process.exit(2);
  }
  const [incA, incQ, balA, cfA, cfQ, ratios, metrics, target, estimates, profile] = await Promise.all([
    get("income annual", `income-statement?symbol=${s}&period=annual&limit=5`),
    getQuarters("income quarterly", `income-statement?symbol=${s}`),
    get("balance annual", `balance-sheet-statement?symbol=${s}&period=annual&limit=5`),
    get("cash flow annual", `cash-flow-statement?symbol=${s}&period=annual&limit=5`),
    get("cash flow quarterly", `cash-flow-statement?symbol=${s}&period=quarter&limit=5`),
    get("ratios", `ratios?symbol=${s}&period=annual&limit=5`),
    get("key metrics", `key-metrics?symbol=${s}&period=annual&limit=5`),
    get("price target", `price-target-consensus?symbol=${s}`),
    get("analyst estimates", `analyst-estimates?symbol=${s}&period=annual&page=0&limit=10`),
    get("profile", `profile?symbol=${s}`),
  ]);

  const rawFile = `data/raw/${s}.json`;
  const computedFile = `data/computed/${s}.json`;
  const fetchedAt = new Date().toISOString();

  // What changes against the file that is already saved.
  let prev: any = null;
  if (existsSync(rawFile)) {
    try { prev = JSON.parse(readFileSync(rawFile, "utf8")); } catch { prev = null; }
  }
  const newest = (rows: Row[] | undefined) => (rows ?? []).map((r) => String(r.date)).sort().pop() ?? null;
  const newQ = newest(incQ), newFy = newest(incA), newPrice = n(quote[0], "price");
  console.log(`\nChange against the saved file${prev ? ` (fetched ${prev.fetchedAt})` : ": there is none, this is the first fetch"}:`);
  if (prev) {
    const oldQ = newest(prev.incQ), oldFy = newest(prev.incA), oldPrice = n((prev.quote ?? [])[0], "price");
    console.log(`  newest quarter   ${oldQ ?? "-"} -> ${newQ ?? "-"}${newQ && oldQ && newQ > oldQ ? "   NEW QUARTER" : ""}`);
    console.log(`  fiscal year end  ${oldFy ?? "-"} -> ${newFy ?? "-"}${newFy && oldFy && newFy > oldFy ? "   NEW FISCAL YEAR (the 10-K is in)" : ""}`);
    console.log(`  price            ${oldPrice ?? "-"} -> ${newPrice ?? "-"}`);
  } else {
    console.log(`  newest quarter ${newQ ?? "-"}, fiscal year end ${newFy ?? "-"}, price ${newPrice ?? "-"}`);
  }

  // Do not overwrite good files with a broken answer.
  const needed: [string, Row[]][] = [
    ["quote", quote], ["income annual", incA], ["income quarterly", incQ], ["balance annual", balA],
    ["cash flow annual", cfA], ["cash flow quarterly", cfQ], ["ratios", ratios], ["key metrics", metrics],
  ];
  const problems: string[] = [];
  for (const l of failedLabels) if (!OPTIONAL_PREFIXES.some((o) => l.startsWith(o))) problems.push(`the call "${l}" failed`);
  for (const [l, rows] of needed) if (rows.length === 0 && !failedLabels.some((f) => f === l || f.startsWith(l + " "))) problems.push(`"${l}" came back empty`);
  if (incQ.length < 5) problems.push(`only ${incQ.length} quarters of income statements came back (the page needs at least 5)`);

  if (problems.length > 0 && !force) {
    console.error(`\nNOT SAVED. ${s}: ${problems.join("; ")}.`);
    if (warnings.length) console.error("Warnings:\n" + warnings.map((w) => " - " + w).join("\n"));
    console.error(`The old files data/raw/${s}.json and data/computed/${s}.json were not touched. Run again later, or use --force to save anyway.`);
    process.exit(1);
  }
  if (problems.length > 0) console.log(`\n--force: saving although ${problems.join("; ")}.`);

  // Save everything as received, so later steps never need to call the API again.
  // The profile is kept only as the few fields that name the kind of company, and an old saved profile is kept when this call gave none.
  const p0 = profile[0] ?? (prev?.profile ?? [])[0];
  const profileSaved = p0 ? [{ symbol: s, companyName: p0.companyName ?? null, sector: p0.sector ?? null, industry: p0.industry ?? null, currency: p0.currency ?? null, isAdr: p0.isAdr ?? null, country: p0.country ?? null }] : [];
  mkdirSync("data/raw", { recursive: true });
  mkdirSync("data/computed", { recursive: true });
  writeFileSync(rawFile, JSON.stringify({ ticker: s, fetchedAt, quote, incA, incQ, balA, cfA, cfQ, ratios, metrics, target, estimates, profile: profileSaved }, null, 1));

  // Newest first in every list.
  const q4 = (rows: Row[], f: (r: Row) => number | null, from = 0) => { const part = rows.slice(from, from + 4); return part.length === 4 ? sum(part.map(f)) : null; };
  const fcfOf = (r: Row) => n(r, "freeCashFlow") ?? ((n(r, "netCashProvidedByOperatingActivities", "operatingCashFlow") ?? NaN) + (n(r, "capitalExpenditure") ?? NaN) || null);
  const revOf = (r: Row) => n(r, "revenue");
  const oiOf = (r: Row) => n(r, "operatingIncome");
  const niOf = (r: Row) => n(r, "netIncome");

  const price = n(quote[0], "price");
  const marketCap = n(quote[0], "marketCap");

  // Trailing 12 months from the 4 newest quarters
  const revTtm = q4(incQ, revOf), revPrev = q4(incQ, revOf, 4);
  const oiTtm = q4(incQ, oiOf), niTtm = q4(incQ, niOf);
  const fcfTtm = q4(cfQ, fcfOf);
  const epsTtm = q4(incQ, (r) => n(r, "epsDiluted", "epsdiluted", "eps"));
  const ebitdaTtm = q4(incQ, (r) => n(r, "ebitda") ?? ((n(r, "operatingIncome") ?? NaN) + (n(r, "depreciationAndAmortization") ?? NaN) || null));

  // Five fiscal years
  const rev5 = incA.map(revOf), oi5 = incA.map(oiOf), ni5 = incA.map(niOf), fcf5 = cfA.map(fcfOf);
  const opm5 = rev5.map((r, i) => (r && oi5[i] !== null ? (oi5[i]! / r) * 100 : null));
  const growthYoY = rev5.slice(0, -1).map((r, i) => (r && rev5[i + 1] ? (r / rev5[i + 1]! - 1) * 100 : null));

  // ROIC = operating income after tax / average (equity + debt)
  const tax0 = (n(incA[0], "incomeTaxExpense") ?? NaN) / (n(incA[0], "incomeBeforeTax") ?? NaN);
  // Scope's rule: debt = loans and bonds only (finance leases left out); cash = cash + short-term investments.
  const debtOf = (b: Row | undefined) => {
    const st = n(b, "shortTermDebt"), lt = n(b, "longTermDebt");
    if (st !== null && lt !== null) return st + lt;
    const total = n(b, "totalDebt");
    return total === null ? null : total - (n(b, "capitalLeaseObligations") ?? 0);
  };
  const cap = (b: Row | undefined) => (n(b, "totalStockholdersEquity", "totalEquity") ?? NaN) + (debtOf(b) ?? NaN);
  const roic = Number.isFinite(tax0) && Number.isFinite(cap(balA[0])) && Number.isFinite(cap(balA[1])) && oi5[0] !== null
    ? ((oi5[0]! * (1 - tax0)) / ((cap(balA[0]) + cap(balA[1])) / 2)) * 100 : null;

  const debt = debtOf(balA[0]);
  const debtWithLeases = n(balA[0], "totalDebt");
  const cash = (n(balA[0], "cashAndShortTermInvestments", "cashAndCashEquivalents") ?? NaN) + (CASH_INCLUDES_LONG_TERM_INVESTMENTS[s] ? n(balA[0], "longTermInvestments") ?? 0 : 0);
  const ebitdaFy = n(incA[0], "ebitda");

  // Own 5-year average multiples (at fiscal year ends)
  const avg = (a: (number | null)[]) => { const v = a.filter((x): x is number => x !== null && x > 0); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
  const peAvg = avg(ratios.map((r) => n(r, "priceToEarningsRatio", "peRatio")));
  const evAvg = avg(metrics.map((r) => n(r, "evToEBITDA", "enterpriseValueOverEBITDA")));
  const pe = price && epsTtm ? price / epsTtm : null;
  // FMP builds enterprise value as market cap + total debt (leases included) - cash and cash equivalents only.
  // We checked this against their key-metrics rows. Using the same recipe now keeps the comparison with their history fair.
  const cashEq = n(balA[0], "cashAndCashEquivalents");
  const ev = marketCap !== null && debtWithLeases !== null && cashEq !== null ? marketCap + debtWithLeases - cashEq : null;
  const evEbitda = ev && ebitdaTtm ? ev / ebitdaTtm : null;

  // Analyst forecast: revenue growth a year over the next 3 estimated years
  const lastFyDate = String(incA[0]?.date ?? "");
  const future = estimates.filter((r) => String(r.date) > lastFyDate).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const rev3 = n(future[2], "revenueAvg");
  const growthForecast = rev3 && rev5[0] ? (Math.pow(rev3 / rev5[0]!, 1 / 3) - 1) * 100 : null;

  const computed: RawInputs = {
    roic: r2(roic),
    cashConversion: r2(sum(fcf5) !== null && sum(ni5) ? (sum(fcf5)! / sum(ni5)!) * 100 : null),
    marginRange: r2(opm5.every((x) => x !== null) ? Math.max(...(opm5 as number[])) - Math.min(...(opm5 as number[])) : null),
    marketCap: r2(marketCap === null ? null : marketCap / B),
    revenueTtm: r2(revTtm === null ? null : revTtm / B),
    operatingMargin: r2(revTtm && oiTtm !== null ? (oiTtm / revTtm) * 100 : null),
    netMargin: r2(revTtm && niTtm !== null ? (niTtm / revTtm) * 100 : null),
    fcfMargin: r2(revTtm && fcfTtm !== null ? (fcfTtm / revTtm) * 100 : null),
    growthTtm: r2(revTtm && revPrev ? (revTtm / revPrev - 1) * 100 : String(incQ[0]?.date) === lastFyDate && rev5[0] && rev5[1] ? (rev5[0]! / rev5[1]! - 1) * 100 : null),
    growthForecast: r2(growthForecast),
    growthCagr: r2(rev5.length >= 5 && rev5[0] && rev5[4] ? (Math.pow(rev5[0]! / rev5[4]!, 1 / 4) - 1) * 100 : null),
    topProductShare: null, // needs product segment data: stays manual for now
    netDebtEbitda: r2(debt !== null && Number.isFinite(cash) && ebitdaFy ? (debt - cash) / ebitdaFy : null),
    worstGrowth: r2(growthYoY.every((x) => x !== null) && growthYoY.length ? Math.min(...(growthYoY as number[])) : null),
    peVsAvg: r2(pe && peAvg ? pe / peAvg : null),
    evEbitdaVsAvg: r2(evEbitda && evAvg ? evEbitda / evAvg : null),
    fcfYield: r2(marketCap && fcfTtm !== null ? (fcfTtm / marketCap) * 100 : null),
  };
  writeFileSync(computedFile, JSON.stringify({ ticker: s, fetchedAt, computed, extra: { price, pe, peAvg, evEbitda, evAvg, epsTtm, fiscalYearEnd: lastFyDate, latestQuarter: incQ[0]?.date, targetConsensus: n(target[0], "targetConsensus"), targetHigh: n(target[0], "targetHigh"), targetLow: n(target[0], "targetLow") } }, null, 1));

  console.log(`\n${s}: latest fiscal year ${lastFyDate}, latest quarter ${incQ[0]?.date}, price ${price}, ${incQ.length} quarters received`);
  console.log(`Profile: ${profileSaved.length ? `${profileSaved[0].sector ?? "-"} / ${profileSaved[0].industry ?? "-"} (saved)` : "not saved (the call gave nothing, so new-company.ts cannot check the company kind)"}`);
  console.log("Input".padEnd(18), "From API".padStart(10), "In inputs.ts".padStart(14), "  Note");
  const cur = CURRENT[s] ?? {};
  for (const [k, v] of Object.entries(computed)) {
    const old = (cur as Record<string, number | null | undefined>)[k];
    let note = "";
    if (v === null) note = k === "topProductShare" ? "manual" : "MISSING";
    else if (typeof old === "number" && old !== 0) { const d = ((v - old) / Math.abs(old)) * 100; note = Math.abs(d) <= 3 ? "matches" : `differs ${d > 0 ? "+" : ""}${d.toFixed(0)}%`; }
    console.log(k.padEnd(18), String(v ?? "-").padStart(10), String(old ?? "-").padStart(14), " ", note);
  }
  if (warnings.length) console.log("\nWarnings:\n" + warnings.map((w) => " - " + w).join("\n"));
  const b = balA[0] ?? {};
  console.log("\nBalance sheet fields (latest fiscal year, billions), to check how debt and cash are counted:");
  for (const k of ["cashAndCashEquivalents", "shortTermInvestments", "cashAndShortTermInvestments", "longTermInvestments", "shortTermDebt", "longTermDebt", "capitalLeaseObligations", "capitalLeaseObligationsCurrent", "capitalLeaseObligationsNonCurrent", "totalDebt", "netDebt", "totalStockholdersEquity"]) {
    const v = n(b, k);
    console.log("  " + k.padEnd(36), v === null ? "-" : (v / B).toFixed(1));
  }
  const km = metrics[0] ?? {};
  console.log("\nKey metrics row (latest fiscal year end), to check how FMP builds enterprise value:");
  for (const k of ["marketCap", "enterpriseValue", "evToEBITDA", "returnOnInvestedCapital"]) { const v = n(km, k); console.log("  " + k.padEnd(28), v === null ? "-" : k === "marketCap" || k === "enterpriseValue" ? (v / B).toFixed(1) : v.toFixed(2)); }
  console.log("  " + "ebitda (income statement)".padEnd(28), ebitdaFy === null ? "-" : (ebitdaFy / B).toFixed(1));
  console.log(`\nSaved: data/raw/${s}.json and data/computed/${s}.json`);
  console.log("Next: npx tsx --env-file=.env.local scripts/status.ts, then scripts/update-company.ts <slug> for each company that shows STALE.");
}
main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});