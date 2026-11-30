// Section 19: Competitors (category: Business).
// One question: who does the company compete with, and how does it compare on results?
// Company-neutral: the company name comes from `data` (the company marked kind "self").
// The wording of the market share card also comes from `data.shares` (memberNoun, measureLabel), so no hardware wording
// is written in this file. `data.shares` is optional: without it the card is hidden and the orbit map uses the full width.
// The third small card ("held by the N named ...") only makes sense next to an "Others" row (an item with muted: true).
// Without one, the named players add up to 100%, so the card is hidden and the other two share the row.
// Negative values (for example negative free cash flow) and net debt are shown with a minus sign and red bars.
// Server Component. No client JS needed.
//
// Redesign (looks only): header answer card, Part 1 "orbit map + result card", Part 2 "scoreboard table".
// Part 3 keeps its old layout; only the Growth rank box is now light blue.
// The three rival groups in "What each rival does" show an icon in front of the title.
// Styling is Tailwind utilities with Scope tokens, like the old file, so there is no separate CSS file.
//
// Latest changes (layout only):
// 1. "What each rival does" splits the card by how many groups the company has. Three groups: three equal columns.
//    Two groups: two equal halves. One group: one full-width column. The empty third column is gone.
// 2. In Part 3, the "Each dot is a company..." note is no longer inside the left card. It sits under both cards,
//    full width, so the two cards end level and the left card has no leftover gap.
// 3. Orbit map: the ring names are gone from the rings. The pill style now shows how close a rival is
//    (direct = solid blue, indirect = thick blue outline, future = thin grey outline), and a legend under the blue
//    header names the three styles. The rings are plain light-blue steps with a thin outline.
// 4. Market share card: the blue part is now only the header (rank). The two number cards, the bars and the note
//    sit in a white body. Each bar row has the name and the number on one line and the bar under it, so long names
//    such as "Google (Alphabet)" are no longer cut off.
// 5. Market share bar colours: all blue, but every row now has its own shade so the rows can be told apart.
//    The company of the page is the darkest blue. Its rivals go from a medium blue (the biggest rival) to a light blue
//    (the smallest rival), spread evenly over however many rivals there are, so the colours still work with 2 or with
//    10 rivals. "Others" is always grey, because it is a group and not a company. The colours are computed in
//    code (inline style), so Tailwind does not need to know them.

import type {
  CompetitorCompany,
  CompetitorMetricKey as MetricKey,
  CompetitorsData,
} from "@/lib/company-next/types";
import SectionNote from "./SectionNote";

// The data types live in lib/company-next/types.ts. They are re-exported here so older imports keep working.
// (MetricKey was the old name of CompetitorMetricKey.)
export type { CompetitorCompany, CompetitorsData } from "@/lib/company-next/types";
export type { CompetitorMetricKey as MetricKey } from "@/lib/company-next/types";

type MetricDef = {
  key: MetricKey;
  label: string;
  hint: string;
  better: "higher" | "lower";
  fmt: (v: number) => string;
};

const sgn = (v: number) => (v < 0 ? "−" : "");
const money = (v: number) => `${sgn(v)}$${Math.abs(v)}B`;
const pct = (v: number) => `${sgn(v)}${Math.abs(v).toFixed(1)}%`;

const METRICS: MetricDef[] = [
  { key: "revenue", label: "Revenue", hint: "Higher means a bigger business.", better: "higher", fmt: money },
  {
    key: "growth",
    label: "Revenue growth",
    hint: "Higher means faster growth.",
    better: "higher",
    fmt: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`,
  },
  { key: "opMargin", label: "Operating margin", hint: "Higher means more profit from the core business.", better: "higher", fmt: pct },
  { key: "fcf", label: "Free cash flow", hint: "Higher means more cash left after investing. A minus sign means more cash went out than came in.", better: "higher", fmt: money },
  { key: "fcfMargin", label: "Free cash flow margin", hint: "Higher means more cash from each $100 of sales.", better: "higher", fmt: pct },
  {
    key: "netDebt",
    label: "Net debt",
    hint: "Lower is better. A minus sign means net cash, and a plain number means net debt.",
    better: "lower",
    fmt: money,
  },
];

// icon = a Tabler icon class, shown in the tile in front of each group title.
const GROUPS: { kind: CompetitorCompany["kind"]; title: string; sub: string; icon: string }[] = [
  { kind: "direct", title: "Direct rivals", sub: "Sell similar products to the same customers", icon: "ti-swords" },
  { kind: "indirect", title: "Indirect rivals", sub: "Compete for the same time and spending", icon: "ti-arrows-split" },
  { kind: "future", title: "Possible future entrants", sub: "Not yet comparable", icon: "ti-hourglass" },
];

// Column classes for the "What each rival does" card, by number of groups shown. Written out in full so Tailwind generates them.
const GROUP_COLS: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
};

// Colours of the market share bars (RGB triplets so we can blend between them).
// SELF is the company of the page: always the darkest blue.
// NEAR to FAR is the range for its rivals: the biggest rival gets NEAR, the smallest gets FAR, the rest are spread evenly
// in between. FAR is kept dark enough to stay visible on the grey bar track.
// OTHERS is grey on purpose: it is a group of many small companies, not one rival.
const SHARE_SELF = "#1E3A8A";
const SHARE_NEAR: [number, number, number] = [79, 125, 232]; // #4F7DE8
const SHARE_FAR: [number, number, number] = [169, 194, 245]; // #A9C2F5
const SHARE_OTHERS = "#CBD5E1";

function blend(a: [number, number, number], b: [number, number, number], t: number) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(", ")})`;
}

// Rings for the orbit diagram. Each ring is an orbit: the names sit ON the ring line, like planets on an orbit.
// radius = distance of the names from the centre, as % of the diagram width. size is always radius x 2, so a ring
// line and its names are at the same distance. (Before, the names sat on the line by accident and also ran into the
// next ring, because a name is wider than the space between two rings.)
// tint = how much primary blue is mixed into white for the ring fill. edge = the same for the ring outline.
// label is only used in the legend now, not written on the rings.
const RINGS: {
  kind: CompetitorCompany["kind"];
  label: string;
  size: number;
  radius: number;
  tint: number;
  edge: number;
}[] = [
  { kind: "future", label: "Possible future entrants", size: 94, radius: 47, tint: 4, edge: 16 },
  { kind: "indirect", label: "Indirect rivals", size: 72, radius: 36, tint: 9, edge: 24 },
  { kind: "direct", label: "Direct rivals", size: 48, radius: 24, tint: 16, edge: 34 },
];

// Pill style per group. The style itself tells how close the rival is. The legend uses the same classes.
const PILL: Partial<Record<CompetitorCompany["kind"], string>> = {
  direct: "border border-primary bg-primary text-white",
  indirect: "border-[3px] border-primary bg-white text-ink",
  future: "border border-ink-muted/50 bg-white text-ink-muted",
};

// Where each name goes on its ring. Angles are in degrees (0 = right, 90 = down). Names are placed one by one,
// inner ring first, and each one takes the angle on its ring where it stays furthest from the names already placed
// and from the centre circle. A long name such as "TikTok (ByteDance)" therefore ends up near the top or bottom of
// its ring, where there is room, instead of sharing an angle with a name on the next ring.
// START is the angle tried first when several angles are equally good (for example the first name on a ring).
const START: Record<string, number> = { direct: 160, indirect: 200, future: 125 };
const PILL_REF = 460; // diagram width in px used to estimate how wide a name is, as a share of the diagram
const CENTER_R = 11; // radius of the centre circle, as % of the diagram width (the circle is 22% wide)
const EDGE = 49; // names must stay inside this distance from the centre, in % of the diagram width

type Box = { x: number; y: number; w: number; h: number };

// Space between two boxes (negative when they overlap).
function boxGap(a: Box, b: Box) {
  const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
  const dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
  return dx < 0 && dy < 0 ? Math.max(dx, dy) : Math.hypot(Math.max(0, dx), Math.max(0, dy));
}

function placeOrbit(companies: CompetitorCompany[]) {
  const spots = new Map<string, { left: number; top: number }>();
  const placed: Box[] = [];
  for (const r of [...RINGS].reverse()) {
    for (const c of companies.filter((x) => x.kind === r.kind)) {
      // Rough size of the name: about 8px a letter plus padding and border, 40px high.
      const w = ((c.name.length * 8 + 40) / PILL_REF) * 100;
      const h = (40 / PILL_REF) * 100;
      let best = { score: -Infinity, x: 0, y: 0 };
      for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const box: Box = { x: r.radius * Math.cos(rad), y: r.radius * Math.sin(rad), w, h };
        // Distance to the centre circle and to every name placed so far. Beyond 10% apart is "far enough".
        const toCentre =
          Math.hypot(Math.max(0, Math.abs(box.x) - w / 2), Math.max(0, Math.abs(box.y) - h / 2)) - CENTER_R;
        let score = Math.min(toCentre, 10);
        for (const p of placed) score = Math.min(score, boxGap(box, p), 10);
        // Leaving the diagram is much worse than being close to a neighbour.
        score -= 5 * Math.max(0, Math.abs(box.x) + w / 2 - EDGE, Math.abs(box.y) + h / 2 - EDGE);
        // Tiny pull towards the start angle, so equal choices are stable.
        const away = Math.abs(deg - (START[r.kind] ?? 0));
        score -= 0.001 * Math.min(away, 360 - away);
        if (score > best.score) best = { score, x: box.x, y: box.y };
      }
      placed.push({ x: best.x, y: best.y, w, h });
      spots.set(c.id, { left: 50 + best.x, top: 50 + best.y });
    }
  }
  return spots;
}

const CARD = "rounded-3xl border border-border bg-white";
// Blue header band used on every white card in this section.
const HEAD = "bg-primary px-6 py-5 text-white sm:px-7";
const HEAD_TITLE = "font-serif text-[22px] font-semibold leading-tight";
// Purple-tinted note (no yellow in Scope). Used for "not in the charts" notes.
const NOTE =
  "rounded-xl bg-[color-mix(in_srgb,var(--cat-2)_8%,#ffffff)] px-3 py-2.5 text-[13px] leading-relaxed text-ink";

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function ordinal(n: number) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const suffix = n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function SubHeading({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="mb-6">
      <h3 className="max-w-[780px] font-serif text-[clamp(26px,3vw,32px)] font-semibold leading-tight tracking-tight text-ink">
        {title}
      </h3>
      <p className="mt-2 max-w-[680px] text-[15px] leading-relaxed text-ink-muted">{intro}</p>
    </div>
  );
}

// Zoom the axes to where the companies sit.
function niceAxis(min: number, max: number, padLo: number, padHi: number, minStep: number) {
  // Pick a round step so the axis shows about 8 labels at most, however wide the range is.
  const span = max + padHi - (min - padLo);
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s >= minStep && span / s <= 7) ?? 100;
  const lo = Math.floor((min - padLo) / step) * step;
  let hi = Math.ceil((max + padHi) / step) * step;
  if (hi <= lo) hi = lo + step;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  return { lo, hi, ticks };
}

function scatterAxes(rows: { x: number; y: number }[]) {
  const xs = rows.map((r) => r.x);
  const ys = rows.map((r) => r.y);
  return {
    x: niceAxis(Math.min(...xs), Math.max(...xs), 4, 1, 2),
    y: niceAxis(Math.min(...ys), Math.max(...ys), 10, 3, 10),
  };
}

// Growth (x) against operating margin (y). The top right is fast and profitable.
function Scatter({ rows }: { rows: { name: string; x: number; y: number; self: boolean }[] }) {
  const W = 680;
  const H = 440;
  const pl = 64;
  const pr = 84;
  const pt = 16;
  const pb = 58;
  const { x: xa, y: ya } = scatterAxes(rows);
  const X = (v: number) => pl + ((W - pl - pr) * (v - xa.lo)) / (xa.hi - xa.lo);
  const Y = (v: number) => H - pb - ((H - pb - pt) * (v - ya.lo)) / (ya.hi - ya.lo);
  const f = (v: number) => Number(v.toFixed(1));

  // The "fast and profitable" zone is the top-right quarter of the chart.
  const zx = X((xa.lo + xa.hi) / 2);
  const zy = Y(ya.hi);
  const zw = X(xa.hi) - zx;
  const zh = Y((ya.lo + ya.hi) / 2) - zy;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Operating margin against revenue growth: ${rows
        .map((r) => `${r.name} ${r.y.toFixed(1)}% margin at ${r.x.toFixed(1)}% growth`)
        .join("; ")}`}
      className="block h-auto w-full min-w-[520px]"
    >
      <rect x={f(zx)} y={f(zy)} width={f(zw)} height={f(zh)} rx={18} className="fill-success" fillOpacity={0.12} />
      <text x={f(zx + 14)} y={f(zy + zh - 12)} textAnchor="start" fontSize={12} fontWeight={600} className="fill-success">
        Fast and profitable
      </text>

      {ya.ticks.map((v) => (
        <g key={`y${v}`}>
          <line x1={pl} x2={X(xa.hi)} y1={f(Y(v))} y2={f(Y(v))} className="stroke-border" />
          <text x={pl - 10} y={f(Y(v) + 4)} textAnchor="end" fontSize={12} className="fill-ink-muted">
            {v}%
          </text>
        </g>
      ))}
      {xa.ticks.map((v) => (
        <text key={`x${v}`} x={f(X(v))} y={H - pb + 20} textAnchor="middle" fontSize={12} className="fill-ink-muted">
          {v}%
        </text>
      ))}
      <text x={f((pl + X(xa.hi)) / 2)} y={H - 8} textAnchor="middle" fontSize={13} className="fill-ink-muted">
        Revenue growth (higher is faster)
      </text>
      <text
        transform={`translate(14 ${f((pt + H - pb) / 2)}) rotate(-90)`}
        textAnchor="middle"
        fontSize={13}
        className="fill-ink-muted"
      >
        Operating margin (higher is more profitable)
      </text>

      {rows.map((r) => {
        const x = f(X(r.x));
        const y = f(Y(r.y));
        // The company's own label goes left; others go right unless they would run off the edge.
        const estWidth = r.name.length * 8.5 + 14;
        const left = r.self || x + 14 + estWidth > W - 4;
        return (
          <g key={r.name}>
            <circle
              cx={x}
              cy={y}
              r={r.self ? 12 : 9}
              className={r.self ? "fill-primary stroke-white" : "fill-ink-muted stroke-white"}
              fillOpacity={r.self ? 1 : 0.6}
              strokeWidth={3}
            />
            <text
              x={left ? x - 18 : x + 18}
              y={y + 5}
              textAnchor={left ? "end" : "start"}
              fontSize={r.self ? 15 : 14}
              fontWeight={600}
              className={r.self ? "fill-primary-ink" : "fill-ink"}
            >
              {r.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Competitors({ data }: { data: CompetitorsData }) {
  const orbit = placeOrbit(data.companies);
  const self = data.companies.find((c) => c.kind === "self") ?? data.companies[0];
  const plotted = data.companies.filter((c) => c.metrics && Object.keys(c.metrics).length > 0);
  const peers = self ? plotted.filter((c) => c.id !== self.id) : [];
  const hasCompare = !!self?.metrics && peers.length > 0;

  // The rival groups that have at least one company. The card splits into this many equal columns (1, 2 or 3).
  const visibleGroups = GROUPS.map((g) => ({ g, list: data.companies.filter((c) => c.kind === g.kind) })).filter(
    (x) => x.list.length > 0,
  );
  const groupCols = GROUP_COLS[visibleGroups.length] ?? GROUP_COLS[3];

  // Market share card. `shares` is optional: without it the card is hidden and the orbit map takes the full width.
  const shares = data.shares;
  // Wording comes from the data. Neutral words are used when the data does not give any.
  const noun = shares?.memberNoun ?? "companies";
  const measure = shares?.measureLabel ?? "market share";

  // Where the company ranks in the market-share bar (named players only, not "Others").
  const named = shares ? [...shares.items].filter((i) => !i.muted).sort((a, b) => b.value - a.value) : [];
  const mineShare = named.find((i) => i.self);
  const shareMax = shares ? Math.max(...shares.items.map((i) => i.value), 1e-9) : 1;
  const shareRank = mineShare ? named.indexOf(mineShare) + 1 : 0;
  const shareLeader = named[0];
  const shareNext = named[1];
  const shareGap =
    mineShare && shareLeader
      ? shareRank === 1
        ? shareNext
          ? mineShare.value - shareNext.value
          : 0
        : shareLeader.value - mineShare.value
      : 0;
  const shareGapLabel = shareRank === 1 ? (shareNext ? `ahead of ${shareNext.name}` : "") : `behind ${shareLeader?.name ?? ""}`;
  const namedTotal = named.reduce((s, i) => s + i.value, 0);
  // "Held by the N named ..." only means something when an "Others" row shows the rest of the market.
  // Without one, the named players add up to 100% by definition, so the card is left out.
  const hasOthers = shares ? shares.items.some((i) => i.muted) : false;

  // Bar colour per row. The company itself is the darkest blue, "Others" is grey, and the named rivals are spread
  // from a medium blue (biggest) to a light blue (smallest), however many there are. `named` is already sorted by value.
  const shareRivals = named.filter((i) => !i.self);
  const shareColor = (it: { self?: boolean; muted?: boolean }) => {
    if (it.self) return SHARE_SELF;
    if (it.muted) return SHARE_OTHERS;
    const idx = shareRivals.findIndex((r) => r === it);
    const t = shareRivals.length > 1 && idx >= 0 ? idx / (shareRivals.length - 1) : 0;
    return blend(SHARE_NEAR, SHARE_FAR, t);
  };

  // Per-measure ranks, using only the companies that have a value for that measure.
  const compare = hasCompare
    ? METRICS.flatMap((m) => {
        const mine = self.metrics![m.key];
        if (mine === undefined) return [];
        const vals = plotted.flatMap((c) => {
          const v = c.metrics![m.key];
          return v === undefined ? [] : [{ c, v }];
        });
        const rivals = vals.filter((x) => x.c.id !== self.id);
        if (rivals.length === 0) return [];
        const ordered = [...vals].sort((a, b) => (m.better === "lower" ? a.v - b.v : b.v - a.v));
        const rank = ordered.findIndex((x) => x.c.id === self.id) + 1;
        const med = median(rivals.map((x) => x.v));
        return [{ m, vals, ordered, rank, med, mine }];
      })
    : [];

  // Ahead or behind the median rival.
  const ahead: string[] = [];
  const behind: string[] = [];
  compare.forEach(({ m, med, mine }) => {
    const isAhead = m.better === "higher" ? mine > med : mine < med;
    (isAhead ? ahead : behind).push(m.label.toLowerCase());
  });
  const measured = ahead.length + behind.length;

  // Table columns for Part 2: the company first, then its peers.
  const cols = hasCompare ? [self, ...peers] : [];
  const tableCols = `300px repeat(${cols.length}, minmax(0, 1fr)) 150px`;

  const scatterRows = plotted.flatMap((c) =>
    c.metrics!.growth !== undefined && c.metrics!.opMargin !== undefined
      ? [{ name: c.name, x: c.metrics!.growth, y: c.metrics!.opMargin, self: c.id === self.id }]
      : [],
  );
  const growthCompare = compare.find((c) => c.m.key === "growth");
  const growthRank = growthCompare?.rank ?? 0;
  const growthCount = growthCompare?.vals.length ?? 0;
  const marginCompare = compare.find((c) => c.m.key === "opMargin");
  const marginRank = marginCompare?.rank ?? 0;
  const marginCount = marginCompare?.vals.length ?? 0;
  const hasScatter = hasCompare && scatterRows.length >= 3 && marginRank > 0 && growthRank > 0;
  const axes = hasScatter ? scatterAxes(scatterRows) : null;

  return (
    <section id="competitors" className="scroll-mt-24 bg-white py-8 sm:py-10">
      <div className="mx-auto w-full max-w-[1120px] px-5 sm:px-6">
        {/* Header */}
        <header>
          <h2 className="max-w-[900px] font-serif text-[clamp(30px,3.8vw,40px)] font-medium leading-[1.1] tracking-[-0.01em] text-ink">
            {data.title}
          </h2>
          <p className="mt-2 max-w-[680px] text-sm leading-relaxed text-ink-muted sm:text-[15px]">{data.lead}</p>
        </header>

        {/* The answer first: how many measures the company leads on */}
        {hasCompare && measured > 0 && (
          <div className="mt-6 overflow-hidden rounded-panel border border-border bg-white">
            <div className="bg-primary px-6 py-6 text-white sm:px-8">
              <div className="text-base font-medium text-white">Against the median rival, {self.name} is ahead on</div>
              <div className="mt-3 flex items-baseline gap-[0.25em] font-serif text-[clamp(52px,7vw,76px)] font-semibold leading-none tracking-[-0.02em] text-white">
                <span>{ahead.length}</span>
                <span className="text-[0.4em] tracking-normal">of {measured} measures</span>
              </div>
            </div>
            <div className="grid gap-6 px-6 pb-7 pt-6 sm:grid-cols-2 sm:gap-8 sm:px-8">
              <div className="border-t border-border pt-5">
                <div className="text-sm font-semibold text-success">Ahead</div>
                <p className="mt-2 text-[17px] leading-snug text-ink">{ahead.length ? ahead.join(", ") : "None"}</p>
              </div>
              <div className="border-t border-border pt-5">
                <div className="text-sm font-semibold text-danger">Behind</div>
                <p className="mt-2 text-[17px] leading-snug text-ink">{behind.length ? behind.join(", ") : "None"}</p>
              </div>
            </div>
          </div>
        )}

        {/* Part 1: who the rivals are */}
        <div className="pt-12">
          <SubHeading title={data.overviewTitle} intro={data.overviewIntro} />
          <div
            className={`grid gap-5 ${
              shares ? "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-stretch" : ""
            }`}
          >
            {/* Left: orbit map */}
            <div className={`${CARD} overflow-hidden`}>
              <div className={HEAD}>
                <div className={HEAD_TITLE}>How close each rival is</div>
                <div className="mt-1 text-sm leading-snug">
                  Closer to {self.name} means a closer fight for the same customers.
                </div>
              </div>
              {/* Legend: the three pill styles, named once instead of writing the names on the rings. */}
              <ul className="flex flex-wrap items-center gap-x-7 gap-y-2.5 px-5 pt-6 sm:px-7">
                {[...RINGS]
                  .reverse()
                  .filter((r) => data.companies.some((c) => c.kind === r.kind))
                  .map((r) => (
                    <li key={r.kind} className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                      <span aria-hidden="true" className={`h-5 w-10 shrink-0 rounded-full ${PILL[r.kind] ?? ""}`} />
                      {r.label}
                    </li>
                  ))}
              </ul>
              <div className="px-4 pb-8 pt-6 sm:px-6">
                <div className="relative mx-auto aspect-square w-full max-w-[540px]">
                  {RINGS.map((r) => (
                    <div
                      key={r.kind}
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
                      style={{
                        width: `${r.size}%`,
                        height: `${r.size}%`,
                        background: `color-mix(in srgb, var(--color-primary) ${r.tint}%, #ffffff)`,
                        borderColor: `color-mix(in srgb, var(--color-primary) ${r.edge}%, #ffffff)`,
                      }}
                    />
                  ))}

                  <div className="absolute left-1/2 top-1/2 grid aspect-square w-[22%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#16286B] p-1.5 text-center">
                    <span className="font-serif text-[clamp(12px,2.3vw,16px)] font-semibold leading-tight text-white">{self.name}</span>
                  </div>

                  {RINGS.map((r) => {
                    const list = data.companies.filter((c) => c.kind === r.kind);
                    return list.map((c) => {
                      const spot = orbit.get(c.id);
                      if (!spot) return null;
                      return (
                        <span
                          key={c.id}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:text-sm ${PILL[r.kind] ?? ""}`}
                          style={{ left: `${spot.left}%`, top: `${spot.top}%` }}
                        >
                          {c.name}
                        </span>
                      );
                    });
                  })}
                </div>
              </div>
            </div>

            {/* Right: result card with the market share ranking. Hidden when the data has no shares. */}
            {shares && (
              <div className="flex flex-col overflow-hidden rounded-panel border border-border bg-white">
                {/* Blue header: only the rank. Without a rank, the chart title takes its place. */}
                <div className="bg-primary px-6 py-6 text-white sm:px-7 sm:py-7">
                  {mineShare && shareRank > 0 ? (
                    <div>
                      <div className="text-base font-medium text-white">{self.name} ranks</div>
                      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 font-serif">
                        <span className="text-[clamp(56px,7vw,76px)] font-semibold leading-none tracking-[-0.03em]">
                          {ordinal(shareRank)}
                        </span>
                        <span className="font-sans text-base font-medium">
                          of the {named.length} {noun} named
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className={HEAD_TITLE}>{shares.title}</div>
                  )}
                </div>

                {/* White body: number cards, bars, note. */}
                <div className="flex flex-1 flex-col gap-6 p-6 sm:p-7">
                {mineShare && (
                  <div className={`grid gap-2.5 ${hasOthers ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                    <div className="rounded-2xl bg-primary-soft px-4 py-3.5 text-ink">
                      <div className="font-serif text-2xl font-semibold leading-tight">{mineShare.value.toFixed(1)}%</div>
                      <div className="mt-1.5 text-[13px] leading-snug text-ink">
                        {self.name}’s {measure}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-primary-soft px-4 py-3.5 text-ink">
                      <div className="font-serif text-2xl font-semibold leading-tight">{shareGap.toFixed(1)} pts</div>
                      <div className="mt-1.5 text-[13px] leading-snug text-ink">{shareGapLabel}</div>
                    </div>
                    {hasOthers && (
                      <div className="rounded-2xl bg-primary-soft px-4 py-3.5 text-ink">
                        <div className="font-serif text-2xl font-semibold leading-tight">{namedTotal.toFixed(1)}%</div>
                        <div className="mt-1.5 text-[13px] leading-snug text-ink">
                          held by the {named.length} named {noun}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  {mineShare && shareRank > 0 && (
                    <h4 className="text-[17px] font-semibold leading-snug text-ink">{shares.title}</h4>
                  )}
                  <ul className={`grid gap-5 ${mineShare && shareRank > 0 ? "mt-5" : ""}`}>
                    {shares.items.map((it) => {
                      const tone = shareColor(it);
                      return (
                        <li key={it.name} className="grid gap-2">
                          <div className="flex items-baseline justify-between gap-3">
                            <span
                              className={`flex items-center gap-2.5 text-[15px] text-ink ${it.self ? "font-semibold" : "font-medium"}`}
                            >
                              <i
                                aria-hidden="true"
                                className="size-3 shrink-0 rounded-[4px]"
                                style={{ backgroundColor: tone }}
                              />
                              {it.name}
                            </span>
                            <span className="font-serif text-xl font-semibold leading-none tabular-nums text-ink">
                              {it.value.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-3.5 overflow-hidden rounded-full bg-border">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${(it.value / shareMax) * 100}%`, backgroundColor: tone }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <p className="border-t border-border pt-5 text-sm leading-relaxed text-ink-muted">{shares.note}</p>
                </div>
              </div>
            )}
          </div>

          {/* Below: what each rival does. One equal column per group that has companies (1, 2 or 3). */}
          {visibleGroups.length > 0 && (
            <div className={`${CARD} mt-5 overflow-hidden`}>
              <div className={HEAD}>
                <div className={HEAD_TITLE}>What each rival does</div>
              </div>
              <div className={`grid divide-y divide-border lg:divide-x lg:divide-y-0 ${groupCols}`}>
                {visibleGroups.map(({ g, list }) => (
                  <div key={g.kind} className="p-6 sm:p-7">
                    <div className="flex items-center gap-4">
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-2xl text-primary">
                        <i className={`ti ${g.icon}`} aria-hidden="true" />
                      </span>
                      <div>
                        <div className="text-xl font-semibold leading-tight text-ink">{g.title}</div>
                        <div className="mt-0.5 text-sm text-ink-muted">{g.sub}</div>
                      </div>
                    </div>
                    <ul className="mt-5 grid gap-5">
                      {list.map((c) => (
                        <li key={c.id}>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-lg font-semibold text-ink">{c.name}</span>
                            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium tabular-nums text-ink-muted">
                              {c.ticker}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[15px] leading-snug text-ink">{c.desc}</p>
                          {c.chartNote && <p className={`${NOTE} mt-2.5`}>{c.chartNote}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Part 2: financial comparison as one scoreboard table */}
        {hasCompare && compare.length > 0 && (
          <div className="pt-12">
            <SubHeading title={data.compareTitle} intro={data.compareIntro} />
            <div className={`${CARD} overflow-hidden`}>
              <div className={HEAD}>
                <div className={HEAD_TITLE}>
                  {self.name} against {joinNames(peers.map((p) => p.name))}
                </div>
                <div className="mt-1 text-sm leading-snug">
                  Bars are drawn within each row, so compare across a row, not down a column.
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[860px]">
                  <div
                    className="grid border-b border-border text-sm font-semibold text-ink-muted"
                    style={{ gridTemplateColumns: tableCols }}
                  >
                    <span className="py-4 pl-7">Measure</span>
                    {cols.map((c) => (
                      <span
                        key={c.id}
                        className={`p-4 ${c.id === self.id ? "bg-primary/5 text-primary-ink" : ""}`}
                      >
                        {c.name}
                      </span>
                    ))}
                    <span className="py-4 pl-4 pr-7 text-right">{self.name}’s rank</span>
                  </div>

                  {compare.map(({ m, ordered, rank, vals }) => {
                    const maxAbs = Math.max(...ordered.map((o) => Math.abs(o.v)), 1e-9);
                    return (
                      <div
                        key={m.key}
                        className="grid border-t border-border first:border-t-0"
                        style={{ gridTemplateColumns: tableCols }}
                      >
                        <div className="py-5 pl-7 pr-5">
                          <div className="text-[17px] font-semibold leading-snug text-ink">{m.label}</div>
                          <div className="mt-1 text-[13px] leading-relaxed text-ink-muted">{m.hint}</div>
                        </div>
                        {cols.map((c) => {
                          const isSelf = c.id === self.id;
                          const cellBg = isSelf ? "bg-primary/5" : "";
                          const o = ordered.find((x) => x.c.id === c.id);
                          if (!o) {
                            return (
                              <div key={c.id} className={`flex items-center p-4 ${cellBg}`}>
                                <span className="font-serif text-2xl font-semibold text-ink-muted">—</span>
                              </div>
                            );
                          }
                          // A "bad" value is a loss on a higher-is-better measure, or net debt on the net debt measure.
                          // It gets a red bar and a red number, so a negative value is never drawn like a positive one.
                          const bad = m.better === "higher" ? o.v < 0 : o.v > 0;
                          const w = Math.max(4, (Math.abs(o.v) / maxAbs) * 100);
                          const barColor = bad ? "bg-danger" : isSelf ? "bg-primary" : "bg-chart-compare";
                          const numColor = bad ? "text-danger" : isSelf ? "text-primary-ink" : "text-ink";
                          return (
                            <div key={c.id} className={`flex flex-col justify-center gap-2.5 p-4 ${cellBg}`}>
                              <span className={`font-serif text-2xl font-semibold leading-none tabular-nums ${numColor}`}>
                                {m.fmt(o.v)}
                              </span>
                              <div className="h-2 overflow-hidden rounded-full bg-border">
                                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${w}%` }} />
                              </div>
                              <span className="text-[13px] font-medium tabular-nums text-ink-muted">
                                #{ordered.findIndex((x) => x.c.id === c.id) + 1} of {vals.length}
                              </span>
                            </div>
                          );
                        })}
                        <div className="flex flex-col items-end justify-center py-5 pl-4 pr-7">
                          <span className="font-serif text-[40px] font-semibold leading-none tabular-nums text-primary-ink">
                            #{rank}
                          </span>
                          <span className="mt-1 text-sm text-ink-muted">of {vals.length}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <SectionNote className="mt-6">
              {data.caveat}
            </SectionNote>
          </div>
        )}

        {/* Part 3: growth against profitability (old layout; Growth rank box is now light blue) */}
        {hasScatter && axes && (
          <div className="pt-12">
            <SubHeading title={data.valuationTitle} intro={data.valuationIntro} />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-stretch">
              <div className={`${CARD} flex flex-col p-6 sm:p-7`}>
                <p className="font-serif text-[clamp(26px,3vw,34px)] font-semibold leading-[1.15] tracking-tight text-ink">
                  <span className="text-primary-ink">
                    {self.name}’s operating margin ranks {marginRank} of {marginCount}
                  </span>{" "}
                  while its growth ranks {growthRank}.{" "}
                  {marginRank < growthRank
                    ? "It turns more of each sale into profit than its growth rank would suggest."
                    : "Its growth rank is at least as good as its profit rank."}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-primary-soft p-5">
                    <div className="text-sm text-ink">Growth rank</div>
                    <div className="mt-1 font-serif text-5xl font-semibold leading-none tabular-nums text-ink">
                      {growthRank}
                      <span className="ml-1.5 font-sans text-xl font-medium">of {growthCount}</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-primary p-5 text-white">
                    <div className="text-sm">Margin rank</div>
                    <div className="mt-1 font-serif text-5xl font-semibold leading-none tabular-nums">
                      {marginRank}
                      <span className="ml-1.5 font-sans text-xl font-medium">of {marginCount}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`${CARD} p-4 sm:p-6`}>
                <div className="overflow-x-auto">
                  <Scatter rows={scatterRows} />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                  Axes are zoomed to the area where the {scatterRows.length} companies sit: growth {axes.x.lo}% to{" "}
                  {axes.x.hi}%, margin {axes.y.lo}% to {axes.y.hi}%.
                </p>
              </div>
            </div>

            {/* The "how to read" note now sits under both cards, full width, so the two cards end level. */}
            <SectionNote className="mt-6">
              {data.valuationHowToRead}
            </SectionNote>
          </div>
        )}

        <p className="mt-10 border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">{data.source}</p>
      </div>
    </section>
  );
}