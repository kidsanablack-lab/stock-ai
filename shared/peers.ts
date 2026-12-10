// Put this file at shared/peers.ts (it replaces the current one).
//
// One place for the numbers of every company that appears in another company's "Competitors" chart.
// All numbers come from the saved API data (data/raw/<TICKER>.json) through buildFacts, so Apple has
// the same revenue, free cash flow and net debt on every page.
//
// Basis (decided): each company uses ITS OWN latest 12 months for revenue, growth, operating margin and
// free cash flow. Net debt uses ITS OWN latest fiscal year-end balance sheet (the saved data has annual
// balance sheets only). peerCaveat() writes the exact dates into the page, so the caveat always matches.
//
// Net debt sign: positive = net debt, negative = net cash (same as the existing data files).
//
// WHAT CHANGED: the nine companies below are still imported statically (so nothing that works today can break).
// Any OTHER ticker is now read from data/raw/<TICKER>.json when it is first asked for, so a new rival needs only
//   npx tsx --env-file=.env.local scripts/fetch-company-data.ts <TICKER>
// and no edit in this file. Its name comes from the saved quote. To use a nicer name, add one line to NAMES
// (XOM, CVX and COP were added because the saved quote of XOM reads "Exxonmobil Holdings Corporation").
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { CompetitorsData } from "@/lib/company-next/types";
import { buildFacts, type Facts, type RawFmp } from "@/lib/company-data/facts";
import rawAapl from "@/data/raw/AAPL.json";
import rawAmd from "@/data/raw/AMD.json";
import rawAmzn from "@/data/raw/AMZN.json";
import rawGoogl from "@/data/raw/GOOGL.json";
import rawIntc from "@/data/raw/INTC.json";
import rawMeta from "@/data/raw/META.json";
import rawMsft from "@/data/raw/MSFT.json";
import rawNflx from "@/data/raw/NFLX.json";
import rawNvda from "@/data/raw/NVDA.json";

type Company = CompetitorsData["companies"][number];
export type PeerMetrics = NonNullable<Company["metrics"]>;

const STATIC_RAW: Record<string, unknown> = {
  AAPL: rawAapl,
  MSFT: rawMsft,
  GOOGL: rawGoogl,
  AMZN: rawAmzn,
  META: rawMeta,
  NFLX: rawNflx,
  NVDA: rawNvda,
  AMD: rawAmd,
  INTC: rawIntc,
};

// Display names that differ from the name in the saved quote.
const NAMES: Record<string, string> = {
  AAPL: "Apple",
  MSFT: "Microsoft",
  GOOGL: "Alphabet",
  AMZN: "Amazon",
  META: "Meta",
  NFLX: "Netflix",
  NVDA: "NVIDIA",
  AMD: "AMD",
  INTC: "Intel",
  V: "Visa",
  MA: "Mastercard",
  PYPL: "PayPal",
  XOM: "ExxonMobil",
  CVX: "Chevron",
  COP: "ConocoPhillips",
};

export type PeerTicker = string;

const rawCache = new Map<string, RawFmp>();
/** The saved API data of one ticker. Stops with a clear message when the file does not exist. */
export function rawOf(ticker: string): RawFmp {
  let r = rawCache.get(ticker);
  if (r) return r;
  if (STATIC_RAW[ticker]) {
    r = STATIC_RAW[ticker] as unknown as RawFmp;
  } else {
    if (!/^[A-Z0-9.\-]+$/.test(ticker)) throw new Error(`peers.ts: "${ticker}" is not a ticker (upper case letters and digits).`);
    const file = path.join(process.cwd(), "data", "raw", `${ticker}.json`);
    if (!existsSync(file)) {
      throw new Error(`peers.ts: data/raw/${ticker}.json does not exist. Run: npx tsx --env-file=.env.local scripts/fetch-company-data.ts ${ticker}`);
    }
    r = JSON.parse(readFileSync(file, "utf8")) as RawFmp;
  }
  rawCache.set(ticker, r);
  return r;
}

const factsCache = new Map<string, Facts>();
export function factsOf(ticker: string): Facts {
  let f = factsCache.get(ticker);
  if (!f) {
    f = buildFacts(rawOf(ticker));
    factsCache.set(ticker, f);
  }
  return f;
}

function nameOf(ticker: string): string {
  if (NAMES[ticker]) return NAMES[ticker];
  const q = (rawOf(ticker).quote?.[0] ?? {}) as Record<string, unknown>;
  return typeof q.name === "string" && q.name.trim() !== "" ? q.name : ticker;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const last = <T,>(a: T[]) => a[a.length - 1];

// A missing number must stop the build with a clear message. A silent 0 on a chart is worse.
function need(v: number | null | undefined, what: string, ticker: string): number {
  if (v === null || v === undefined || !Number.isFinite(v)) {
    throw new Error(`peers.ts: ${what} is missing for ${ticker}. Check data/raw/${ticker}.json (re-run fetch-company-data.ts).`);
  }
  return v;
}

/** The six numbers one company shows in a Competitors chart, in billions and percent. */
export function peerMetrics(ticker: PeerTicker): PeerMetrics {
  const f = factsOf(ticker);
  const rev = need(f.ttm.revenue, "last-12-month revenue", ticker);
  const op = need(f.ttm.operatingIncome, "last-12-month operating income", ticker);
  const fcf = need(f.ttm.fcf, "last-12-month free cash flow", ticker);
  const cash = need(last(f.cash), "cash", ticker);
  const debt = need(last(f.debt), "debt", ticker);
  return {
    revenue: round1(rev),
    growth: round1(need(f.ttm.growth, "last-12-month growth", ticker)),
    opMargin: round1((op / rev) * 100),
    fcf: round1(fcf),
    fcfMargin: round1((fcf / rev) * 100),
    netDebt: round1(debt - cash),
  };
}

/** A company entry for competitors.companies: your description and kind, with the numbers filled in from the saved data. */
export function peerCompany(ticker: PeerTicker, base: Omit<Company, "metrics" | "name" | "ticker">): Company {
  return { ...base, name: nameOf(ticker), ticker, metrics: peerMetrics(ticker) };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/**
 * The caveat for the Competitors section, written from the data actually used.
 * `tickers` = the companies that have numbers in the chart (own company first).
 * `extra` = optional company-specific sentences, added before the last sentence.
 */
export function peerCaveat(tickers: PeerTicker[], extra?: string): string {
  const quarter = tickers.map((t) => `${nameOf(t)} ${fmtDate(factsOf(t).latestQuarter)}`).join("; ");
  const yearEnd = tickers.map((t) => `${nameOf(t)} ${fmtDate(factsOf(t).fiscalYearEnd)}`).join("; ");
  return [
    "All figures are US-reported. Revenue, growth, operating margin and free cash flow are each company’s own last 12 months, to its latest reported quarter, so the periods do not line up exactly (" + quarter + ").",
    "Net debt uses each company’s latest fiscal year-end balance sheet (" + yearEnd + ") and is short-term plus long-term debt minus cash and short-term investments, without leases. A negative number means net cash.",
    extra,
    "Businesses differ, so read gaps as clues, not scores.",
  ]
    .filter(Boolean)
    .join(" ");
}