"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import type { CompareEntry } from "@/lib/compare/types";
import { POINT_TONE, SEGMENT, TONE, type Side } from "./tone";
import {
  barPct,
  cagrPct,
  categoryLabel,
  fiscalYears,
  fmtMoney,
  fmtPct,
  fmtX,
  lastOf,
  marginPct,
  mixSegments,
  multiple,
  niceScale,
  headToHead,
  valueAt,
  yoyPct,
} from "@/lib/compare/derive";

// The sections of the Compare page, after the company pickers.
// Company A is navy with solid lines. Company B is teal with dashed lines (colors live in ./tone.ts), so the two can be
// told apart by hue and by line style. Every bar has the ticker next to it and the number at its end.
// Nothing here says which company is better: bars show size, text says who is higher.
// Presentational only: all numbers come from CompareEntry and lib/compare/derive.ts.

/* ---------- Shared pieces ---------- */

function Section({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="mt-16 sm:mt-[72px]">
      <h2 className="font-serif text-h2 font-medium tracking-title text-ink">{title}</h2>
      {lead && <p className="mt-3 max-w-[680px] text-body text-ink-muted">{lead}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}

/* Card with a coloured header band and a white body, the same card language as the other Scope pages. */
function BandCard({ title, side, children, className = "" }: { title: ReactNode; side?: Side; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-white ${className}`}>
      <div className={`${side ? TONE[side].band : "bg-primary"} px-5 py-4 font-serif text-xl font-medium text-white sm:px-7 sm:text-[22px]`}>{title}</div>
      {children}
    </div>
  );
}

/* One bar: ticker, track with fill (and an optional tick), and the number at the end. */
function BarRow({
  entry,
  side,
  pct,
  value,
  tick,
  valueWidth = "w-20",
  grey = false,
  negative = false,
}: {
  entry: CompareEntry;
  side: Side;
  pct: number;
  value: ReactNode;
  tick?: number;
  valueWidth?: string;
  grey?: boolean;
  /** Below zero: the bar shows the size and is drawn hollow. */
  negative?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={`w-14 shrink-0 text-[13px] font-semibold ${TONE[side].name}`}>{entry.ticker}</span>
      <div className="relative h-4 min-w-0 flex-1 rounded-full bg-border/60" aria-hidden="true">
        <div className={`h-full rounded-full ${negative ? `border-2 bg-white ${TONE[side].outline}` : grey ? "bg-chart-compare" : TONE[side].bar} ${pct > 0 ? "min-w-[3px]" : ""}`} style={{ width: `${pct}%` }} />
        {tick !== undefined && <div className="absolute -top-1 h-6 w-[3px] rounded bg-ink" style={{ left: `${tick}%` }} />}
      </div>
      <span className={`${valueWidth} shrink-0 text-right font-semibold tabular-nums text-ink`}>{value}</span>
    </div>
  );
}

function LineKey({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-semibold">
      <span className={`inline-flex items-center gap-2 ${TONE.a.name}`}>
        <svg width="26" height="8" aria-hidden="true">
          <line x1="0" y1="4" x2="26" y2="4" className={TONE.a.stroke} strokeWidth="3" />
        </svg>
        {a.ticker}
      </span>
      <span className={`inline-flex items-center gap-2 ${TONE.b.name}`}>
        <svg width="26" height="8" aria-hidden="true">
          <line x1="0" y1="4" x2="26" y2="4" className={TONE.b.stroke} strokeWidth="3" strokeDasharray={TONE.b.dash} />
        </svg>
        {b.ticker}
      </span>
    </div>
  );
}

/* ---------- Scope Score ---------- */

type Cat = CompareEntry["categories"][number];

/* A and B are green (strong), C amber (mixed), D and below red (weak). */
const gradeTone = (grade: string): string => {
  const g = grade.charAt(0).toUpperCase();
  if (g === "A" || g === "B") return "bg-success-soft text-success";
  if (g === "C") return "bg-warning-soft text-warning";
  return "bg-danger-soft text-danger";
};

function ScoreCell({ c }: { c?: Cat }) {
  const score = c?.score ?? null;
  return (
    <div className="flex w-14 shrink-0 flex-col items-center gap-0.5">
      {c?.grade && <b className={`grid h-9 w-11 place-items-center rounded-xl font-serif text-lg font-semibold ${gradeTone(c.grade)}`}>{c.grade}</b>}
      <span className={c?.grade ? "text-xs tabular-nums text-ink-muted" : "font-serif text-xl font-semibold tabular-nums text-ink"}>{score === null ? "n/a" : score.toFixed(1)}</span>
    </div>
  );
}

function ScoreBar({ c, side }: { c?: Cat; side: Side }) {
  const pct = c?.score == null ? 0 : Math.max(0, Math.min(10, c.score)) * 10;
  return (
    <div className={`flex h-3 min-w-0 flex-1 rounded-full bg-border/60 ${side === "a" ? "justify-end" : ""}`} aria-hidden="true">
      <div className={`h-full rounded-full ${TONE[side].bar} ${pct > 0 ? "min-w-[3px]" : ""}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ScoreSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const names = Array.from(new Set([...a.categories.map((c) => c.name), ...b.categories.map((c) => c.name)]));
  const find = (e: CompareEntry, name: string) => e.categories.find((c) => c.name === name);
  const hasGrades = [a, b].some((e) => e.categories.some((c) => c.grade));
  return (
    <section className="mt-16 sm:mt-[72px]">
      <h2 className="font-serif text-h2 font-medium tracking-title text-ink">Scope Score, head to head</h2>
      <p className="mt-3 max-w-[680px] text-body text-ink-muted">
        Six areas, each scored from 0 to 10{hasGrades ? " with a letter grade" : ""}. A longer bar means a higher score.
      </p>

      <div className="mt-7 flex flex-wrap gap-4">
        {([[a, "a"], [b, "b"]] as const).map(([e, side]) => (
          <div key={e.slug} className={`min-w-0 flex-[1_1_320px] rounded-3xl px-6 py-5 text-white sm:px-8 ${TONE[side].band}`}>
            <div className="text-[15px] font-semibold">{e.shortName} · {e.ticker}</div>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-num-xl font-semibold">{e.score.toFixed(1)}</span>
                <span className="text-[15px]">out of 10</span>
              </div>
              <span className={`mb-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold ${TONE[side].name}`}>{e.scoreLabel}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-3xl border border-border bg-white px-5 shadow-card sm:px-8">
        {names.map((name) => (
          <div key={name} className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-t border-border py-4 first:border-t-0 sm:grid-cols-[1fr_150px_1fr] sm:gap-x-5">
            <div className="flex min-w-0 items-center gap-3">
              <ScoreCell c={find(a, name)} />
              <ScoreBar c={find(a, name)} side="a" />
            </div>
            <div className="order-first col-span-2 text-center font-semibold text-ink sm:order-none sm:col-span-1">{categoryLabel(name)}</div>
            <div className="flex min-w-0 items-center gap-3">
              <ScoreBar c={find(b, name)} side="b" />
              <ScoreCell c={find(b, name)} />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 max-w-[760px] text-sm text-ink-muted">
        The overall score is a weighted average of the six areas.
        {hasGrades ? " A is the strongest grade and F the weakest. Green means strong, amber mixed, red weak." : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
        <span>See why each got its score:</span>
        {([[a, "a"], [b, "b"]] as const).map(([e, side]) => (
          <Link key={e.slug} href={`/company/${e.slug}`} className={`font-semibold underline underline-offset-4 ${TONE[side].name}`}>
            {e.shortName} <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------- Growth ---------- */

function GrowthBlock({ title, a, b, sa, sb, years, last }: { title: string; a: CompareEntry; b: CompareEntry; sa: number[]; sb: number[]; years: number; last?: boolean }) {
  const ya = yoyPct(sa);
  const yb = yoyPct(sb);
  const scale = Math.max(5, Math.abs(ya ?? 0), Math.abs(yb ?? 0));
  return (
    <div className={`flex flex-wrap gap-x-10 gap-y-5 p-5 sm:p-7 ${last ? "" : "border-b border-border"}`}>
      <div className="min-w-0 flex-[1_1_480px]">
        <div className="font-serif text-[22px] font-medium text-ink">{title}</div>
        <div className="mt-3.5 flex flex-col gap-2.5">
          <BarRow entry={a} side="a" pct={barPct(Math.abs(ya ?? 0), scale)} negative={(ya ?? 0) < 0} value={fmtPct(ya, 1, true)} />
          <BarRow entry={b} side="b" pct={barPct(Math.abs(yb ?? 0), scale)} negative={(yb ?? 0) < 0} value={fmtPct(yb, 1, true)} />
        </div>
      </div>
      <div className="min-w-0 flex-[1_1_220px] self-center rounded-2xl bg-primary-soft/40 px-5 py-4">
        <div className="text-[13px] text-ink-muted">Average per year, last {years} years</div>
        <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
          {([[a, cagrPct(sa.slice(-(years + 1))), "a"], [b, cagrPct(sb.slice(-(years + 1))), "b"]] as const).map(([e, v, side]) => (
            <span key={e.slug}>
              <b className={`text-[13px] ${TONE[side].name}`}>{e.ticker}</b> <span className="font-serif text-2xl font-semibold text-ink">{fmtPct(v)}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GrowthSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const years = Math.max(1, Math.min(a.years.length, b.years.length) - 1);
  return (
    <Section title="Growth" lead="How much each number grew compared with the year before, and the average pace over several years. n/m means the starting value was zero or negative, so a percentage has no meaning. A hollow bar means below zero.">
      <BandCard title="Change from the year before">
        <GrowthBlock title="Revenue" a={a} b={b} sa={a.revenue} sb={b.revenue} years={years} />
        <GrowthBlock title="Net income" a={a} b={b} sa={a.netIncome} sb={b.netIncome} years={years} />
        <GrowthBlock title="Free cash flow" a={a} b={b} sa={a.fcf} sb={b.fcf} years={years} last />
      </BandCard>
    </Section>
  );
}

/* ---------- Profit from each $100 of sales ---------- */

const MARGINS: { label: string; hint: string; get: (e: CompareEntry) => number | null }[] = [
  { label: "Gross margin", hint: "After the direct cost of what it sells", get: (e) => marginPct(lastOf(e.grossProfit), lastOf(e.revenue)) },
  { label: "Operating margin", hint: "After also paying for R&D, sales and running the business", get: (e) => marginPct(lastOf(e.operatingIncome), lastOf(e.revenue)) },
  { label: "Net margin", hint: "After tax and everything else", get: (e) => marginPct(lastOf(e.netIncome), lastOf(e.revenue)) },
  { label: "Free cash flow margin", hint: "Cash left after investing in the business", get: (e) => marginPct(lastOf(e.fcf), lastOf(e.revenue)) },
];

export function ProfitSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  return (
    <Section title="Profit from each $100 of sales" lead="After each layer of cost, how many dollars are left. Latest fiscal year. A hollow bar means a loss or cash going out.">
      <BandCard title="Margins, latest fiscal year">
        {MARGINS.map((m, i) => {
          const va = m.get(a);
          const vb = m.get(b);
          return (
            <div key={m.label} className={`flex flex-wrap items-center gap-x-10 gap-y-3 px-5 py-6 sm:px-7 ${i < MARGINS.length - 1 ? "border-b border-border" : ""}`}>
              <div className="min-w-0 flex-[1_1_240px]">
                <div className="font-semibold text-ink">{m.label}</div>
                <div className="text-[13px] text-ink-muted">{m.hint}</div>
              </div>
              <div className="flex min-w-0 flex-[2_1_440px] flex-col gap-2">
                <BarRow entry={a} side="a" pct={barPct(Math.abs(va ?? 0), 100)} negative={(va ?? 0) < 0} value={fmtPct(va)} />
                <BarRow entry={b} side="b" pct={barPct(Math.abs(vb ?? 0), 100)} negative={(vb ?? 0) < 0} value={fmtPct(vb)} />
              </div>
            </div>
          );
        })}
      </BandCard>
    </Section>
  );
}

/* ---------- Financial cushion ---------- */

function CushionCard({ e, side, scale }: { e: CompareEntry; side: Side; scale: number }) {
  const net = e.cash - e.debt;
  const ratio = e.currentLiabilities > 0 ? e.currentAssets / e.currentLiabilities : null;
  return (
    <BandCard title={e.shortName} side={side} className="min-w-0 flex-[1_1_420px]">
      <div className="flex flex-col gap-3.5 p-5 sm:p-7">
        {([["Cash", e.cash, false], ["Debt", e.debt, true]] as const).map(([name, v, grey]) => (
          <div key={name} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-[13px] text-ink-muted">{name}</span>
            <div className="h-4 min-w-0 flex-1 rounded-full bg-border/60" aria-hidden="true">
              <div className={`h-full rounded-full ${grey ? "bg-chart-compare" : TONE[side].bar} ${v > 0 ? "min-w-[3px]" : ""}`} style={{ width: `${barPct(v, scale)}%` }} />
            </div>
            <span className="w-20 shrink-0 text-right font-semibold tabular-nums text-ink">{fmtMoney(v)}</span>
          </div>
        ))}
        <div className="mt-1.5 flex flex-wrap gap-3">
          <div className={`min-w-[140px] flex-1 rounded-2xl px-4 py-3 ${TONE[side].soft}`}>
            <div className="text-xs text-ink-muted">Cash minus debt</div>
            <div className="font-serif text-[28px] font-semibold leading-tight tabular-nums text-ink">{fmtMoney(net, true)}</div>
          </div>
          <div className={`min-w-[140px] flex-1 rounded-2xl px-4 py-3 ${TONE[side].soft}`}>
            <div className="text-xs text-ink-muted">Current ratio</div>
            <div className="font-serif text-[28px] font-semibold leading-tight tabular-nums text-ink">{fmtX(ratio)}</div>
          </div>
        </div>
      </div>
    </BandCard>
  );
}

export function CushionSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const scale = Math.max(a.cash, a.debt, b.cash, b.debt);
  return (
    <Section title="Financial cushion" lead="How much cash each company holds compared with the debt it owes, at the end of its latest fiscal year.">
      <div className="flex flex-wrap gap-5">
        <CushionCard e={a} side="a" scale={scale} />
        <CushionCard e={b} side="b" scale={scale} />
      </div>
      <p className="mt-4 max-w-[680px] text-sm text-ink-muted">
        Current ratio is what a company owns that it can turn into cash within a year, divided by what it must pay within a year. Above 1 means the near-term bills are covered.
      </p>
    </Section>
  );
}

/* ---------- Valuation multiples ---------- */

function MultipleRow({
  label,
  hint,
  a,
  b,
  va,
  vb,
  avgA,
  avgB,
  last,
}: {
  label: string;
  hint: string;
  a: CompareEntry;
  b: CompareEntry;
  va: number | null;
  vb: number | null;
  avgA?: number | null;
  avgB?: number | null;
  last?: boolean;
}) {
  const scale = Math.max(...[va, vb, avgA, avgB].filter((v): v is number => typeof v === "number" && v > 0), 1) * 1.15;
  const hasAvg = typeof avgA === "number" || typeof avgB === "number";
  const tickOf = (v: number | null | undefined) => (typeof v === "number" && v > 0 ? barPct(v, scale) : undefined);
  const valueOf = (v: number | null, avg: number | null | undefined) => (
    <>
      {fmtX(v)}
      {hasAvg && typeof avg === "number" && <span className="block text-xs font-normal text-ink-muted">avg {fmtX(avg)}</span>}
    </>
  );
  return (
    <div className={`flex flex-wrap items-center gap-x-10 gap-y-3 px-5 py-6 sm:px-7 ${last ? "" : "border-b border-border"}`}>
      <div className="min-w-0 flex-[1_1_240px]">
        <div className="font-semibold text-ink">{label}</div>
        <div className="text-[13px] text-ink-muted">{hint}</div>
      </div>
      <div className="flex min-w-0 flex-[2_1_440px] flex-col gap-2.5">
        <BarRow entry={a} side="a" pct={barPct(va, scale)} tick={tickOf(avgA)} value={valueOf(va, avgA)} valueWidth="w-24" />
        <BarRow entry={b} side="b" pct={barPct(vb, scale)} tick={tickOf(avgB)} value={valueOf(vb, avgB)} valueWidth="w-24" />
      </div>
    </div>
  );
}

export function ValuationSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  return (
    <Section
      title="How the market prices each"
      lead="A multiple is how many dollars investors pay for each $1 of profit or sales. A higher multiple is not good or bad by itself. This is not a comparison of fair value."
    >
      <BandCard title="Price multiples, latest">
        <MultipleRow label="P/E · price to earnings" hint="Price for each $1 of yearly profit. The black tick marks the company’s own 5-year average." a={a} b={b} va={a.pe} vb={b.pe} avgA={a.peAvg} avgB={b.peAvg} />
        <MultipleRow label="P/S · price to sales" hint="Price for each $1 of yearly sales" a={a} b={b} va={multiple(a.marketCap, a.revenueLtm)} vb={multiple(b.marketCap, b.revenueLtm)} />
        <MultipleRow label="P/FCF · price to free cash flow" hint="Price for each $1 of yearly free cash flow" a={a} b={b} va={multiple(a.marketCap, a.fcfLtm)} vb={multiple(b.marketCap, b.fcfLtm)} last />
      </BandCard>
      <p className="mt-4 max-w-[680px] text-sm text-ink-muted">P/S and P/FCF use the market value and the last 12 months of sales and free cash flow. The 5-year average is shown for P/E only.</p>
      <p className="mt-2 text-sm text-ink-muted">
        Share price data saved: {a.ticker} {a.priceDate}, {b.ticker} {b.priceDate}. Prices have likely moved since then.
      </p>
    </Section>
  );
}

/* ---------- Five years ---------- */

function RevenueBars({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const labels = fiscalYears(a, b);
  const n = labels.length;
  if (n < 2) return null;
  const ra = labels.map((l) => valueAt(a, a.revenue, l));
  const rb = labels.map((l) => valueAt(b, b.revenue, l));
  const { top, step } = niceScale(Math.max(...[...ra, ...rb].map((v) => v ?? 0)));
  const describe = (e: CompareEntry, r: (number | null)[]) =>
    `${e.ticker}: ${labels.flatMap((l, i) => (r[i] === null ? [] : [`${l} ${Math.round(r[i] as number)}`])).join(", ")}.`;
  const left = 56;
  const right = 980;
  const base = 260;
  const plotTop = 30;
  const y = (v: number) => base - (Math.max(0, v) / top) * (base - plotTop);
  const slot = (right - left) / n;
  const bw = Math.min(56, slot * 0.3);
  const grid: number[] = [];
  for (let v = step; v <= top + step / 1000; v += step) grid.push(v);
  const fmt = (v: number) => (v >= 100 ? String(Math.round(v)) : v.toFixed(1));

  return (
    <svg
      viewBox="0 0 1000 300"
      role="img"
      aria-label={`Revenue by fiscal year in billions of dollars. ${describe(a, ra)} ${describe(b, rb)}`}
      className="block h-auto w-full"
    >
      {grid.map((v) => (
        <g key={v}>
          <line x1={left} y1={y(v)} x2={right} y2={y(v)} className="stroke-border" strokeWidth="1" />
          <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="13" className="fill-ink-muted">
            {v.toLocaleString("en-US", { maximumFractionDigits: 2 })}
          </text>
        </g>
      ))}
      <line x1={left} y1={base} x2={right} y2={base} className="stroke-ink" strokeWidth="2" />
      <text x={left - 8} y={base + 4} textAnchor="end" fontSize="13" className="fill-ink-muted">0</text>
      {labels.map((label, i) => {
        const gx = left + slot * i + (slot - (2 * bw + 6)) / 2;
        const isLast = i === n - 1;
        return (
          <g key={label}>
            {([[a, ra[i], gx, TONE.a.fill], [b, rb[i], gx + bw + 6, TONE.b.fill]] as const).map(([e, v, x, fill]) =>
              v === null ? null : (
                <g key={e.slug}>
                  <rect x={x} y={y(v)} width={bw} height={base - y(v)} rx="6" className={fill} />
                  <text x={x + bw / 2} y={y(v) - 7} textAnchor="middle" fontSize="13" fontWeight="600" className="fill-ink">{fmt(v)}</text>
                </g>
              ),
            )}
            <text x={left + slot * i + slot / 2} y={base + 26} textAnchor="middle" fontSize="14" fontWeight={isLast ? 700 : 400} className={isLast ? "fill-ink" : "fill-ink-muted"}>
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const MARGIN_TABS = [
  { id: "gross", label: "Gross margin", num: (e: CompareEntry) => e.grossProfit },
  { id: "op", label: "Operating margin", num: (e: CompareEntry) => e.operatingIncome },
  { id: "net", label: "Net margin", num: (e: CompareEntry) => e.netIncome },
] as const;

function MarginChart({ a, b, name, num }: { a: CompareEntry; b: CompareEntry; name: string; num: (e: CompareEntry) => number[] }) {
  const labels = fiscalYears(a, b);
  const n = labels.length;
  const series = (e: CompareEntry) =>
    labels.map((l) => {
      const part = valueAt(e, num(e), l);
      const whole = valueAt(e, e.revenue, l);
      return part === null || whole === null ? null : marginPct(part, whole);
    });
  const sa = series(a);
  const sb = series(b);
  const vals = [...sa, ...sb].filter((v): v is number => v !== null);
  if (vals.length === 0 || n < 2) return <p className="mt-4 text-sm text-ink-muted">No margin figures for these companies.</p>;

  const lo = Math.min(0, ...vals);
  const { top, step } = niceScale(Math.max(Math.max(...vals), 1));
  const left = 56;
  const right = 980;
  const base = 260;
  const plotTop = 34;
  const y = (v: number) => base - ((v - lo) / (top - lo || 1)) * (base - plotTop);
  const x = (i: number) => left + ((right - left) * (i + 0.5)) / n;
  const grid: number[] = [];
  for (let v = step; v <= top + step / 1000; v += step) grid.push(v);
  const path = (s: (number | null)[]) =>
    s.flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)} ${y(v).toFixed(1)}`])).map((p, i) => `${i ? "L" : "M"}${p}`).join(" ");
  const lastA = lastOf(sa.filter((v): v is number => v !== null));
  const lastB = lastOf(sb.filter((v): v is number => v !== null));

  return (
    <svg
      viewBox="0 0 1000 300"
      role="img"
      aria-label={`${name} by fiscal year. ${a.ticker} latest ${fmtPct(lastA ?? null)}. ${b.ticker} latest ${fmtPct(lastB ?? null)}.`}
      className="block h-auto w-full"
    >
      {grid.map((v) => (
        <g key={v}>
          <line x1={left} y1={y(v)} x2={right} y2={y(v)} className="stroke-border" strokeWidth="1" />
          <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="13" className="fill-ink-muted">{v}%</text>
        </g>
      ))}
      <line x1={left} y1={y(0)} x2={right} y2={y(0)} className="stroke-ink" strokeWidth="2" />
      <text x={left - 8} y={y(0) + 4} textAnchor="end" fontSize="13" className="fill-ink-muted">0%</text>
      <path d={path(sa)} fill="none" className={TONE.a.stroke} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(sb)} fill="none" className={TONE.b.stroke} strokeWidth="3.5" strokeDasharray="8 6" strokeLinejoin="round" />
      {labels.map((label, i) => {
        const va = sa[i];
        const vb = sb[i];
        const aAbove = va !== null && (vb === null || va >= vb);
        const bAbove = vb !== null && (va === null || vb > va);
        return (
          <g key={label}>
            {va !== null && (
              <>
                <circle cx={x(i)} cy={y(va)} r="5.5" className={`fill-white ${TONE.a.stroke}`} strokeWidth="3" />
                <text x={x(i)} y={y(va) + (aAbove ? -13 : 24)} textAnchor="middle" fontSize="13" fontWeight="600" className="fill-ink">{fmtPct(va)}</text>
              </>
            )}
            {vb !== null && (
              <>
                <circle cx={x(i)} cy={y(vb)} r="5.5" className={`fill-white ${TONE.b.stroke}`} strokeWidth="3" />
                <text x={x(i)} y={y(vb) + (bAbove ? -13 : 24)} textAnchor="middle" fontSize="13" fontWeight="600" className="fill-ink">{fmtPct(vb)}</text>
              </>
            )}
            <text x={x(i)} y={base + 26} textAnchor="middle" fontSize="14" fontWeight={i === n - 1 ? 700 : 400} className={i === n - 1 ? "fill-ink" : "fill-ink-muted"}>{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function MarginTabs({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const [tab, setTab] = useState<(typeof MARGIN_TABS)[number]["id"]>("gross");
  const active = MARGIN_TABS.find((t) => t.id === tab) ?? MARGIN_TABS[0];
  return (
    <div>
      <div role="tablist" aria-label="Margin type" className="flex flex-wrap gap-2.5">
        {MARGIN_TABS.map((t) => (
          <button
            type="button"
            key={t.id}
            role="tab"
            id={`margin-tab-${t.id}`}
            aria-selected={t.id === tab}
            aria-controls="margin-panel"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] rounded-full border px-5 text-sm font-semibold ${t.id === tab ? "border-primary bg-primary text-white" : "border-border bg-white text-ink hover:border-primary"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="margin-panel" aria-labelledby={`margin-tab-${tab}`} className="mt-4 rounded-3xl border border-border bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-[24px] font-medium text-ink">{active.label}</h3>
          <LineKey a={a} b={b} />
        </div>
        <div className="mt-3 overflow-x-auto">
          <div className="min-w-[720px]">
            <MarginChart a={a} b={b} name={active.label} num={active.num} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HistorySection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  return (
    <Section title="Five years in one view" lead="Revenue and margins over several fiscal years, so one good or bad year does not mislead. Fiscal years end in different months. A gap means there is no figure for that year.">
      <div className="flex flex-col gap-5">
        <BandCard title="Revenue, $ billions">
          <div className="p-5 sm:p-7">
            <div className="mb-3 flex gap-5 text-[13px] font-semibold">
              <span className={`inline-flex items-center gap-2 ${TONE.a.name}`}><span className={`size-3 rounded ${TONE.a.bar}`} />{a.ticker}</span>
              <span className={`inline-flex items-center gap-2 ${TONE.b.name}`}><span className={`size-3 rounded ${TONE.b.bar}`} />{b.ticker}</span>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                <RevenueBars a={a} b={b} />
              </div>
            </div>
          </div>
        </BandCard>
        <MarginTabs a={a} b={b} />
      </div>
    </Section>
  );
}

/* ---------- What stands out ---------- */

function DuelBar({ pct, hollow, side }: { pct: number; hollow: boolean; side: Side }) {
  return (
    <div className={`flex h-3.5 w-full min-w-0 rounded-full bg-border/60 sm:w-auto sm:flex-1 ${side === "a" ? "justify-end" : ""}`} aria-hidden="true">
      <div
        className={`h-full rounded-full ${hollow ? `border-2 bg-white ${TONE[side].outline}` : TONE[side].bar} ${pct > 0 ? "min-w-[3px]" : ""}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function StandsOutSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  const rows = headToHead(a, b);
  if (rows.length === 0) return null;
  const value = "font-serif text-2xl font-semibold leading-tight tabular-nums text-ink sm:w-[124px] sm:shrink-0";
  return (
    <Section title="What stands out" lead="Facts that follow directly from the numbers on this page. They describe the businesses and do not say which one is better. A hollow bar means below zero.">
      <div className="rounded-3xl border border-border bg-white px-5 shadow-card sm:px-8">
        <div className="flex justify-between py-4 font-serif text-[22px] font-medium">
          <span className={TONE.a.name}>{a.shortName}</span>
          <span className={TONE.b.name}>{b.shortName}</span>
        </div>
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-t border-border py-5 sm:grid-cols-[1fr_220px_1fr] sm:gap-x-5">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <span className={value}>{r.textA}</span>
              <DuelBar pct={r.barA} hollow={r.hollowA} side="a" />
            </div>
            <div className="order-first col-span-2 text-center sm:order-none sm:col-span-1">
              <b className="block text-base font-semibold text-ink">{r.label}</b>
              <span className="text-xs leading-snug text-ink-muted">{r.caption}</span>
            </div>
            <div className="flex min-w-0 flex-col-reverse items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
              <DuelBar pct={r.barB} hollow={r.hollowB} side="b" />
              <span className={`${value} sm:text-right`}>{r.textB}</span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- How each makes money ---------- */

function MixBar({ e, side }: { e: CompareEntry; side: Side }) {
  const parts = mixSegments(e);
  if (parts.length === 0) return null;
  return (
    <div>
      <div className="mb-2 text-sm font-semibold"><span className={TONE[side].name}>{e.ticker}</span></div>
      <div className="flex h-10 gap-0.5 overflow-hidden rounded-xl" role="img" aria-label={`${e.shortName} revenue by product: ${parts.map((p) => `${p.name} ${p.share}%`).join(", ")}`}>
        {parts.map((p, i) => (
          <div
            key={p.name}
            className={`flex min-w-0 items-center justify-start overflow-hidden whitespace-nowrap px-3 text-[13px] font-semibold ${SEGMENT[side][Math.min(i, SEGMENT[side].length - 1)]}`}
            style={{ width: `${p.share}%` }}
          >
            {p.share >= 8 ? `${p.share}%` : ""}
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink">
        {parts.map((p, i) => (
          <li key={p.name} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`size-3 shrink-0 rounded ${SEGMENT[side][Math.min(i, SEGMENT[side].length - 1)]}`} />
            {p.name} <b className="font-semibold tabular-nums">{p.share}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MixSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  if (a.mix.length === 0 && b.mix.length === 0) return null;
  return (
    <Section title="How each one makes money" lead="Share of revenue by business line, from each company’s own page.">
      <BandCard title="Where the sales come from">
        <div className="flex flex-col gap-7 p-5 sm:p-7">
          <MixBar e={a} side="a" />
          <MixBar e={b} side="b" />
        </div>
      </BandCard>
    </Section>
  );
}

/* ---------- Strengths and risks ---------- */

type Point = CompareEntry["strengths"][number];

function PointCell({ p, className }: { p?: Point; className: string }) {
  return (
    <div className={`flex flex-col gap-2 border-t border-border p-5 sm:flex-row sm:gap-5 sm:p-6 ${className}`}>
      {p && (
        <>
          <span className="font-serif text-[26px] font-semibold leading-tight tabular-nums text-ink sm:w-[130px] sm:shrink-0">{p.value ?? "·"}</span>
          <p className="text-[15px] leading-relaxed text-ink">
            <b className="font-semibold">{p.name}.</b> {p.finding}
          </p>
        </>
      )}
    </div>
  );
}

function PointRows({ title, tone, a, b }: { title: string; tone: string; a: Point[]; b: Point[] }) {
  const count = Math.max(a.length, b.length);
  if (count === 0) return null;
  return (
    <>
      <div className={`col-span-2 px-5 py-3 font-serif text-xl font-medium sm:px-6 ${tone}`}>{title}</div>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="contents">
          <PointCell p={a[i]} className="" />
          <PointCell p={b[i]} className="border-l" />
        </div>
      ))}
    </>
  );
}

export function StrengthsSection({ a, b }: { a: CompareEntry; b: CompareEntry }) {
  return (
    <Section title="Strengths and risks" lead="Taken from each company’s own page, each with the number behind it.">
      <div className="overflow-hidden rounded-3xl border border-border bg-white">
        <div className="grid grid-cols-2">
          <div className={`${TONE.a.band} px-5 py-5 font-serif text-[26px] font-medium text-white sm:px-6`}>{a.shortName}</div>
          <div className={`${TONE.b.band} px-5 py-5 font-serif text-[26px] font-medium text-white sm:px-6`}>{b.shortName}</div>
          <PointRows title="Strengths" tone={POINT_TONE.strengths} a={a.strengths} b={b.strengths} />
          <PointRows title="Risks" tone={POINT_TONE.risks} a={a.risks} b={b.risks} />
        </div>
      </div>
    </Section>
  );
}