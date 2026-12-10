// Small calculations and number formats for the Compare page.
// Pure functions: no React, no files. Safe to use in the browser.
// Rule used everywhere: when a number has no meaning (for example growth from a loss year) the helper returns null
// and the page shows "n/m", never a huge or false percentage.

import type { CompareEntry } from "./types";

const MINUS = "−";

export const lastOf = <T>(a: T[]): T => a[a.length - 1];

/* ---------- Calculations ---------- */

/** Part of a whole, in percent. null when the whole is zero or negative. */
export function marginPct(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null;
}

/** Change from the year before to the last year, in percent. null when the year before was zero or negative. */
export function yoyPct(series: number[]): number | null {
  const n = series.length;
  if (n < 2) return null;
  const prev = series[n - 2];
  return prev > 0 ? (series[n - 1] / prev - 1) * 100 : null;
}

/** Average growth per year from the first to the last value. null when either is zero or negative. */
export function cagrPct(series: number[]): number | null {
  const n = series.length;
  if (n < 2) return null;
  const first = series[0];
  const last = series[n - 1];
  return first > 0 && last > 0 ? ((last / first) ** (1 / (n - 1)) - 1) * 100 : null;
}

/** Price multiple: market value divided by a positive figure. null otherwise. */
export function multiple(marketCap: number | null, base: number | null): number | null {
  return marketCap !== null && base !== null && marketCap > 0 && base > 0 ? marketCap / base : null;
}

/** Months between two ISO dates, rounded. */
export function monthsApart(isoA: string, isoB: string): number {
  const days = Math.abs(Date.parse(isoA) - Date.parse(isoB)) / 86_400_000;
  return Number.isFinite(days) ? Math.round(days / 30.44) : 0;
}

/** Bar length in percent of the track. Zero, negative or missing values give an empty bar. */
export function barPct(value: number | null, scale: number): number {
  if (value === null || !(value > 0) || !(scale > 0)) return 0;
  return Math.min(100, (value / scale) * 100);
}

/** Top of a chart axis and the step between grid lines, rounded to 1, 2, 5 or 10 times a power of ten. */
export function niceScale(max: number, target = 5): { top: number; step: number } {
  if (!(max > 0)) return { top: 1, step: 0.25 };
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
  return { top: Math.ceil(max / step) * step, step };
}

/** All fiscal year labels of both companies, oldest first. */
export function fiscalYears(a: CompareEntry, b: CompareEntry): string[] {
  return Array.from(new Set([...a.years, ...b.years])).sort();
}

/** The value a company reports for one fiscal year label. null when it has none. */
export function valueAt(entry: CompareEntry, series: number[], year: string): number | null {
  const i = entry.years.indexOf(year);
  return i >= 0 ? (series[i] ?? null) : null;
}

/** Points and SVG path of a small line chart. Values between lo and hi fill the height. A null keeps its place but is not drawn. */
export function linePath(
  series: (number | null)[],
  lo: number,
  hi: number,
  w = 260,
  h = 110,
  p = 14,
): { d: string; pts: [number, number][] } {
  const span = hi - lo || 1;
  const pts: [number, number][] = [];
  series.forEach((v, i) => {
    if (v === null) return;
    pts.push([
      +(p + (i * (w - 2 * p)) / Math.max(1, series.length - 1)).toFixed(1),
      +(h - p - ((v - lo) / span) * (h - 2 * p)).toFixed(1),
    ]);
  });
  return { d: pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" "), pts };
}

/* ---------- Formats ---------- */

export function fmtPct(v: number | null, digits = 1, signed = false): string {
  if (v === null || !Number.isFinite(v)) return "n/m";
  const sign = v < 0 ? MINUS : signed ? "+" : "";
  return `${sign}${Math.abs(v).toFixed(digits)}%`;
}

/** $ billions to text: $478.8B, or $5.00T from 1,000 billion. */
export function fmtMoney(b: number | null, signed = false): string {
  if (b === null || !Number.isFinite(b)) return "n/m";
  const sign = b < 0 ? MINUS : signed ? "+" : "";
  const abs = Math.abs(b);
  return abs >= 1000 ? `${sign}$${(abs / 1000).toFixed(2)}T` : `${sign}$${abs.toFixed(1)}B`;
}

export function fmtX(v: number | null, digits = 1): string {
  return v === null || !Number.isFinite(v) ? "n/m" : `${v.toFixed(digits)}×`;
}

/** Dollars kept from each $100 of sales, as text: $26.3. */
export function fmtDollars(v: number): string {
  return `${v < 0 ? MINUS : ""}$${Math.abs(v).toFixed(1)}`;
}

/** The Scope Score areas, with the long name shortened for charts. */
export function categoryLabel(name: string): string {
  return name === "Revenue growth" ? "Growth" : name;
}

/* ---------- Text built from the numbers ---------- */

export type Stat = { big: string; text: string };

/**
 * Up to four neutral facts that follow straight from the numbers. A fact is left out when its numbers have no meaning.
 * The sentences name who is higher, never who is better.
 */
export function standsOut(a: CompareEntry, b: CompareEntry): Stat[] {
  const out: Stat[] = [];
  const ra = lastOf(a.revenue);
  const rb = lastOf(b.revenue);

  // Size
  if (ra > 0 && rb > 0) {
    const [big, small] = ra >= rb ? [a, b] : [b, a];
    const x = Math.max(ra, rb) / Math.min(ra, rb);
    out.push(
      x < 1.1
        ? { big: "Similar", text: `${a.shortName} and ${b.shortName} report similar revenue: ${fmtMoney(ra)} and ${fmtMoney(rb)}.` }
        : {
            big: `${x.toFixed(1)}×`,
            text: `${big.shortName}’s revenue is about ${x.toFixed(1)} times ${small.shortName}’s: ${fmtMoney(lastOf(big.revenue))} against ${fmtMoney(lastOf(small.revenue))}.`,
          },
    );
  }

  // Growth in the latest year
  const ga = yoyPct(a.revenue);
  const gb = yoyPct(b.revenue);
  if (ga !== null && gb !== null) {
    const [fast, slow, gf, gs] = ga >= gb ? [a, b, ga, gb] : [b, a, gb, ga];
    const word = (v: number) => (v >= 0 ? "grew" : "fell");
    const ratio = gs > 0 ? gf / gs : 0;
    out.push({
      big: gs > 0 && ratio >= 1.2 ? `${ratio.toFixed(1)}×` : `${fmtPct(gf, 1, true)} vs ${fmtPct(gs, 1, true)}`,
      text: `${fast.shortName}’s revenue ${word(gf)} ${fmtPct(Math.abs(gf))} in its latest year. ${slow.shortName}’s ${word(gs)} ${fmtPct(Math.abs(gs))}.`,
    });
  }

  // Net profit kept from each $100 of sales
  const ma = marginPct(lastOf(a.netIncome), ra);
  const mb = marginPct(lastOf(b.netIncome), rb);
  if (ma !== null && mb !== null) {
    const [hi, lo, mh, ml] = ma >= mb ? [a, b, ma, mb] : [b, a, mb, ma];
    out.push({
      big: `${fmtDollars(mh)} vs ${fmtDollars(ml)}`,
      text: `From each $100 of sales, ${hi.shortName} ${mh < 0 ? "lost" : "kept"} ${fmtDollars(Math.abs(mh))} as net profit and ${lo.shortName} ${ml < 0 ? "lost" : "kept"} ${fmtDollars(Math.abs(ml))}.`,
    });
  }

  // Net income
  const na = lastOf(a.netIncome);
  const nb = lastOf(b.netIncome);
  if (na > 0 && nb > 0) {
    const [hi, lo] = na >= nb ? [a, b] : [b, a];
    const r = Math.max(na, nb) / Math.min(na, nb);
    let text =
      r < 1.15
        ? `Net income is close: ${fmtMoney(lastOf(hi.netIncome))} and ${fmtMoney(lastOf(lo.netIncome))}.`
        : `${hi.shortName} reports about ${r.toFixed(1)} times the net income of ${lo.shortName}.`;
    // A company that earns a similar profit on much less revenue is worth saying so.
    if (r < 1.15 && ra > 0 && rb > 0 && Math.min(ra, rb) / Math.max(ra, rb) < 0.7) {
      const [small, large] = ra < rb ? [a, b] : [b, a];
      text += ` ${small.shortName} reaches it on ${Math.round((Math.min(ra, rb) / Math.max(ra, rb)) * 100)}% of ${large.shortName}’s revenue.`;
    }
    out.push({ big: `${fmtMoney(lastOf(hi.netIncome))} vs ${fmtMoney(lastOf(lo.netIncome))}`, text });
  }

  return out;
}

/** The biggest product lines and the rest, for one stacked bar. Shares are in percent. */
export function mixSegments(entry: CompareEntry, top = 3): { name: string; share: number }[] {
  const sorted = [...entry.mix].filter((m) => m.share > 0).sort((x, y) => y.share - x.share);
  if (sorted.length === 0) return [];
  const head = sorted.slice(0, top);
  const rest = Math.max(0, 100 - head.reduce((s, m) => s + m.share, 0));
  return rest >= 0.5 ? [...head, { name: "Other", share: Math.round(rest * 10) / 10 }] : head;
}

/* ---------- Head to head rows ---------- */

export type Duel = { label: string; caption: string; textA: string; textB: string; barA: number; barB: number; hollowA: boolean; hollowB: boolean };

/**
 * The four facts of "What stands out", as rows with a bar for each company. A row is left out when its numbers have no meaning.
 * Captions say who is higher, never who is better. Bars show size; a hollow bar is a value below zero.
 */
export function headToHead(a: CompareEntry, b: CompareEntry): Duel[] {
  const out: Duel[] = [];
  const ra = lastOf(a.revenue);
  const rb = lastOf(b.revenue);
  const bars = (x: number, y: number): [number, number] => {
    const m = Math.max(Math.abs(x), Math.abs(y));
    return m > 0 ? [(Math.abs(x) / m) * 100, (Math.abs(y) / m) * 100] : [0, 0];
  };

  if (ra > 0 && rb > 0) {
    const [big] = ra >= rb ? [a] : [b];
    const x = Math.max(ra, rb) / Math.min(ra, rb);
    const [barA, barB] = bars(ra, rb);
    out.push({
      label: "Revenue",
      caption: x < 1.1 ? "Similar in size" : `${big.shortName}’s is about ${x.toFixed(1)} times larger`,
      textA: fmtMoney(ra), textB: fmtMoney(rb), barA, barB, hollowA: false, hollowB: false,
    });
  }

  const ga = yoyPct(a.revenue);
  const gb = yoyPct(b.revenue);
  if (ga !== null && gb !== null) {
    const [barA, barB] = bars(ga, gb);
    out.push({ label: "Revenue growth", caption: "Latest fiscal year, against the year before", textA: fmtPct(ga), textB: fmtPct(gb), barA, barB, hollowA: ga < 0, hollowB: gb < 0 });
  }

  const ma = marginPct(lastOf(a.netIncome), ra);
  const mb = marginPct(lastOf(b.netIncome), rb);
  if (ma !== null && mb !== null) {
    out.push({
      label: "Profit from each $100",
      caption: "Net profit kept from each $100 of sales",
      textA: fmtDollars(ma), textB: fmtDollars(mb),
      barA: Math.min(100, Math.abs(ma)), barB: Math.min(100, Math.abs(mb)), hollowA: ma < 0, hollowB: mb < 0,
    });
  }

  const na = lastOf(a.netIncome);
  const nb = lastOf(b.netIncome);
  let caption = "Latest fiscal year";
  if (na > 0 && nb > 0) {
    const [hi, lo] = na >= nb ? [a, b] : [b, a];
    const r = Math.max(na, nb) / Math.min(na, nb);
    if (r < 1.15) {
      caption = "Close to each other";
      if (ra > 0 && rb > 0 && Math.min(ra, rb) / Math.max(ra, rb) < 0.7) {
        const [small, large] = ra < rb ? [a, b] : [b, a];
        caption += `. ${small.shortName} reaches it on ${Math.round((Math.min(ra, rb) / Math.max(ra, rb)) * 100)}% of ${large.shortName}’s revenue`;
      }
    } else {
      caption = `${hi.shortName} reports about ${r.toFixed(1)} times the net income of ${lo.shortName}`;
    }
  }
  if (Number.isFinite(na) && Number.isFinite(nb)) {
    const [barA, barB] = bars(na, nb);
    out.push({ label: "Net income", caption, textA: fmtMoney(na), textB: fmtMoney(nb), barA, barB, hollowA: na < 0, hollowB: nb < 0 });
  }

  return out;
}