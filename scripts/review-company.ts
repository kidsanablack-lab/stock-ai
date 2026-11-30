/* eslint-disable @typescript-eslint/no-explicit-any */
// Builds a company page and prints what a person should check before it is published.
// Use it for companies WITHOUT a hand-made page (there is nothing to compare with, so a person is the check).
// It does not touch the database and does not change any file.
//
// Run:  npx tsx --env-file=.env.local scripts/review-company.ts visa
//       npx tsx --env-file=.env.local scripts/review-company.ts visa --list      (also print every number typed in the text)
//
// Three parts:
//   1. Plausibility: numbers that look odd, with the reason. An odd number is a question, not an error.
//   2. Numbers calculated from the data: check each against the filing or the data/raw file.
//   3. Numbers TYPED in the content file: each one needs a source (a filing or a press report), or the words "to confirm".
import { buildCompanyPage } from "../lib/company-gen/build";
import { readContent } from "../lib/company-gen/registry";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
const list = args.includes("--list");
if (!slug) throw new Error("Give a slug, for example: visa");

const content: any = readContent(slug);
const page: any = buildCompanyPage(slug, content);
const out: string[] = [];
const p = (s = "") => out.push(s);

/* ---------- 1. Plausibility ---------- */
const flags: string[] = [];
const price = page.valuation.price;
const fair = page.valuation.fair;
const rows = page.valuation.field.rows as any[];
if (fair !== null) {
  if (fair / price > 4 || fair / price < 0.25) flags.push(`Fair value $${fair} is ${(fair / price).toFixed(2)}× the price $${price}. Check the three DCF cases and the starting free cash flow.`);
  const [bear, , bull] = page.valuation.implied.fairValues as number[];
  if (bull / bear > 8) flags.push(`The bull case ($${bull}) is ${(bull / bear).toFixed(1)}× the bear case ($${bear}): a very wide range. Narrow the cases, or say why in the text.`);
  if (page.valuation.implied.needed > 40) flags.push(`The growth the price needs is ${page.valuation.implied.needed}% a year. That is very high: check the price and the starting free cash flow.`);
}
const pe = page.valuation.history.multiples[0];
if (pe.now > 80 || pe.now < 5) flags.push(`P/E is ${pe.now}×, which is unusual. Check EPS and any one-time items.`);
if (pe.now / pe.avg > 2 || pe.now / pe.avg < 0.4) flags.push(`P/E ${pe.now}× against its 5-year average ${pe.avg}× is a big gap (${(pe.now / pe.avg).toFixed(2)}×). The average may come from a very different period or a loss-making year.`);
const margin = page.profitHistory.operatingIncome.at(-1) / page.profitHistory.revenue.at(-1);
if (margin < 0) flags.push("The latest fiscal year has an operating loss.");
const sumShare = (items: any[]) => items.reduce((s, x) => s + x.share, 0);
for (const [name, items] of [["products", page.whereMoneyComes.products], ["regions", page.whereMoneyComes.regions.items]] as const) {
  const s = sumShare(items as any[]);
  if (Math.abs(s - 100) > 0.6) flags.push(`Shares of ${name} add up to ${s.toFixed(1)}%, not 100%. Check the amounts typed in data.${name}.`);
}
for (const s of page.signalsToWatch.signals as any[]) {
  if (!(s.weakBelow <= s.strongFrom)) flags.push(`Signal "${s.name}": weakBelow (${s.weakBelow}) is above strongFrom (${s.strongFrom}).`);
  for (const k of ["yearAgo", "lastQuarter"]) if (s[k] < s.range[0] || s[k] > s.range[1]) flags.push(`Signal "${s.name}": ${k} ${s[k]} is outside the track ${s.range[0]} to ${s.range[1]}, so the dot would be off the bar.`);
}
if (page.hero.score < 3) flags.push(`Scope Score is ${page.hero.score}. Check that the inputs are right before publishing a very low score.`);
const topShare = content.scoreInputs?.topProductShare;
if (topShare && typeof topShare.value === "number" && (topShare.value < 5 || topShare.value > 100)) flags.push(`topProductShare is ${topShare.value}: it must be a percent between 5 and 100.`);

p(`Review of ${slug}`);
p("");
p("1. Plausibility");
p(flags.length ? flags.map((x) => `  ? ${x}`).join("\n") : "  Nothing looks odd.");

/* ---------- 2. Calculated numbers ---------- */
p("");
p("2. Numbers calculated from the saved data. Check each against the filing or data/raw:");
const row = (name: string, v: unknown) => p(`  - ${name.padEnd(46)} ${v}`);
row("Scope Score and label", `${page.hero.score} (${page.hero.scoreLabel})`);
for (const r of page.scoreReasons.reasons) row(`  ${r.name}: grade and 0-10 score`, `${r.grade}  ${r.score}`);
for (const f of page.hero.facts) row(`Hero: ${f.label}`, `${f.value}  (${f.note})`);
row("Share price and date", `${price}  ${page.valuation.priceDate}`);
row("Fair value (base) and cases", fair === null ? "none" : `${fair}  [${page.valuation.implied.fairValues.join(", ")}]`);
if (fair !== null) row("Growth the price needs / actual", `${page.valuation.implied.needed}% / ${page.valuation.implied.actual}% (${page.valuation.implied.actualLabel})`);
row("P/E and 5-year average", page.valuation.history.multiples.map((m: any) => `${String(m.name).slice(0, 22)}: ${m.now}`).join("; ") + `  avg ${page.valuation.history.peAverage}`);
for (const r of rows) row(`Field row: ${r.name}`, `${r.low} - ${r.high}, ${r.markName} ${r.mark}`);
for (const s of page.signalsToWatch.signals) row(`Signal: ${s.name}`, `year ago ${s.yearAgo}, last quarter ${s.lastQuarter}, weak < ${s.weakBelow}, strong >= ${s.strongFrom}`);
for (const m of page.whatChanged.metrics) row(`Latest quarter: ${m.label}`, `${m.value}  ${m.change}`);
for (const r of page.whereMoneyComes.regions.items) row(`Region: ${r.name}`, `${r.share}% of sales, ${r.value}B, ${r.yoy}% growth`);
for (const r of page.whereMoneyComes.products) row(`Product: ${r.name}`, `${r.share}%, ${r.value}B, ${r.yoy}% growth`);
if (content.oneTimeItems?.length) {
  p("  One-time items used (each needs its source checked):");
  for (const it of content.oneTimeItems) p(`    ${it.id}: ${it.direction} of $${it.amountB}B in the quarter ending ${it.periodEnd}. ${it.source}`);
}

/* ---------- 3. Numbers typed in the content file ---------- */
const NUM = /\$?[−-]?\d[\d,]*(?:\.\d+)?\s?(?:%|B\b|M\b|T\b|×|x\b|points?\b|pts\b)?/g;
const typed: { path: string; text: string; nums: string[] }[] = [];
const walk = (v: any, path: string) => {
  if (typeof v === "string") {
    const plain = v.replace(/\{\{[^}]*\}\}/g, " ").replace(/\b(FY|Q)\d{1,4}\b/g, " ").replace(/\b(19|20)\d{2}\b/g, " ").replace(/\b\d{1,2}(st|nd|rd|th)\b/g, " ");
    const nums = (plain.match(NUM) ?? []).map((x) => x.trim()).filter((x) => /\d/.test(x) && !/^\$?[0-9]$/.test(x));
    if (nums.length) typed.push({ path, text: v, nums });
  } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`);
};
walk(content.sections, "sections");
const bySection: Record<string, number> = {};
for (const t of typed) {
  const s = t.path.split(".")[1]?.replace(/\[.*$/, "") ?? "?";
  bySection[s] = (bySection[s] ?? 0) + t.nums.length;
}
p("");
p("3. Numbers typed in the content file (each needs a source, or the words 'to confirm'):");
p("  " + (Object.entries(bySection).map(([s, n]) => `${s}: ${n}`).join(", ") || "none"));
const toConfirm = typed.filter((t) => /to confirm/i.test(t.text)).length;
p(`  ${typed.length} texts hold typed numbers; ${toConfirm} of them say "to confirm".`);
if (list) {
  p("");
  for (const t of typed) p(`  ${t.path}\n      ${t.nums.join("  ")}\n      ${t.text.length > 150 ? t.text.slice(0, 147) + "..." : t.text}`);
} else p("  Run with --list to print each one.");

p("");
p("Done checking? Then: npx tsx --env-file=.env.local scripts/seed-company.ts " + slug);
console.log(out.join("\n"));