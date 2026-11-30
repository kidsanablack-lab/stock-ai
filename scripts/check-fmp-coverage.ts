// Tests, for each ticker, whether the FMP plan returns everything the page generator needs.
// It does NOT write data/raw and does NOT change any page. It only reports.
//
// Run:
//   npx tsx --env-file=.env.local scripts/check-fmp-coverage.ts AVGO NFLX META
//   npx tsx --env-file=.env.local scripts/check-fmp-coverage.ts --file tickers.txt
//   npx tsx --env-file=.env.local scripts/check-fmp-coverage.ts --file tickers.txt --concurrency 2
//
// tickers.txt: tickers separated by spaces, commas or new lines. A line may have a # comment.
//
// Output:
//   - a table in the terminal
//   - data/coverage/fmp-coverage.json  (every detail)
//   - data/coverage/usable.txt         (OK and PARTIAL tickers, one per line)
//   - data/coverage/blocked.txt        (BLOCKED and UNUSABLE tickers, with the reason)
//
// Status:
//   OK        every required endpoint answered with enough rows, no warning
//   PARTIAL   usable, but an optional endpoint is missing or a check gave a warning (read the notes)
//   UNUSABLE  a required endpoint is empty or too short (for example a new listing with few quarters)
//   BLOCKED   FMP answered "Premium" (or 402/403) on a required endpoint: the plan does not cover this ticker
//
// "Template decision" flags (banks, insurers, energy, non-USD reporters) are listed on their own.
// They do not change the status: you decide those one by one.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const KEY = process.env.FMP_API_KEY;
if (!KEY) throw new Error("FMP_API_KEY not found in .env.local");

/* ---------- Arguments ---------- */

function parseArgs(argv: string[]) {
  const tickers: string[] = [];
  let file: string | null = null;
  let concurrency = 3;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--file") file = argv[++i] ?? null;
    else if (a === "--concurrency") concurrency = Math.max(1, Number(argv[++i]) || 3);
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}`);
    else tickers.push(a);
  }
  if (file) {
    if (!existsSync(file)) throw new Error(`File not found: ${file}`);
    const text = readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.replace(/#.*$/, ""))
      .join(" ");
    tickers.push(...text.split(/[\s,]+/));
  }
  const list = [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean))];
  if (list.length === 0) throw new Error("Give tickers (for example AVGO NFLX) or --file tickers.txt");
  return { tickers: list, concurrency };
}

/* ---------- FMP calls ---------- */

type Row = Record<string, unknown>;
type Fetched =
  | { kind: "ok"; rows: Row[] }
  | { kind: "premium"; msg: string }
  | { kind: "rate" }
  | { kind: "error"; msg: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(path: string): Promise<Fetched> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://financialmodelingprep.com/stable/${path}&apikey=${KEY}`);
      const text = await res.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        /* keep the text */
      }
      if (Array.isArray(body)) return { kind: "ok", rows: body as Row[] };
      const msg = (typeof body === "string" ? body : JSON.stringify(body)).slice(0, 160);
      if (res.status === 429 || /limit reach|too many requests|rate limit/i.test(msg)) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      if (res.status === 402 || res.status === 403 || /premium|subscription|upgrade|special endpoint|not available/i.test(msg)) {
        return { kind: "premium", msg };
      }
      return { kind: "error", msg: `HTTP ${res.status} ${msg}` };
    } catch (e) {
      if (attempt === 3) return { kind: "error", msg: (e as Error).message };
      await sleep(1000);
    }
  }
  return { kind: "rate" };
}

// Same trick as fetch-company-data.ts: the plan gives few rows per call, so ask each fiscal quarter separately.
async function getQuarters(path: string): Promise<Fetched> {
  const parts = await Promise.all(["Q1", "Q2", "Q3", "Q4"].map((q) => get(`${path}&period=${q}&limit=2`)));
  const bad = parts.find((p) => p.kind !== "ok");
  if (bad) return bad;
  const seen = new Set<string>();
  const rows = parts
    .flatMap((p) => (p.kind === "ok" ? p.rows : []))
    .filter((r) => {
      const d = String(r.date);
      if (seen.has(d)) return false;
      seen.add(d);
      return true;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return { kind: "ok", rows };
}

/* ---------- What the generator needs ---------- */

type Spec = { key: string; required: boolean; min: number; why: string; run: (s: string) => Promise<Fetched> };

const SPECS: Spec[] = [
  { key: "quote", required: true, min: 1, why: "price and market cap", run: (s) => get(`quote?symbol=${s}`) },
  { key: "incA", required: true, min: 5, why: "5 fiscal years of income statements", run: (s) => get(`income-statement?symbol=${s}&period=annual&limit=5`) },
  { key: "balA", required: true, min: 5, why: "5 fiscal years of balance sheets", run: (s) => get(`balance-sheet-statement?symbol=${s}&period=annual&limit=5`) },
  { key: "cfA", required: true, min: 5, why: "5 fiscal years of cash flow statements", run: (s) => get(`cash-flow-statement?symbol=${s}&period=annual&limit=5`) },
  { key: "incQ", required: true, min: 5, why: "at least 5 quarters of income statements", run: (s) => getQuarters(`income-statement?symbol=${s}`) },
  { key: "cfQ", required: true, min: 5, why: "5 quarters of cash flow statements", run: (s) => get(`cash-flow-statement?symbol=${s}&period=quarter&limit=5`) },
  { key: "ratios", required: true, min: 3, why: "P/E history at fiscal year ends", run: (s) => get(`ratios?symbol=${s}&period=annual&limit=5`) },
  { key: "target", required: true, min: 1, why: "analyst price targets", run: (s) => get(`price-target-consensus?symbol=${s}`) },
  { key: "metrics", required: false, min: 1, why: "EV/EBITDA history (Scope Score input)", run: (s) => get(`key-metrics?symbol=${s}&period=annual&limit=5`) },
  { key: "estimates", required: false, min: 3, why: "analyst revenue forecast (Scope Score input)", run: (s) => get(`analyst-estimates?symbol=${s}&period=annual&page=0&limit=10`) },
  { key: "profile", required: false, min: 1, why: "sector and industry (template flag)", run: (s) => get(`profile?symbol=${s}`) },
];

/* ---------- Checks on the data itself ---------- */

const n = (row: Row | undefined, ...names: string[]): number | null => {
  if (!row) return null;
  for (const k of names) {
    const v = row[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
};

type Endpoint = { key: string; required: boolean; status: "ok" | "short" | "empty" | "premium" | "error"; rows: number; note: string };

type TickerResult = {
  ticker: string;
  status: "OK" | "PARTIAL" | "UNUSABLE" | "BLOCKED";
  endpoints: Endpoint[];
  warnings: string[]; // change the status to PARTIAL
  info: string[]; // do not change the status
  templateFlags: string[]; // you decide these one by one
  price: number | null;
  latestQuarter: string | null;
  fiscalYearEnd: string | null;
};

function sanity(data: Record<string, Row[]>, result: TickerResult) {
  const incA = [...(data.incA ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const cfA = [...(data.cfA ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const incQ = data.incQ ?? []; // newest first
  const price = n(data.quote?.[0], "price");

  // 1. Stock split mixed in: EPS x diluted shares must be close to net income in every year.
  incA.forEach((r) => {
    const eps = n(r, "epsDiluted", "epsdiluted", "eps");
    const sh = n(r, "weightedAverageShsOutDil", "weightedAverageShsOut");
    const ni = n(r, "netIncome");
    if (eps !== null && sh !== null && ni !== null && ni !== 0 && Math.abs((eps * sh) / ni - 1) > 0.1) {
      result.warnings.push(`EPS x shares does not match net income in ${String(r.date).slice(0, 4)} (split mixed in?)`);
    }
  });
  // Share count jumping between years is the other sign of a split.
  for (let i = 1; i < incA.length; i++) {
    const a = n(incA[i - 1], "weightedAverageShsOutDil", "weightedAverageShsOut");
    const b = n(incA[i], "weightedAverageShsOutDil", "weightedAverageShsOut");
    if (a && b && (b / a > 3 || a / b > 3)) {
      result.warnings.push(`diluted shares jump ${(b / a).toFixed(1)}x between ${String(incA[i - 1].date).slice(0, 4)} and ${String(incA[i].date).slice(0, 4)} (split?)`);
    }
  }

  // 2. Analyst targets on the wrong price basis.
  const t = data.target?.[0];
  const hi = n(t, "targetHigh");
  const cons = n(t, "targetConsensus");
  if (price && hi !== null && hi > price * 6) result.warnings.push(`analyst target high $${hi.toFixed(0)} is more than 6x the price $${price.toFixed(2)}`);
  if (price && cons !== null && cons < price * 0.2) result.warnings.push(`analyst consensus $${cons.toFixed(0)} is below 0.2x the price $${price.toFixed(2)}`);

  // 3. Free cash flow in the first year: no 5-year growth rate exists.
  const fcf0 = cfA.length ? n(cfA[0], "freeCashFlow") : null;
  if (fcf0 !== null && fcf0 <= 0) result.info.push("free cash flow is not positive in the first saved year (growth uses the last 3 years)");
  const fcfLatest = cfA.length ? n(cfA[cfA.length - 1], "freeCashFlow") : null;
  if (fcfLatest !== null && fcfLatest <= 0) result.warnings.push("latest annual free cash flow is not positive (no DCF fair value, needs the noFair block)");

  // 4. Old data.
  const lq = String(incQ[0]?.date ?? "");
  if (lq) {
    const days = Math.round((Date.now() - new Date(lq).getTime()) / 86400000);
    if (days > 150) result.warnings.push(`latest quarter ${lq} is ${days} days old`);
  }

  // 5. Years should be about one year apart, and the latest year should end within 15 months.
  for (let i = 1; i < incA.length; i++) {
    const gap = (new Date(String(incA[i].date)).getTime() - new Date(String(incA[i - 1].date)).getTime()) / 86400000;
    if (gap < 330 || gap > 400) result.warnings.push(`fiscal years ${incA[i - 1].date} and ${incA[i].date} are ${Math.round(gap)} days apart (changed year end?)`);
  }

  // 6. Template flags: metrics that do not work for every kind of company.
  const p = data.profile?.[0];
  const sector = String(p?.sector ?? "");
  const industry = String(p?.industry ?? "");
  if (/financial/i.test(sector) && /bank|insurance|capital markets|asset management|credit/i.test(industry)) result.templateFlags.push(`financial company (${industry}): margins, free cash flow and net debt do not apply`);
  if (/energy/i.test(sector)) result.templateFlags.push(`energy (${industry}): capital spending and margins swing with prices`);
  if (/real estate/i.test(sector)) result.templateFlags.push(`real estate (${industry}): free cash flow and P/E are not the usual measures (FFO)`);
  const cur = String(incA[incA.length - 1]?.reportedCurrency ?? "");
  if (cur && cur !== "USD") result.templateFlags.push(`reports in ${cur}, not USD`);
  if (p && p.isAdr === true) result.templateFlags.push("ADR");

  result.price = price;
  result.latestQuarter = lq || null;
  result.fiscalYearEnd = incA.length ? String(incA[incA.length - 1].date) : null;
}

async function checkTicker(ticker: string): Promise<TickerResult> {
  const result: TickerResult = { ticker, status: "OK", endpoints: [], warnings: [], info: [], templateFlags: [], price: null, latestQuarter: null, fiscalYearEnd: null };
  const data: Record<string, Row[]> = {};

  // The quote goes first. If FMP says "Premium" there, nothing else is worth asking.
  const first = SPECS[0];
  const q = await first.run(ticker);
  if (q.kind === "premium") {
    result.status = "BLOCKED";
    result.endpoints.push({ key: first.key, required: true, status: "premium", rows: 0, note: q.msg });
    return result;
  }

  const rest = await Promise.all(SPECS.slice(1).map(async (s) => ({ spec: s, res: await s.run(ticker) })));
  const all = [{ spec: first, res: q }, ...rest];

  for (const { spec, res } of all) {
    let ep: Endpoint;
    if (res.kind === "premium") ep = { key: spec.key, required: spec.required, status: "premium", rows: 0, note: res.msg };
    else if (res.kind === "error" || res.kind === "rate") ep = { key: spec.key, required: spec.required, status: "error", rows: 0, note: res.kind === "error" ? res.msg : "rate limit, try again with --concurrency 1" };
    else {
      data[spec.key] = res.rows;
      const rows = res.rows.length;
      ep = rows === 0
        ? { key: spec.key, required: spec.required, status: "empty", rows, note: spec.why }
        : rows < spec.min
          ? { key: spec.key, required: spec.required, status: "short", rows, note: `${rows} rows, needs ${spec.min} (${spec.why})` }
          : { key: spec.key, required: spec.required, status: "ok", rows, note: "" };
    }
    result.endpoints.push(ep);
  }

  const requiredBad = result.endpoints.filter((e) => e.required && e.status !== "ok");
  const optionalBad = result.endpoints.filter((e) => !e.required && e.status !== "ok");

  if (requiredBad.some((e) => e.status === "premium")) result.status = "BLOCKED";
  else if (requiredBad.length > 0) result.status = "UNUSABLE";
  else {
    sanity(data, result);
    result.status = optionalBad.length > 0 || result.warnings.length > 0 ? "PARTIAL" : "OK";
  }
  return result;
}

/* ---------- Run ---------- */

function reason(r: TickerResult): string {
  const bad = r.endpoints.filter((e) => e.status !== "ok" && (e.required || r.status === "PARTIAL"));
  const parts = bad.map((e) => `${e.key}: ${e.status}${e.note ? ` (${e.note.slice(0, 70)})` : ""}`);
  return [...parts, ...r.warnings].join("; ");
}

async function main() {
  const { tickers, concurrency } = parseArgs(process.argv.slice(2));
  console.log(`Checking ${tickers.length} tickers, ${concurrency} at a time. Each ticker uses about 14 API calls (1 if blocked).\n`);

  const results: TickerResult[] = new Array(tickers.length);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < tickers.length) {
      const i = next++;
      results[i] = await checkTicker(tickers[i]);
      done++;
      const r = results[i];
      console.log(`[${done}/${tickers.length}] ${r.ticker.padEnd(7)} ${r.status}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tickers.length) }, worker));

  const by = (s: TickerResult["status"]) => results.filter((r) => r.status === s);
  console.log("\n" + "Ticker".padEnd(8) + "Status".padEnd(10) + "Price".padStart(10) + "  Latest Q    Notes");
  for (const r of results) {
    console.log(
      r.ticker.padEnd(8) + r.status.padEnd(10) + (r.price === null ? "-" : r.price.toFixed(2)).padStart(10) + "  " + (r.latestQuarter ?? "-").padEnd(10) + "  " + reason(r),
    );
  }

  console.log(`\nSummary: ${by("OK").length} OK, ${by("PARTIAL").length} PARTIAL, ${by("UNUSABLE").length} UNUSABLE, ${by("BLOCKED").length} BLOCKED (plan does not cover them)`);
  if (by("BLOCKED").length) console.log("BLOCKED:  " + by("BLOCKED").map((r) => r.ticker).join(", "));
  if (by("UNUSABLE").length) console.log("UNUSABLE: " + by("UNUSABLE").map((r) => r.ticker).join(", "));

  const flagged = results.filter((r) => r.templateFlags.length > 0);
  if (flagged.length) {
    console.log("\nNeed a template decision from you (one by one):");
    for (const r of flagged) console.log(`  ${r.ticker.padEnd(7)} ${r.templateFlags.join("; ")}`);
  }

  const infoRows = results.filter((r) => r.info.length > 0);
  if (infoRows.length) {
    console.log("\nFor your information (no action needed, the generator handles them):");
    for (const r of infoRows) console.log(`  ${r.ticker.padEnd(7)} ${r.info.join("; ")}`);
  }

  mkdirSync("data/coverage", { recursive: true });
  writeFileSync("data/coverage/fmp-coverage.json", JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 1));
  writeFileSync("data/coverage/usable.txt", [...by("OK"), ...by("PARTIAL")].map((r) => r.ticker).join("\n") + "\n");
  writeFileSync("data/coverage/blocked.txt", [...by("BLOCKED"), ...by("UNUSABLE")].map((r) => `${r.ticker}\t${r.status}\t${reason(r)}`).join("\n") + "\n");
  console.log("\nSaved: data/coverage/fmp-coverage.json, usable.txt, blocked.txt");
}

main();