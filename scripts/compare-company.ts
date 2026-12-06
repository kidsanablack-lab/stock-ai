/* eslint-disable @typescript-eslint/no-explicit-any */
// Compares the page built by the GENERATOR with the HAND-MADE page of the same company, and prints what differs.
// It does not touch the database and does not change any file except data/generated/<slug>.diff.txt.
//
// Run:  npx tsx --env-file=.env.local scripts/compare-company.ts netflix
//       npx tsx --env-file=.env.local scripts/compare-company.ts netflix --text      (also list text that differs only in wording)
//
// How a difference is sorted:
//   NUMBER      a number differs by more than rounding   -> you must decide which one is right
//   TEXT+NUM    the wording differs AND the numbers inside it differ -> read both
//   MISSING     a key exists on one side only
//   wording     same numbers, different words (counted, listed only with --text)
//
// At the end it prints a short list of numbers to check with your eyes against the filings.
import { mkdirSync, writeFileSync } from "node:fs";
import { buildCompanyPage } from "../lib/company-gen/build";
import { readContent } from "../lib/company-gen/registry";
import { legacyLoaders } from "../lib/company-next/pages";

type Flat = Map<string, string | number | boolean | null>;

function flatten(v: any, path: string, out: Flat) {
  if (Array.isArray(v)) {
    out.set(`${path}.length`, v.length);
    v.forEach((x, i) => flatten(x, `${path}[${i}]`, out));
  } else if (v !== null && typeof v === "object") {
    for (const k of Object.keys(v)) flatten(v[k], path ? `${path}.${k}` : k, out);
  } else out.set(path, v === undefined ? null : v);
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const numsIn = (s: string) => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.051, 0.002 * Math.max(Math.abs(a), Math.abs(b)));
const section = (p: string) => p.split(/[.[]/)[0];

// One spotlight row, whatever the chart kind: stacked-share rows have "values", profit-vs-sales rows have "a" and "b".
function spotlightRow(r: any): string {
  if (Array.isArray(r?.values)) return r.values.join(", ");
  if (typeof r?.a === "number" || typeof r?.b === "number") return `${r.a}, ${r.b}`;
  return JSON.stringify(r);
}

async function main() {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith("--"));
  const showText = args.includes("--text");
  if (!slug) throw new Error("Give a slug, for example: netflix");
  const legacyLoader = legacyLoaders[slug];
  if (!legacyLoader) throw new Error(`"${slug}" has no hand-made page in lib/company-next/pages.ts (legacyLoaders), so there is nothing to compare with.`);

  const old = await legacyLoader();
  const gen = buildCompanyPage(slug, readContent(slug) as never);

  const a: Flat = new Map();
  const b: Flat = new Map();
  flatten(old, "", a);
  flatten(gen, "", b);

  const lines: string[] = [];
  const counts: Record<string, { number: number; textNum: number; missing: number; wording: number; same: number }> = {};
  const bump = (p: string, k: "number" | "textNum" | "missing" | "wording" | "same") => {
    const s = section(p);
    (counts[s] ??= { number: 0, textNum: 0, missing: 0, wording: 0, same: 0 })[k]++;
  };
  const short = (v: unknown) => (typeof v === "string" ? JSON.stringify(v.length > 110 ? v.slice(0, 107) + "..." : v) : String(v));

  const keys = new Set([...a.keys(), ...b.keys()]);
  for (const p of [...keys].sort()) {
    const inA = a.has(p);
    const inB = b.has(p);
    if (!inA || !inB) {
      bump(p, "missing");
      lines.push(`MISSING  ${p}   hand-made: ${inA ? short(a.get(p)) : "(none)"}   generated: ${inB ? short(b.get(p)) : "(none)"}`);
      continue;
    }
    const x = a.get(p);
    const y = b.get(p);
    if (typeof x === "number" && typeof y === "number") {
      if (close(x, y)) bump(p, "same");
      else {
        bump(p, "number");
        lines.push(`NUMBER   ${p}   hand-made: ${x}   generated: ${y}`);
      }
    } else if (typeof x === "string" && typeof y === "string") {
      if (norm(x) === norm(y)) bump(p, "same");
      else {
        const nx = numsIn(x);
        const ny = numsIn(y);
        const sameNums = nx.length === ny.length && nx.every((n, i) => close(n, ny[i]));
        if (sameNums) {
          bump(p, "wording");
          if (showText) lines.push(`wording  ${p}\n           hand-made: ${short(x)}\n           generated: ${short(y)}`);
        } else {
          bump(p, "textNum");
          lines.push(`TEXT+NUM ${p}\n           hand-made: ${short(x)}\n           generated: ${short(y)}`);
        }
      }
    } else if (x === y) bump(p, "same");
    else {
      bump(p, "number");
      lines.push(`NUMBER   ${p}   hand-made: ${short(x)}   generated: ${short(y)}`);
    }
  }

  const out: string[] = [];
  out.push(`Comparison for ${slug}: hand-made page against the generated page`);
  out.push("");
  out.push("Section".padEnd(22) + "same".padStart(6) + "wording".padStart(9) + "NUMBER".padStart(8) + "TEXT+NUM".padStart(10) + "MISSING".padStart(9));
  for (const [s, c] of Object.entries(counts)) {
    out.push(s.padEnd(22) + String(c.same).padStart(6) + String(c.wording).padStart(9) + String(c.number).padStart(8) + String(c.textNum).padStart(10) + String(c.missing).padStart(9));
  }
  out.push("");
  out.push(lines.length ? lines.join("\n") : "No differences that need a decision.");

  // Numbers to check with your eyes against the filings (they come from the generator).
  const g: any = gen;
  out.push("");
  out.push("Check with your eyes (generated values):");
  const row = (name: string, v: unknown) => out.push(`  - ${name.padEnd(46)} ${v}`);
  row("Scope Score and label", `${g.hero.score} (${g.hero.scoreLabel})`);
  for (const r of g.scoreReasons.reasons) row(`  ${r.name}: grade and 0-10 score`, `${r.grade}  ${r.score}`);
  for (const f of g.hero.facts) row(`Hero: ${f.label}`, `${f.value}  (${f.note})`);
  row("Share price and date", `${g.valuation.price}  ${g.valuation.priceDate}`);
  row("Fair value (base) and range", g.valuation.fair === null ? "none" : `${g.valuation.fair}  [${(g.valuation.implied?.fairValues ?? []).join(", ")}]`);
  row("Growth the price needs / actual", g.valuation.implied ? `${g.valuation.implied.needed}% / ${g.valuation.implied.actual}% (${g.valuation.implied.actualLabel})` : "n/a");
  row("P/E now / 5-year average / without one-time", (g.valuation.history.multiples ?? []).map((m: any) => `${String(m.name).slice(0, 18)}: ${m.now}`).join("; ") + `  avg ${g.valuation.history.peAverage}`);
  for (const r of g.valuation.field.rows) row(`Field row: ${r.name}`, `${r.low} - ${r.high}, ${r.markName} ${r.mark}`);
  for (const s of g.signalsToWatch.signals) row(`Signal: ${s.name}`, `year ago ${s.yearAgo}, last quarter ${s.lastQuarter}, weak < ${s.weakBelow}, strong >= ${s.strongFrom}`);
  for (const m of g.whatChanged.metrics) row(`Latest quarter: ${m.label}`, `${m.value}  ${m.change}`);
  for (const r of g.whereMoneyComes.regions.items) row(`Region: ${r.name}`, `${r.share}% of sales, ${r.value}B, ${r.yoy}% growth`);
  for (const p of g.whereMoneyComes.products) row(`Product: ${p.name}`, `${p.share}%, ${p.value}B, ${p.yoy}% growth`);
  if (Array.isArray(g.spotlight?.chart?.rows)) {
    for (const r of g.spotlight.chart.rows) row(`Spotlight row: ${r.label}`, spotlightRow(r));
    if (g.spotlight.chart.kind === "profit-vs-sales") row("Spotlight margins (A, B)", `${g.spotlight.chart.marginA}, ${g.spotlight.chart.marginB}`);
  }
  out.push("");
  out.push("A NUMBER or TEXT+NUM line is not automatically a bug: either the hand-made page or the generator can be the one that is wrong.");
  out.push("Open the filing or data/raw for each one and decide. Do not average them.");

  mkdirSync("data/generated", { recursive: true });
  const text = out.join("\n");
  writeFileSync(`data/generated/${slug}.diff.txt`, text + "\n");
  console.log(text);
  console.log(`\nSaved: data/generated/${slug}.diff.txt`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});