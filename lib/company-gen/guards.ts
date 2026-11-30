/* eslint-disable @typescript-eslint/no-explicit-any */
// Guards. A guard stops the build with a message that says what is wrong and what to do. Nothing is guessed.
import type { Facts } from "../company-data/facts";
import { round1 } from "./util";

/** A missing number must stop the build. A silent 0 or an invented value is worse. */
export function needV<T>(slug: string, v: T | null | undefined, what: string): T {
  if (v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v))) {
    throw new Error(`${slug}: ${what} is missing. Check data/raw (re-run fetch-company-data.ts) or the content file.`);
  }
  return v;
}

/** EPS x diluted shares must be close to net income in every saved year. If not, the data mixes before and after a stock split. */
export function guardSplit(slug: string, ticker: string, f: Facts): void {
  f.years.forEach((y, i) => {
    const e = f.eps[i];
    const s = f.shares[i];
    const n = f.netIncome[i];
    if (e === null || s === null || n === null || n === 0) {
      throw new Error(`${slug}: EPS, diluted shares or net income is missing for ${y}. Check data/raw/${ticker}.json.`);
    }
    if (Math.abs((e * s) / n - 1) > 0.1) {
      throw new Error(`${slug}: ${y} EPS x diluted shares does not match net income. The saved data may mix pre-split and post-split numbers. Re-run fetch-company-data.ts ${ticker}.`);
    }
    const prev = i > 0 ? f.shares[i - 1] : null;
    if (prev && s && (s / prev > 3 || prev / s > 3)) {
      throw new Error(`${slug}: diluted shares jump ${(s / prev).toFixed(1)}x between ${f.years[i - 1]} and ${y}. This looks like a stock split that is not adjusted in the saved data.`);
    }
  });
}

/** Analyst targets on the wrong price basis (for example from before a split). */
export function guardTargets(slug: string, price: number, raw: { target?: Record<string, unknown>[] }) {
  const row = (raw.target ?? [])[0] ?? {};
  const get = (k: string) => needV(slug, typeof row[k] === "number" ? (row[k] as number) : null, `analyst price target ${k}`);
  const low = Math.round(get("targetLow"));
  const high = Math.round(get("targetHigh"));
  const avg = Math.round(get("targetConsensus"));
  if (high > price * 6) throw new Error(`${slug}: the analyst target high ($${high}) is far above the share price ($${price}). The targets may be on another price basis (a stock split?).`);
  if (avg < price * 0.2) throw new Error(`${slug}: the analyst consensus ($${avg}) is far below the share price ($${price}). The targets may be on another price basis (a stock split?).`);
  return { low, high, avg };
}

/**
 * Growth rate of free cash flow per year, for the "growth the price needs" comparison.
 * Rule: use all saved years when every one is positive; otherwise the last 3 years when those are positive;
 * otherwise stop (a rate would be NaN or meaningless).
 */
export function fcfGrowthRate(slug: string, fcf: number[], years: string[]): { value: number; label: string } {
  const last = fcf.length - 1;
  for (const from of [0, fcf.length - 3]) {
    const part = fcf.slice(from);
    if (part.length >= 3 && part.every((v) => v > 0)) {
      return { value: round1(((part[part.length - 1] / part[0]) ** (1 / (part.length - 1)) - 1) * 100), label: `${years[from]} to ${years[last]}` };
    }
  }
  throw new Error(`${slug}: free cash flow is not positive in the last 3 years, so its growth rate cannot be worked out. This company needs a decision (a different implied-growth text).`);
}

/* ---------- Checks on the finished page ---------- */

const REQUIRED: Record<string, string[]> = {
  hero: ["name", "ticker", "sector", "description", "score", "scoreLabel", "facts", "source"],
  summary: ["title", "text"],
  scoreReasons: ["title", "takeaway", "reasons", "howToRead"],
  whatChanged: ["title", "lead", "metrics", "growth", "estimates", "good", "watch", "source"],
  "whatChanged.growth": ["bars", "verdictLabel", "before", "after", "verdict", "watch"],
  signalsToWatch: ["title", "lead", "labels", "next", "howToRead", "signals", "source"],
  "signalsToWatch.next": ["date", "note"],
  whereMoneyComes: ["title", "lead", "labels", "products", "donutHowToRead", "profit", "regions", "source"],
  "whereMoneyComes.profit": ["title", "explain", "revenueTotal", "profitTotal", "revenueShareA", "revenueShareB", "profitShareA", "profitShareB", "marginA", "marginB", "historyTitleB", "historyB"],
  "whereMoneyComes.regions": ["title", "lead", "items", "focus", "howToRead"],
  "whereMoneyComes.regions.focus": ["name", "value", "yoy", "historyTitle", "history", "note"],
  financialHighlights: ["title", "lead", "labels", "metrics", "howToRead", "source", "years"],
  valuation: ["title", "lead", "labels", "price", "priceDate", "field", "history", "source"],
  "valuation.field": ["max", "howToRead", "rows"],
  "valuation.history": ["title", "years", "peSubtitle", "peHowToRead", "multiples", "multiplesHowToRead"],
  profitHistory: ["title", "lead", "labels", "years", "revenue", "grossProfit", "operatingIncome", "netIncome", "fcf", "growth", "margins", "returns", "tableTitle", "source"],
  "profitHistory.growth": ["title", "howToRead", "note"],
  "profitHistory.margins": ["title", "howToRead"],
  "profitHistory.returns": ["title", "roic", "roicFrom", "wacc", "text", "note"],
  cashAndReturns: ["title", "lead", "labels", "years", "fcf", "dividends", "buybacks", "returned", "how", "cushion", "source"],
  "cashAndReturns.returned": ["title", "howToRead", "fcfNote"],
  "cashAndReturns.how": ["title", "shares", "sharesTitle", "stats"],
  "cashAndReturns.cushion": ["title", "cash", "debt", "equity", "currentAssets", "currentLiabilities", "currentRatioNote", "howToRead"],
  strengthsRisks: ["title", "lead", "labels", "strengthsIntro", "strengths", "risksIntro", "risks", "risksHowToRead", "source"],
  moatEcosystem: ["title", "lead", "labels", "moatTitle", "moatIntro", "sources", "notCounted", "narrowing", "moatHowToRead", "loop", "reliance", "source"],
  "moatEcosystem.loop": ["title", "intro", "steps", "center", "centerSub", "note"],
  "moatEcosystem.reliance": ["title", "intro", "rows", "howToRead"],
  competitors: ["title", "lead", "labels", "overviewTitle", "overviewIntro", "companies", "compareTitle", "compareIntro", "compareHowToRead", "caveat", "valuationTitle", "valuationIntro", "valuationHowToRead", "source"],
  sourcesMethod: ["title", "lead", "labels", "traceTitle", "traceIntro", "traces", "sourcesTitle", "sourcesIntro", "sources", "documents", "formulasTitle", "formulasIntro", "formulas", "formulasNote", "scoringTitle", "scoringIntro", "categories", "scoringNote", "valuationTitle", "valuationIntro", "methods", "valuationNote", "freshnessTitle", "freshnessIntro", "timeline", "freshness", "source"],
  bottomLine: ["title", "lead", "score", "scoreLabel", "items", "note"],
  closing: ["title", "companies", "links", "allLabel", "allHref", "note"],
};

const ITEM_KEYS: Record<string, string[]> = {
  "strengthsRisks.strengths": ["icon", "name", "finding", "evidence", "why"],
  "strengthsRisks.risks": ["icon", "name", "level", "finding", "evidence", "why"],
  "moatEcosystem.sources": ["name", "score", "weight", "test", "answer", "evidence", "wear", "trend"],
  "moatEcosystem.reliance.rows": ["group", "level", "who", "gives", "gets", "note"],
  "signalsToWatch.signals": ["name", "question", "format", "range", "weakBelow", "strongFrom", "yearAgo", "lastQuarter"],
  "whatChanged.good": ["title", "detail", "meaning"],
  "whatChanged.watch": ["title", "detail", "meaning"],
  "bottomLine.items": ["icon", "label", "verdict", "tone", "text"],
  "sourcesMethod.documents": ["name", "date", "type", "use", "source"],
  "sourcesMethod.freshness": ["dataset", "period", "sourceDate", "updated", "status", "limit"],
};

const at = (o: any, path: string): any => path.split(".").reduce((x, k) => (x === undefined || x === null ? undefined : x[k]), o);

/** TypeScript cannot check JSON at run time, so every key that types.ts requires is checked here. */
export function assertShape(slug: string, page: any): void {
  const missing: string[] = [];
  for (const [path, keys] of Object.entries(REQUIRED)) {
    const o = at(page, path);
    if (o === undefined || o === null) {
      missing.push(path);
      continue;
    }
    for (const k of keys) if (o[k] === undefined) missing.push(`${path}.${k}`);
  }
  for (const [path, keys] of Object.entries(ITEM_KEYS)) {
    const arr = at(page, path);
    if (!Array.isArray(arr) || arr.length === 0) {
      missing.push(`${path} (needs at least one item)`);
      continue;
    }
    arr.forEach((it: any, i: number) => {
      for (const k of keys) if (it?.[k] === undefined) missing.push(`${path}[${i}].${k}`);
    });
  }
  // A few size rules from types.ts
  if (Array.isArray(page.bottomLine?.items) && page.bottomLine.items.length !== 3) missing.push("bottomLine.items (needs exactly 3)");
  if (Array.isArray(page.moatEcosystem?.loop?.steps) && page.moatEcosystem.loop.steps.length !== 5) missing.push("moatEcosystem.loop.steps (needs exactly 5)");
  if (Array.isArray(page.sourcesMethod?.traces)) {
    page.sourcesMethod.traces.forEach((t: any, i: number) => {
      if (!Array.isArray(t.steps) || t.steps.length !== 5) missing.push(`sourcesMethod.traces[${i}].steps (needs exactly 5)`);
    });
  }
  if (Array.isArray(page.closing?.companies) && (page.closing.companies.length < 1 || page.closing.companies.length > 3)) missing.push("closing.companies (needs 1 to 3)");
  // Numbers that a skeleton leaves empty (null) must not pass as "present".
  const isNum = (x: any) => typeof x === "number" && Number.isFinite(x);
  if (Array.isArray(page.signalsToWatch?.signals)) {
    page.signalsToWatch.signals.forEach((s: any, i: number) => {
      for (const k of ["weakBelow", "strongFrom", "yearAgo", "lastQuarter"]) if (!isNum(s[k])) missing.push(`signalsToWatch.signals[${i}].${k} (must be a number)`);
      if (!Array.isArray(s.range) || s.range.length !== 2 || !s.range.every(isNum)) missing.push(`signalsToWatch.signals[${i}].range (needs two numbers)`);
    });
  }
  if (Array.isArray(page.moatEcosystem?.sources)) {
    let w = 0;
    page.moatEcosystem.sources.forEach((s: any, i: number) => {
      if (!isNum(s.score) || s.score < 0 || s.score > 10) missing.push(`moatEcosystem.sources[${i}].score (a number from 0 to 10)`);
      if (!isNum(s.weight)) missing.push(`moatEcosystem.sources[${i}].weight (a number)`);
      else w += s.weight;
    });
    if (Math.abs(w - 100) > 0.5) missing.push(`moatEcosystem.sources weights add up to ${w}, they must add up to 100`);
  }
  (page.strengthsRisks?.risks ?? []).forEach((r: any, i: number) => {
    if (![1, 2, 3].includes(r.level)) missing.push(`strengthsRisks.risks[${i}].level (1, 2 or 3)`);
  });
  for (const key of ["strengths", "risks"]) {
    (page.strengthsRisks?.[key] ?? []).forEach((r: any, i: number) => {
      if (!Array.isArray(r.evidence) || r.evidence.length < 1 || r.evidence.length > 2) missing.push(`strengthsRisks.${key}[${i}].evidence (1 to 2 numbers)`);
    });
  }
  const wm = page.whereMoneyComes?.profit;
  if (wm) for (const k of ["revenueShareA", "revenueShareB", "profitShareA", "profitShareB"]) if (!isNum(wm[k])) missing.push(`whereMoneyComes.profit.${k} (must be a number)`);
  const foc = page.whereMoneyComes?.regions?.focus;
  if (foc) {
    if (!isNum(foc.value)) missing.push("whereMoneyComes.regions.focus.value (must be a number)");
    if (!isNum(foc.yoy)) missing.push("whereMoneyComes.regions.focus.yoy (must be a number)");
  }
  if (missing.length) {
    throw new Error(`${slug}: the finished page is missing required parts:\n  - ${missing.join("\n  - ")}\nFill them in content/companies/${slug}.json.`);
  }
}

/** React keys come from names and labels. A repeated one makes React warn and can mix up rows. */
export function assertUniqueLabels(slug: string, page: any): void {
  const groups: [string, string[]][] = [
    ["financialHighlights.metrics", (page.financialHighlights.metrics as any[]).map((m) => m.label)],
    ["whatChanged.metrics", (page.whatChanged.metrics as any[]).map((m) => m.label)],
    ["scoreReasons.reasons", (page.scoreReasons.reasons as any[]).map((m) => m.name)],
    ["valuation.field.rows", (page.valuation.field.rows as any[]).map((m) => m.name)],
    ["valuation.history.multiples", (page.valuation.history.multiples as any[]).map((m) => m.name)],
    ["whereMoneyComes.products", (page.whereMoneyComes.products as any[]).map((m) => m.name)],
    ["whereMoneyComes.regions.items", (page.whereMoneyComes.regions.items as any[]).map((m) => m.name)],
    ["strengthsRisks.strengths", (page.strengthsRisks.strengths as any[]).map((m) => m.name)],
    ["strengthsRisks.risks", (page.strengthsRisks.risks as any[]).map((m) => m.name)],
    ["moatEcosystem.sources", (page.moatEcosystem.sources as any[]).map((m) => m.name)],
    ["moatEcosystem.reliance.rows", (page.moatEcosystem.reliance.rows as any[]).map((m) => m.group)],
    ["competitors.companies (id)", (page.competitors.companies as any[]).map((m) => m.id)],
    ["signalsToWatch.signals", (page.signalsToWatch.signals as any[]).map((m) => m.name)],
    ["sourcesMethod.categories", (page.sourcesMethod.categories as any[]).map((m) => m.name)],
  ];
  if (page.spotlight?.chart?.rows) groups.push(["spotlight.chart.rows", (page.spotlight.chart.rows as any[]).map((r) => r.label)]);
  for (const [name, labels] of groups) {
    const seen = new Set<string>();
    for (const l of labels) {
      if (seen.has(l)) throw new Error(`${slug}: "${l}" appears twice in ${name}. These labels are React keys, so each must be different.`);
      seen.add(l);
    }
  }
}

/** Last line of defence: no leftover placeholder, no NaN, no "undefined" in any text of the page. */
export function scanFinal(slug: string, page: any): void {
  const bad: string[] = [];
  const walk = (v: any, path: string) => {
    if (typeof v === "string") {
      if (/\{\{|\}\}|NaN|undefined|\[object|Infinity|\bTODO\b/.test(v)) bad.push(`${path}: "${v.slice(0, 80)}"`);
    } else if (typeof v === "number") {
      if (!Number.isFinite(v)) bad.push(`${path}: ${v}`);
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}[${i}]`));
    } else if (v && typeof v === "object") {
      for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`);
    }
  };
  walk(page, slug);
  if (bad.length) throw new Error(`${slug}: the finished page has broken text or numbers:\n  - ${bad.slice(0, 20).join("\n  - ")}${bad.length > 20 ? `\n  ... and ${bad.length - 20} more` : ""}`);
}