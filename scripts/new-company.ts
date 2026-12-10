/* eslint-disable @typescript-eslint/no-explicit-any */
// Starts a new company page: checks the saved data, then writes content/companies/<slug>.json with
// generic wording filled in and "TODO" where only a person or an AI can know the answer.
//
// Run order for one new company:
//   1. npx tsx --env-file=.env.local scripts/check-fmp-coverage.ts V           (is the company covered by the plan?)
//   2. npx tsx --env-file=.env.local scripts/fetch-company-data.ts V           (saves data/raw and data/computed, with the profile)
//   3. npx tsx --env-file=.env.local scripts/new-company.ts V visa             (this script)
//      npx tsx --env-file=.env.local scripts/new-company.ts XOM exxon --template energy
//   4. fill in every TODO in content/companies/visa.json
//   5. npx tsx --env-file=.env.local scripts/build-company.ts visa             (the build says what is still missing)
//   6. npx tsx --env-file=.env.local scripts/review-company.ts visa            (numbers to check by eye)
//   7. npx tsx --env-file=.env.local scripts/seed-company.ts visa
//
// Options: --template <standard|energy>  the kind of page (default standard). The script compares it with the sector and industry
//                                        saved in data/raw (the "profile") and stops when they do not match.
//          --force  write the file even when a check failed, or replace an existing content file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { peAtYearEnd } from "../lib/company-data/peHistory";
import { fcfGrowthRate, guardSplit, guardTargets } from "../lib/company-gen/guards";
import { buildSkeleton } from "../lib/company-gen/skeleton";
import { BUILT_TEMPLATES, TEMPLATES } from "../lib/company-gen/templates";
import { factsOf, rawOf } from "../shared/peers";

const argv = process.argv.slice(2);
const force = argv.includes("--force");
let template = "standard";
const rest: string[] = [];
for (let k = 0; k < argv.length; k++) {
  if (argv[k] === "--template") {
    template = argv[k + 1] ?? "";
    k++;
  } else rest.push(argv[k]);
}
const [ticker, slug] = rest.filter((a) => !a.startsWith("--"));
const badFlags = rest.filter((a) => a.startsWith("--") && a !== "--force");
if (badFlags.length) throw new Error(`Unknown option: ${badFlags.join(", ")}. Options: --template <kind>, --force`);
if (!ticker || !slug) {
  console.log("Usage: npx tsx --env-file=.env.local scripts/new-company.ts <TICKER> <slug> [--template standard|energy] [--force]");
  console.log("Example: npx tsx --env-file=.env.local scripts/new-company.ts V visa");
  console.log("Example: npx tsx --env-file=.env.local scripts/new-company.ts XOM exxon --template energy");
  process.exit(1);
}
if (ticker !== ticker.toUpperCase()) throw new Error("The ticker must be upper case, for example V");
if (!/^[a-z0-9-]+$/.test(slug)) throw new Error("The slug must be lower case letters, digits and '-', for example visa");
if (!(TEMPLATES as readonly string[]).includes(template)) throw new Error(`--template "${template}" is not known. Use one of: ${TEMPLATES.join(", ")}.`);

const outFile = path.join(process.cwd(), "content", "companies", `${slug}.json`);
if (existsSync(outFile) && !force) {
  console.error(`content/companies/${slug}.json already exists. Use --force to replace it.`);
  process.exit(1);
}

const raw: any = rawOf(ticker); // stops with the fetch command when the file is missing
const facts = factsOf(ticker);
const computedFile = path.join(process.cwd(), "data", "computed", `${ticker}.json`);
if (!existsSync(computedFile)) {
  console.error(`data/computed/${ticker}.json does not exist. Run: npx tsx --env-file=.env.local scripts/fetch-company-data.ts ${ticker}`);
  process.exit(1);
}
const computed: Record<string, number | null> = JSON.parse(readFileSync(computedFile, "utf8")).computed ?? {};

/* ---------- Checks (all of them run, so you see every problem at once) ---------- */
type Result = { level: "PASS" | "WARN" | "FAIL"; name: string; note: string };
const results: Result[] = [];
function check(name: string, fn: () => string | { warn: string }) {
  try {
    const r = fn();
    if (typeof r === "string") results.push({ level: "PASS", name, note: r });
    else results.push({ level: "WARN", name, note: r.warn });
  } catch (e) {
    results.push({ level: "FAIL", name, note: (e as Error).message.replace(new RegExp(`^${slug}: `), "") });
  }
}
const nn = (a: (number | null)[]) => a.filter((x): x is number => x !== null);

/** Which kind of page a company needs, from its sector and industry (FMP profile) and its reporting currency. */
function kindFromProfile(sector: string, industry: string, currency: string): string {
  if (currency && currency !== "USD") return "foreign";
  if (/financial/i.test(sector) && /insurance/i.test(industry)) return "insurance";
  // "Credit Services" (Visa, Mastercard, PayPal, but also card lenders) is left as "standard" on purpose: Visa is built as standard.
  // A lender in that industry needs a decision by hand, so the script does not guess.
  if (/financial/i.test(sector) && /bank|capital markets|asset management|mortgage/i.test(industry)) return "bank";
  if (/energy/i.test(sector)) return "energy";
  if (/real estate/i.test(sector)) return "realEstate";
  return "standard";
}

check("Page kind (template) is built", () => {
  if (!BUILT_TEMPLATES.includes(template)) throw new Error(`template "${template}" is not built yet. Built: ${BUILT_TEMPLATES.join(", ")}.`);
  return `template "${template}"`;
});
check("Page kind matches the company profile", () => {
  const p = (raw.profile ?? [])[0];
  if (!p || (!p.sector && !p.industry)) {
    return { warn: `data/raw/${ticker}.json has no profile (sector and industry), so the page kind cannot be checked. Re-run fetch-company-data.ts ${ticker}, or check by hand.` };
  }
  const cur = String(raw.incA?.[0]?.reportedCurrency ?? p.currency ?? "USD");
  const kind = kindFromProfile(String(p.sector ?? ""), String(p.industry ?? ""), cur);
  if (kind !== template) {
    throw new Error(`the profile says ${p.sector ?? "-"} / ${p.industry ?? "-"} (${cur}), which looks like "${kind}", but the template is "${template}". Use --template ${kind} if it is built, or decide the template first.`);
  }
  return `${p.sector ?? "-"} / ${p.industry ?? "-"}`;
});
check("Reporting currency is USD", () => {
  const cur = String(raw.incA?.[0]?.reportedCurrency ?? "");
  if (cur && cur !== "USD") throw new Error(`reports in ${cur}. A company that reports in another currency needs a template decision (like TSMC).`);
  return cur || "not stated, assumed USD";
});
check("Enough history (5 fiscal years, 5 quarters)", () => {
  if (facts.years.length < 5) throw new Error(`only ${facts.years.length} fiscal years saved`);
  if (facts.quarters.revenue.length < 5 || facts.fcfQuarters.length < 5) throw new Error("fewer than 5 quarters saved");
  return `${facts.years.length} years, ${facts.quarters.revenue.length} quarters`;
});
check("No stock split mixed into the data", () => {
  guardSplit(slug, ticker, facts);
  return "EPS x shares matches net income in every year";
});
check("Analyst targets are on the same price basis", () => {
  const t = guardTargets(slug, facts.price ?? 0, raw);
  return `low $${t.low}, average $${t.avg}, high $${t.high} against price $${(facts.price ?? 0).toFixed(2)}`;
});
check("P/E exists (positive EPS) and has a history", () => {
  const eps = facts.ttm.eps;
  if (eps === null || !(eps > 0)) throw new Error("last-12-month EPS is not positive, so a P/E page cannot be built");
  const h = peAtYearEnd(raw);
  if (h.length === 0) throw new Error("no P/E history (ratios) in data/raw");
  return `P/E ${(facts.price! / eps).toFixed(1)}×, ${h.length} year-end values`;
});
check("Free cash flow allows a fair value", () => {
  const f = facts.ttm.fcf;
  const annual = nn(facts.fcf);
  if (template === "energy") {
    // The energy page starts the fair value from the average yearly free cash flow (dcf.startFcf "avg5y").
    const avg = annual.length ? annual.reduce((a, b) => a + b, 0) / annual.length : null;
    if (avg === null || !(avg > 0)) throw new Error(`the average yearly free cash flow of the saved years is not positive (${avg === null ? "no data" : avg.toFixed(1) + "B"}): the fair value model cannot run. The page needs a valuation.noFair block.`);
    const g = fcfGrowthRate(slug, annual, facts.years);
    const ttmText = f === null ? "n/a" : `${f.toFixed(1)}B`;
    return `average yearly free cash flow ${avg.toFixed(1)}B over ${annual.length} years (last 12 months ${ttmText}); yearly growth ${g.value}% (${g.label})`;
  }
  if (f === null || !(f > 0)) throw new Error("last-12-month free cash flow is not positive: the fair value model cannot run. The page needs a valuation.noFair block.");
  const g = fcfGrowthRate(slug, annual, facts.years);
  return `free cash flow ${f.toFixed(1)}B; yearly growth ${g.value}% (${g.label})`;
});
check("Scope Score inputs complete", () => {
  const need = Object.entries(computed).filter(([k, v]) => v === null && k !== "topProductShare" && k !== "growthForecast").map(([k]) => k);
  if (need.length) throw new Error(`missing in data/computed/${ticker}.json: ${need.join(", ")}`);
  return computed.growthForecast === null ? "complete (no analyst growth forecast: its weight is spread)" : "complete";
});
check("Looks like a standard (non-financial) company", () => {
  const gross = nn(facts.grossProfit);
  if (gross.length === 0) return { warn: "no gross profit in the data. Banks and insurers look like this. Check the company is not one: those need a template decision." };
  return "has gross profit";
});

/* ---------- One-time item hints (not facts: places to look) ---------- */
const hints: string[] = [];
{
  const q = facts.quarters;
  const rows = q.date.map((d, i) => {
    const rev = q.revenue[i];
    const opm = q.operatingMargin[i];
    const ni = q.netIncome[i];
    return rev !== null && opm !== null && ni !== null ? { d, op: (rev * opm) / 100, ni } : null;
  });
  const ok = rows.filter((r): r is { d: string; op: number; ni: number } => r !== null && r.op > 0);
  const ratios = ok.map((r) => r.ni / r.op).sort((a, b) => a - b);
  if (ratios.length >= 4) {
    const med = ratios[Math.floor(ratios.length / 2)];
    for (const r of ok) {
      const x = r.ni / r.op;
      if (Math.abs(x / med - 1) > 0.35) hints.push(`${r.d}: net income is ${(x * 100).toFixed(0)}% of operating income (typical ${(med * 100).toFixed(0)}%). Look for a one-time gain, charge or tax item.`);
    }
  }
}

/* ---------- Print the checks ---------- */
console.log(`\nChecks for ${ticker} (${raw.quote?.[0]?.name ?? "name not saved"}), template "${template}"\n`);
for (const r of results) console.log(`  ${r.level.padEnd(5)} ${r.name}\n         ${r.note}`);
const failed = results.filter((r) => r.level === "FAIL");
console.log(`\n${results.filter((r) => r.level === "PASS").length} passed, ${results.filter((r) => r.level === "WARN").length} warnings, ${failed.length} failed.`);
if (hints.length) {
  console.log("\nPossible one-time items (hints from the numbers, not facts. Confirm in the filing before adding to oneTimeItems):");
  for (const h of hints) console.log("  - " + h);
}

/* ---------- Fact sheet to help whoever fills the TODOs ---------- */
const f = (v: number | null, d = 1) => (v === null ? "-" : v.toFixed(d));
console.log("\nData sheet (billions, from data/raw)");
console.log(`  price ${f(facts.price, 2)}, market cap ${f(facts.marketCap)}, fiscal year end ${facts.fiscalYearEnd}, latest quarter ${facts.latestQuarter}`);
console.log(`  last 12 months: revenue ${f(facts.ttm.revenue)}, growth ${f(facts.ttm.growth)}%, operating income ${f(facts.ttm.operatingIncome)}, net income ${f(facts.ttm.netIncome)}, free cash flow ${f(facts.ttm.fcf)}, EPS ${f(facts.ttm.eps, 2)}`);
console.log("  years:    " + facts.years.map((y, i) => `${y} rev ${f(facts.revenue[i])} / op ${f(facts.operatingIncome[i])} / fcf ${f(facts.fcf[i])}`).join("\n            "));
console.log("  quarters: " + facts.quarters.date.map((d, i) => `${d} rev ${f(facts.quarters.revenue[i])} (${f(facts.quarters.yoy[i])}% yoy), margin ${f(facts.quarters.operatingMargin[i])}%`).join("\n            "));

/* ---------- Write the skeleton ---------- */
const FINANCIAL_FAIL = failed.length > 0;
if (FINANCIAL_FAIL && !force) {
  console.log("\nNo file written, because a check failed. Fix the data (or decide the template), or run again with --force to write the skeleton anyway.");
  process.exit(1);
}

const quote = raw.quote?.[0] ?? {};
const shortName =
  String(quote.name ?? ticker)
    .replace(/^The\s+/i, "")
    .replace(/[,.]?\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.?|Ltd\.?|plc|Holdings?|Group|Class [A-Z])\b.*$/i, "")
    .trim() || ticker;

function fiscalQuarter(qDate: string, fyeDate: string) {
  const [qy, qm] = qDate.split("-").map(Number);
  const fm = Number(fyeDate.split("-")[1]);
  const diff = (qm - fm + 12) % 12;
  const qn = diff === 0 ? 4 : Math.max(1, Math.min(4, Math.round(diff / 3)));
  const fy = qm > fm ? qy + 1 : qy;
  return { qn, fy, calendar: fm === 12 };
}
const lastQ = fiscalQuarter(facts.latestQuarter, facts.fiscalYearEnd);
const latestQuarterName = lastQ.calendar ? `Q${lastQ.qn} ${lastQ.fy}` : `Q${lastQ.qn} FY${String(lastQ.fy).slice(2)}`;
const bars = facts.quarters.date.slice(-4).map((d) => {
  const x = fiscalQuarter(d, facts.fiscalYearEnd);
  return { quarter: `Q${x.qn}`, fy: `FY${String(x.fy).slice(2)}` };
});

const skeleton = buildSkeleton({
  ticker,
  shortName,
  priceDate: String(raw.fetchedAt).slice(0, 10),
  updated: new Date().toISOString().slice(0, 10),
  latestQuarterName,
  bars,
  template,
});
mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(skeleton, null, 2) + "\n");
console.log(`\nWrote content/companies/${slug}.json`);
console.log(`  template "${template}", short name "${shortName}", latest quarter "${latestQuarterName}" (check both), price date ${skeleton.meta.priceDate} (taken from the fetch time: check it).`);
console.log(`Next: fill in every TODO (the list is at the top of the file under "_todo"), then:`);
console.log(`  npx tsx --env-file=.env.local scripts/build-company.ts ${slug}`);