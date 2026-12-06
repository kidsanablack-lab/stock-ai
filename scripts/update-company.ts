/* eslint-disable @typescript-eslint/no-explicit-any */
// Prints the update checklist for ONE company after you have fetched new data (scripts/fetch-company-data.ts).
// It only reads. It changes no file and does not touch the database.
//
// Run:  npx tsx --env-file=.env.local scripts/update-company.ts nvidia
//       npx tsx --env-file=.env.local scripts/update-company.ts nvidia --short    (only counts for the text search in part 7)
//       npx tsx --env-file=.env.local scripts/update-company.ts nvidia --text     (also print each text found in part 7)
//
// Two kinds of update, and the list at the end says which one applies:
//   - price-only refresh: data/raw has no quarter newer than meta.latestReportDate. Only the price, the targets and the market cap moved.
//   - new quarter: data/raw has a quarter that ends after meta.latestReportDate. The numbers already include it; the words do not.
//
// What it can and cannot tell you:
//   - Parts 1 to 6 compare the content file with data/raw by DATE. They are exact, apart from the fiscal quarter names:
//     the expected names are worked out from the month the fiscal year ends, which is right for normal fiscal calendars
//     and can be off by one for a company with an unusual 52/53-week year. Treat a MISMATCH as a question, not an error.
//   - Part 7 looks for quarter names, fiscal years and month-year dates in the typed text with a pattern. It finds candidates.
//     It can miss a stale sentence (for example "last quarter") and it lists some that are still correct.
//     meta and the labels of growth.bars are left out of it: parts 1 and 2 cover them.
//   - A number typed in the text (guidance, backlog, debt ...) is never checked against any source here. Use review-company --list.
import { inspectCompany } from "../lib/company-gen/audit";
import { readContent } from "../lib/company-gen/registry";
import { daysBetween, isIsoDate } from "../lib/company-gen/util";
import { factsOf, rawOf } from "../shared/peers";

const VALID_FLAGS = ["--text", "--short"];
const argv = process.argv.slice(2);
const badFlags = argv.filter((a) => a.startsWith("--") && !VALID_FLAGS.includes(a));
if (badFlags.length) {
  console.error(`Unknown option: ${badFlags.join(", ")}. Options: ${VALID_FLAGS.join(", ")}`);
  process.exit(1);
}
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const slug = argv.find((a) => !a.startsWith("--"));
if (!slug) {
  console.error("Usage: npx tsx --env-file=.env.local scripts/update-company.ts <slug> [--short] [--text]");
  process.exit(1);
}

const content: any = readContent(slug);
const meta: any = content?.meta ?? {};
const ticker = String(meta.ticker ?? "");
if (!ticker) throw new Error(`content/companies/${slug}.json has no meta.ticker`);
const raw: any = rawOf(ticker); // stops with the fetch command when the file is missing
const facts = factsOf(ticker);
const audit = inspectCompany(slug, { build: false });

const out: string[] = [];
const p = (s = "") => out.push(s);
// nowActions: needed for any refresh (a price-only one too), or a fault that exists already.
// rollActions: needed only when a new quarter has arrived.
const nowActions: string[] = [];
const rollActions: string[] = [];

/* ---------- Fiscal quarter names (same rule as scripts/new-company.ts) ---------- */
function fiscalQuarter(qDate: string, fyeDate: string) {
  const [qy, qm] = qDate.split("-").map(Number);
  const fm = Number(fyeDate.split("-")[1]);
  const diff = (qm - fm + 12) % 12;
  const qn = diff === 0 ? 4 : Math.max(1, Math.min(4, Math.round(diff / 3)));
  const fy = qm > fm ? qy + 1 : qy;
  return { qn, fy };
}
const fye = facts.fiscalYearEnd;
const calendarYear = Number(fye.split("-")[1]) === 12;
const quarterName = (d: string) => {
  const x = fiscalQuarter(d, fye);
  return calendarYear ? `Q${x.qn} ${x.fy}` : `Q${x.qn} FY${String(x.fy).slice(2)}`;
};
const barLabel = (d: string) => {
  const x = fiscalQuarter(d, fye);
  return { quarter: `Q${x.qn}`, fy: `FY${String(x.fy).slice(2)}` };
};

const quarterDates = facts.quarters.date; // oldest first
const ltmDates = quarterDates.slice(-4);
const newQuarter = isIsoDate(meta.latestReportDate) && facts.latestQuarter > meta.latestReportDate;
const rollNote = newQuarter ? null : "   (no new quarter in data/raw: this part matters when one arrives)";

p(`Update checklist for ${slug} (${ticker}): ${newQuarter ? "NEW QUARTER" : "price-only refresh"}`);

/* ---------- 1. Saved data and the meta block ---------- */
p("");
p("1. Saved data and the meta block");
const fetchedAt = String(raw.fetchedAt ?? "");
const fetchedMs = Date.parse(fetchedAt);
const fetchedDay = Number.isNaN(fetchedMs) ? "" : fetchedAt.slice(0, 10);
const weekday = Number.isNaN(fetchedMs) ? "?" : new Date(fetchedMs).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
const ts = raw.quote?.[0]?.timestamp;
let quoteDay: string | null = null;
if (typeof ts === "number" && Number.isFinite(ts)) quoteDay = new Date(ts > 1e12 ? ts : ts * 1000).toISOString().slice(0, 10);

p(`   data/raw fetched at ${fetchedAt || "?"} (${weekday}, UTC). Quote timestamp: ${quoteDay ?? "not in the saved quote"}. Price ${facts.price ?? "?"}.`);
p(`   newest quarter in data/raw ends ${facts.latestQuarter}; fiscal year end ${facts.fiscalYearEnd}.`);
const incRow = (raw.incQ ?? []).find((r: any) => String(r.date) === facts.latestQuarter);
if (incRow && typeof incRow.filingDate === "string") {
  p(`   filing date of that quarter in data/raw: ${incRow.filingDate} (a hint for meta.latestReportDate: the 10-Q or 10-K can be filed later than the earnings release, so check it).`);
}
p(`   content: priceDate ${meta.priceDate ?? "?"}, updated ${meta.updated ?? "?"}, latestQuarterName "${meta.latestQuarterName ?? "?"}", latestReportDate ${meta.latestReportDate ?? "?"}.`);

if (fetchedDay && isIsoDate(meta.priceDate)) {
  const gap = daysBetween(meta.priceDate, fetchedDay);
  if (Math.abs(gap) > 5) p(`   ! meta.priceDate is ${Math.abs(gap)} days from the fetch: the build will stop until it is set.`);
}
const suggestedPriceDate = quoteDay ?? fetchedDay;
if (suggestedPriceDate && suggestedPriceDate !== meta.priceDate) {
  nowActions.push(`meta.priceDate: ${meta.priceDate ?? "?"} -> ${suggestedPriceDate} (the date of the quote; check that it is a close and not an intraday price)`);
}
if (!quoteDay && (weekday === "Saturday" || weekday === "Sunday")) {
  p("   ! fetched on a weekend and the quote has no timestamp: the price is the last trading day's close, so priceDate must be that trading day, not the fetch day.");
}
if (isIsoDate(meta.updated) && isIsoDate(meta.priceDate) && meta.updated < meta.priceDate) p("   ! meta.updated is earlier than meta.priceDate: the build will stop.");
nowActions.push("meta.updated: the day you finish this update (it must not be earlier than priceDate)");

const expectedName = quarterName(facts.latestQuarter);
if (newQuarter) {
  p(`   NEW QUARTER: data/raw has the quarter ending ${facts.latestQuarter}, after the report date ${meta.latestReportDate}. The numbers already include it; the text still describes "${meta.latestQuarterName}".`);
  rollActions.push(`meta.latestQuarterName: "${meta.latestQuarterName}" -> "${expectedName}"`);
  rollActions.push("meta.latestReportDate: the date the company published the new quarter (take it from the earnings release)");
} else {
  p("   No new quarter since the last update. Only the price, targets and market cap have moved.");
  if (meta.latestQuarterName !== expectedName) {
    p(`   ? latestQuarterName is "${meta.latestQuarterName}", the dates suggest "${expectedName}". Check it (the rule is a guess for unusual fiscal calendars).`);
  }
}
if (audit.stale === null && audit.staleNote) p(`   (stale check could not run: ${audit.staleNote})`);

/* ---------- 2. Chart labels of the quarterly growth bars ---------- */
p("");
p("2. sections.whatChanged.growth.bars (labels are typed, values come from data/raw)");
const bars: any[] | undefined = content.sections?.whatChanged?.growth?.bars;
if (!Array.isArray(bars)) p("   no bars found.");
else {
  const n = bars.length;
  if (n > quarterDates.length) p(`   ! ${n} bars typed but data/raw has only ${quarterDates.length} quarters.`);
  else {
    const dates = quarterDates.slice(-n);
    const yoys = facts.quarters.yoy.slice(-n);
    let mismatches = 0;
    bars.forEach((b, i) => {
      const exp = barLabel(dates[i]);
      const ok = b.quarter === exp.quarter && b.fy === exp.fy;
      if (!ok) mismatches++;
      const y = yoys[i];
      let yoyNote = "";
      if (y === null || y === undefined) yoyNote = typeof b.yoy === "number" ? `typed yoy ${b.yoy} is used (no year-ago quarter in data/raw)` : "NO yoy: type one";
      else if (typeof b.yoy === "number" && Math.abs(b.yoy - y) > 0.5) yoyNote = `typed yoy ${b.yoy} is ignored, data/raw gives ${y.toFixed(1)}`;
      else yoyNote = `yoy ${y.toFixed(1)} from data/raw`;
      p(`   ${ok ? "ok      " : "MISMATCH"} bar ${i + 1} (quarter ending ${dates[i]}): typed ${b.quarter} ${b.fy}, expected ${exp.quarter} ${exp.fy}; ${yoyNote}`);
    });
    if (mismatches) nowActions.push(`sections.whatChanged.growth.bars: ${mismatches} label(s) do not match the quarters in data/raw (a bar would carry the wrong quarter name)`);
  }
}

/* ---------- 3. One-time items ---------- */
p("");
p("3. oneTimeItems");
const items: any[] = Array.isArray(content.oneTimeItems) ? content.oneTimeItems : [];
if (items.length === 0) p("   none. If the new quarter holds a gain or charge that the company itself discloses, add it.");
for (const it of items) {
  const known = quarterDates.includes(it.periodEnd);
  const inLtm = ltmDates.includes(it.periodEnd);
  const state = !known ? "NOT a quarter in data/raw (the build will stop)" : inLtm ? "inside the last 12 months" : "OUTSIDE the last 12 months";
  p(`   ${it.id}: ${it.direction} of $${it.amountB}B, periodEnd ${it.periodEnd}: ${state}.`);
  if (known && !inLtm) {
    p("      It no longer changes P/E or the fair value, but any text that says P/E is 'without' it is now wrong. Remove the item and its texts, or keep it only as history.");
    nowActions.push(`oneTimeItems "${it.id}" is outside the last 12 months: remove it or rewrite the texts that use it`);
  }
  if (known && inLtm && it.periodEnd !== ltmDates[ltmDates.length - 1] && newQuarter) {
    p("      Still inside, but one quarter closer to dropping out. Check whether the new quarter adds to it.");
  }
}

/* ---------- 4. Latest balance sheet ---------- */
p("");
p("4. balanceLatest");
const bl = content.balanceLatest;
if (!bl) p(`   not used: cash, debt and shares come from the annual balance sheet in data/raw (year end ${facts.fiscalYearEnd}).`);
else if (isIsoDate(bl.asOf) && bl.asOf <= facts.fiscalYearEnd) {
  p(`   ! balanceLatest.asOf ${bl.asOf} is not newer than the annual balance sheet (${facts.fiscalYearEnd}). Remove balanceLatest, or replace it with the latest quarter's figures.`);
  nowActions.push("balanceLatest is older than the annual balance sheet in data/raw: remove or replace it");
} else {
  p(`   in use, as of ${bl.asOf}. The annual balance sheet is as of ${facts.fiscalYearEnd}.`);
  if (newQuarter) rollActions.push(`balanceLatest: cash, debt and diluted shares as of the new quarter (now ${bl.asOf}); source: the new 10-Q or release`);
}

/* ---------- 5. Typed constants ---------- */
p("");
p("5. numbers (typed constants) and their source lines");
if (rollNote) p(rollNote);
const srcLines: [string[], string][] = Object.entries(content._sources ?? {})
  .filter(([k]) => k !== "note")
  .map(([k, v]) => [k.split(",").map((s) => s.trim()), String(v)]);
const sourceFor = (name: string) =>
  srcLines.find(([keys]) => keys.some((k) => k === name || (k.endsWith("*") && name.startsWith(k.slice(0, -1)))))?.[1];
const numbers: Record<string, unknown> = content.numbers ?? {};
const names = Object.keys(numbers);
if (names.length === 0) p("   none.");
const w = Math.max(0, ...names.map((k) => k.length));
let withQuarterInName = 0;
for (const k of names) {
  const src = sourceFor(k);
  const flag = /(^|_)(Q[1-4]|FY\d{2})(_|$)/.test(k) ? "  [name holds a quarter: rename or it will lie after the roll]" : "";
  if (flag) withQuarterInName++;
  p(`   ${k.padEnd(w)} = ${String(numbers[k]).padEnd(8)} ${src ? "<- " + (src.length > 100 ? src.slice(0, 97) + "..." : src) : "<- (no line in _sources)"}${flag}`);
}
if (names.length) rollActions.push(`numbers: ${names.length} typed constants. Replace every one that belongs to the old quarter, with its source (or "to confirm")${withQuarterInName ? `; ${withQuarterInName} have a quarter in the name` : ""}`);

/* ---------- 6. Signals, revenue split data, typed items ---------- */
p("");
p("6. Typed items");
if (rollNote) p("   (the price-linked ones apply to a price-only refresh too: they are in the list at the end)");
const signals: any[] = content.sections?.signalsToWatch?.signals ?? [];
for (const s of signals) {
  const shown = (v: unknown) =>
    typeof v === "number" ? `${v} (typed)` : typeof v === "string" && v.includes("{{n.") ? `${v} (follows a typed constant)` : String(v);
  p(`   signal "${s.name}": yearAgo ${shown(s.yearAgo)}, lastQuarter ${shown(s.lastQuarter)}, weak < ${s.weakBelow}, strong >= ${s.strongFrom}, track ${JSON.stringify(s.range)}`);
  if (typeof s.yearAgo === "number" || typeof s.lastQuarter === "number") rollActions.push(`signal "${s.name}": typed yearAgo/lastQuarter must be re-set for the next report`);
}
if (signals.length) rollActions.push("signalsToWatch: new guidance, new weakBelow/strongFrom around it, new track range, next report date");

const periodNote = (v: unknown) =>
  v === "latestQuarter" ? "changes every quarter: re-type from the new release (it must add up to the new quarter's revenue)"
  : v === "lastFiscalYear" ? "changes once a year, after the 10-K (the build checks the sum against the last fiscal year)"
  : v === "previousFiscalYear" ? "the year before the last: changes once a year"
  : "no period set: the build accepts the latest quarter, the last fiscal year or the last 12 months";
const d = content.data ?? {};
const typedCount = (list: any[], keys: string[]) => (Array.isArray(list) ? list.filter((r) => keys.some((k) => typeof r?.[k] === "number")).length : 0);
p(`   data.regions: ${Array.isArray(d.regions) ? d.regions.length : 0} regions, ${typedCount(d.regions, ["current"])} with typed amounts (the others are placeholders that follow data or typed constants). Period "${d.regionsPeriod ?? "(not set)"}": ${periodNote(d.regionsPeriod)}.`);
p(`   data.products: ${Array.isArray(d.products) ? d.products.length : 0} products, ${typedCount(d.products, ["valueB"])} with typed amounts. Period "${d.productsPeriod ?? "(not set)"}": ${periodNote(d.productsPeriod)}.`);
if (newQuarter && (d.regionsPeriod === "latestQuarter" || d.productsPeriod === "latestQuarter")) {
  rollActions.push("data.regions / data.products: new quarter amounts (the build stops if the regions do not add up to the new quarter's revenue)");
}

const opt = content.options ?? {};
const val = content.sections?.valuation ?? {};
const extras: { text: string; price: boolean }[] = [];
if (opt.analystTargets) extras.push({ price: true, text: `options.analystTargets ${JSON.stringify(opt.analystTargets)} is typed: check it against its source (data/raw targets are not used)` });
if (val.history?.extraMultiples) extras.push({ price: true, text: "sections.valuation.history.extraMultiples are typed (now and avg): refresh both from the source named in valuation.source" });
if (val.history?.peBars) extras.push({ price: false, text: "sections.valuation.history.peBars are typed: they change only at a fiscal year end" });
if (content.sections?.competitors?.shares) extras.push({ price: false, text: "sections.competitors.shares are typed shares: refresh with the rivals' new numbers" });
if (content.sections?.competitors?.caveatExtra) extras.push({ price: false, text: "sections.competitors.caveatExtra holds typed balance sheet numbers: re-check" });
if (content.sections?.spotlight) extras.push({ price: false, text: "sections.spotlight: its numbers, wins, breaks, watch and source are typed" });
if (Array.isArray(content.sections?.whatChanged?.metricList) && content.sections.whatChanged.metricList.some((m: any) => typeof m === "object")) {
  extras.push({ price: false, text: "sections.whatChanged.metricList has typed cards (value, change, series, note): retype them" });
}
if (Array.isArray(content.sections?.whatChanged?.estimates) && content.sections.whatChanged.estimates.length) {
  extras.push({ price: false, text: "sections.whatChanged.estimates: actual and consensus estimate of the new quarter" });
}
for (const e of extras) {
  p(`   ${e.text}${e.price ? "  [price-linked]" : ""}`);
  (e.price ? nowActions : rollActions).push(e.text);
}

const fieldMax = val.field?.max;
if (typeof fieldMax === "number") {
  // Compare with what the chart really holds: the price and the high end of every row (fair value bull case, P/E range, analyst targets).
  const built = inspectCompany(slug, { keepPage: true });
  const rows: any[] = (built.page as any)?.valuation?.field?.rows ?? [];
  const highs = rows.map((r) => Number(r.high)).filter((x) => Number.isFinite(x));
  if (built.buildOk && highs.length) {
    const highest = Math.max(facts.price ?? 0, ...highs);
    const low = fieldMax < highest;
    p(`   valuation.field.max is typed (${fieldMax}); the highest value on the chart is ${highest} (price and the top of each row)${low ? "  ! too small: bars would be cut off. Remove the key and the build computes the scale" : ", fits"}.`);
    if (low) nowActions.push("valuation.field.max is smaller than the highest value on the chart: remove it (the build computes it) or raise it");
  } else {
    p(`   valuation.field.max is typed (${fieldMax}), but the build did not run, so it cannot be checked against the chart rows (${built.error ? built.error.split("\n")[0] : "no rows"}).`);
  }
}

/* ---------- 7. Text that names a quarter, a fiscal year or a month ---------- */
p("");
p("7. Typed text that names a period (candidates for stale wording; meta and growth.bars are in parts 1 and 2)");
if (rollNote) p(rollNote);
const PERIOD = new RegExp(
  [
    "\\bQ[1-4]\\s?(?:FY\\s?)?’?\\d{2,4}\\b",
    "\\bQ[1-4]\\b",
    "\\bFY\\s?\\d{2,4}\\b",
    "\\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.? (?:\\d{1,2}, )?20\\d{2}\\b",
  ].join("|"),
  "g",
);
type Hit = { path: string; tokens: string[]; text: string };
const hits: Hit[] = [];
const skip = (path: string) => path.startsWith("sections.whatChanged.growth.bars");
const scan = (v: any, path: string) => {
  if (skip(path)) return;
  if (typeof v === "string") {
    const plain = v.replace(/\{\{[^}]*\}\}/g, " ");
    const m = plain.match(PERIOD);
    if (m) hits.push({ path, tokens: Array.from(new Set(m.map((x) => x.replace(/\s+/g, " ")))), text: v });
  } else if (Array.isArray(v)) v.forEach((x, i) => scan(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const k of Object.keys(v)) scan(v[k], `${path}.${k}`);
};
for (const k of Object.keys(content)) if (k !== "_todo" && k !== "meta") scan(content[k], k);
const groupOf = (path: string) => path.split(".").slice(0, path.startsWith("sections.") ? 2 : 1).join(".").replace(/\[.*$/, "");
const groups = new Map<string, Hit[]>();
for (const h of hits) {
  const g = groupOf(h.path);
  groups.set(g, [...(groups.get(g) ?? []), h]);
}
p(`   ${hits.length} texts name a period. * marks the quarter the page describes now ("${meta.latestQuarterName}").`);
for (const [g, list] of groups) {
  p(`   ${g}: ${list.length}`);
  if (flags.has("--short")) continue;
  for (const h of list) {
    p(`      ${h.path}  [${h.tokens.map((t) => (t === meta.latestQuarterName ? `*${t}` : t)).join(", ")}]`);
    if (flags.has("--text")) p(`         ${h.text.length > 150 ? h.text.slice(0, 147) + "..." : h.text}`);
  }
}
if (hits.length) rollActions.push(`${hits.length} typed texts name a period: read each one (part 7)`);

/* ---------- Summary ---------- */
p("");
if (newQuarter) {
  p(`Things to change in content/companies/${slug}.json (new quarter):`);
  [...nowActions, ...rollActions].forEach((a, i) => p(`  ${i + 1}. ${a}`));
} else {
  p(`Things to change in content/companies/${slug}.json (price-only refresh):`);
  nowActions.forEach((a, i) => p(`  ${i + 1}. ${a}`));
  p(`  ${nowActions.length + 1}. read the texts that quote the price, a multiple, the market cap or an analyst target (the valuation texts, hero.source, bottomLine) and fix any number that moved`);
  p("");
  p(`When a new quarter arrives (fetch again, then run this script again) ${rollActions.length} more items apply: the typed constants, the signals, the spotlight, whatChanged and the typed texts of part 7.`);
}
p("");
p("Then:");
p(`  npx tsx --env-file=.env.local scripts/build-all.ts ${slug}`);
p(`  npx tsx --env-file=.env.local scripts/review-company.ts ${slug} --list`);
p(`  npx tsx --env-file=.env.local scripts/seed-company.ts --dry-run ${slug}`);
p(`  npx tsx --env-file=.env.local scripts/seed-company.ts ${slug}`);
console.log(out.join("\n"));