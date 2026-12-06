import { Fragment, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { MockBusinessModel } from "@/lib/mock/business-models";
import { EARNS_FROM } from "@/lib/mock/business-model-tags";
import type { ResolvedCompany } from "@/lib/mock/business-model-details";
import { SECTION_META } from "@/lib/mock/business-model-details/layout";
import type {
  BulletPanel,
  BusinessModelDetail,
  ConversionFunnel,
  CustomerEconomics,
  DetailItem,
  Ecosystem,
  ExtraSection,
  FeeSplit,
  HowItWorksStep,
  MoneyFlow,
  MoneyFlowLinks,
  MoneyBridge,
  MoneyFlowNode,
  MoneySplit,
  MoneySplitCase,
  LayoutEntry,
  PanelStyleKey,
  RateCompare,
  Routes,
  SectionKey,
} from "@/lib/mock/business-model-details/types";

/* Colors/icons for the bullet panels used by model-specific "bullets" sections. */
const PANEL_STYLE: Record<
  PanelStyleKey,
  { icon: string; iconBg: string; iconColor: string; markIcon: string }
> = {
  drivers: { icon: "ti-seeding", iconBg: "#E6F5F1", iconColor: "#0F6E56", markIcon: "ti-check" },
  opportunities: { icon: "ti-chart-line", iconBg: "#EAF2FB", iconColor: "#185FA5", markIcon: "ti-check" },
  compete: { icon: "ti-swords", iconBg: "#F1ECFA", iconColor: "#6941C6", markIcon: "ti-check" },
  challenges: { icon: "ti-mountain", iconBg: "#FAEEDA", iconColor: "#854F0B", markIcon: "ti-minus" },
};

/* Where else a reader can go from a business model page. */
const NEXT_LINKS = [
  { href: "/trending", icon: "ti-building-skyscraper", label: "Explore companies" },
  { href: "/7-powers", icon: "ti-stack-2", label: "Learn the 7 Powers" },
] as const;

export type SectionContext = {
  detail: BusinessModelDetail;
  companies: ResolvedCompany[];
  related: MockBusinessModel[];
};

/* ------------------------------ Small parts ------------------------------ */

function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <>
      <h2 className="bm-h2">{title}</h2>
      {sub && <p className="bm-sub">{sub}</p>}
    </>
  );
}

function MiniCard({
  item,
  variant,
}: {
  item: DetailItem;
  variant?: "wide" | "strong" | "warn";
}) {
  return (
    <div className={`bm-mini${variant ? ` is-${variant}` : ""}`}>
      <div className="bm-mini-icon">
        <i className={`ti ${item.icon}`} aria-hidden="true" />
      </div>
      <div>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </div>
    </div>
  );
}

function PayCard({ item }: { item: DetailItem }) {
  return (
    <div className="bm2-pay-card">
      <div className="bm2-pay-icon">
        <i className={`ti ${item.icon}`} aria-hidden="true" />
      </div>
      <div>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </div>
    </div>
  );
}

function EcosystemDiagram({ data }: { data: Ecosystem }) {
  // data.layers goes bottom -> top; show the top layer first.
  const layers = data.layers
    .map((layer, i) => ({ ...layer, n: i + 1 }))
    .reverse();

  return (
    <div className="bm2-eco">
      <p className="bm2-eco-cap">{data.caption}</p>

      <div className="bm2-eco-top">
        <span className="bm2-eco-top-title">{data.customers.title}</span>
        <span className="bm2-eco-top-text">{data.customers.text}</span>
      </div>
      <div className="bm2-eco-arrow" aria-hidden="true">
        <i className="ti ti-arrow-up" />
      </div>

      <ul className="bm2-eco-layers">
        {layers.map((layer) => (
          <li
            key={layer.title}
            className={`bm2-eco-layer${layer.n <= 2 ? " is-dark" : ""}`}
            style={{ background: `var(--color-chart-${Math.min(layer.n, 6)})` }}
          >
            <span className="bm2-eco-num" aria-hidden="true">{layer.n}</span>
            <span className="bm2-eco-name">{layer.title}</span>
            <span className="bm2-eco-desc">{layer.text}</span>
            <span className="bm2-eco-chips">
              {layer.examples.map((name) => (
                <span key={name} className="bm2-eco-chip">{name}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>

      <p className="bm2-eco-note">{data.note}</p>
    </div>
  );
}

function MoneyFlowNodeBox({ node, dark }: { node: MoneyFlowNode; dark?: boolean }) {
  return (
    <div className={`bm2-mf-node${dark ? " is-dark" : ""}`}>
      <h3>{node.title}</h3>
      <p>{node.text}</p>
    </div>
  );
}

function MoneyFlowLinkBox({ links }: { links: MoneyFlowLinks }) {
  return (
    <div className="bm2-mf-links">
      <div className="bm2-mf-link">
        <i className="ti ti-arrow-right bm2-mf-arrow" aria-hidden="true" />
        <b>{links.out.title}</b>
        <span>{links.out.text}</span>
      </div>
      <div className="bm2-mf-link">
        <i className="ti ti-arrow-left bm2-mf-arrow" aria-hidden="true" />
        <b>{links.back.title}</b>
        <span>{links.back.text}</span>
      </div>
    </div>
  );
}

function MoneyFlowDiagram({ data }: { data: MoneyFlow }) {
  return (
    <div className="bm2-mf">
      <p className="bm2-mf-cap">{data.caption}</p>
      <div className="bm2-mf-row">
        <MoneyFlowNodeBox node={data.nodes[0]} />
        <MoneyFlowLinkBox links={data.left} />
        <MoneyFlowNodeBox node={data.nodes[1]} dark />
        <MoneyFlowLinkBox links={data.right} />
        <MoneyFlowNodeBox node={data.nodes[2]} />
      </div>
      <div className="bm2-mf-result">
        <span className="bm2-mf-value">{data.result.value}</span>
        <div>
          <h3>{data.result.title}</h3>
          <p>{data.result.text}</p>
        </div>
      </div>
      <p className="bm2-mf-note">{data.note}</p>
    </div>
  );
}

/** Round to one decimal so sums of decimal inputs do not show float noise. */
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Everything the card shows is calculated here from the rows, never typed in the data. */
function summarizeSplit(base: number, c: MoneySplitCase) {
  const total = c.rows.reduce((sum, row) => sum + row.value, 0);
  return {
    pct: round1((total / base) * 100),
    result: round1(base - total),
  };
}

function MoneySplitDiagram({ data }: { data: MoneySplit }) {
  const unit = data.unit ?? "$";
  // Bars in every card use one scale, so the two cases can be compared by eye.
  const max = Math.max(...data.cases.flatMap((c) => c.rows.map((r) => r.value)));

  return (
    <div className="bm2-ms">
      <p className="bm2-ms-cap">{data.caption}</p>

      <div className="bm2-ms-grid">
        {data.cases.map((c) => {
          const { pct, result } = summarizeSplit(data.base, c);
          const gain = result >= 0;
          return (
            <section key={c.title} className="bm2-ms-card">
              <div className="bm2-ms-head">
                <h3>{c.title}</h3>
                <div className="bm2-ms-ratio">
                  <span className="bm2-ms-pct">{pct}%</span>
                  <span className="bm2-ms-ratio-label">{data.ratioLabel}</span>
                </div>
              </div>

              {c.rows.map((row, i) => (
                <div key={`${i}-${row.label}`} className="bm2-ms-row">
                  <span className="bm2-ms-name">{row.label}</span>
                  <span className="bm2-ms-track" aria-hidden="true">
                    <span
                      className={`bm2-ms-fill is-${Math.min(i, 4)}`}
                      style={{ width: `${(row.value / max) * 100}%` }}
                    />
                  </span>
                  <span className="bm2-ms-amt">
                    {unit}
                    {row.value}
                  </span>
                </div>
              ))}

              <div className={`bm2-ms-foot ${gain ? "is-gain" : "is-loss"}`}>
                <span>{gain ? data.resultLabels.gain : data.resultLabels.loss}</span>
                <b>
                  {gain ? "+" : "\u2212"}
                  {unit}
                  {Math.abs(result)}
                </b>
              </div>
            </section>
          );
        })}
      </div>

      <div className="bm2-ms-callout">
        <p>{data.callout}</p>
      </div>
      <p className="bm2-ms-note">{data.note}</p>
    </div>
  );
}

/** "+$15" / "\u2212$55" for lines, "$22" / "\u2212$3" for stage totals. */
function bridgeAmount(v: number, unit: string, signed: boolean): string {
  const r = round1(v);
  const sign = r < 0 ? "\u2212" : signed ? "+" : "";
  return `${sign}${unit}${Math.abs(r)}`;
}

function MoneyBridgeDiagram({ data }: { data: MoneyBridge }) {
  const unit = data.unit ?? "$";
  const sum = (lines: readonly { value: number }[]) =>
    lines.reduce((total, line) => total + line.value, 0);

  // Every stage amount is calculated here from the lines, never typed in the data.
  const mid = round1(data.start + sum(data.steps[0]));
  const end = round1(mid + sum(data.steps[1]));
  const totals = [data.start, mid, end];
  const values: Record<string, number> = { start: data.start, mid, end };
  const fill = (text: string) =>
    text.replace(/\{(start|mid|end)\}/g, (_match, key: string) =>
      bridgeAmount(values[key], unit, false),
    );
  const tones = ["plain", "soft", "main"] as const;

  return (
    <div className="bm2-br">
      <p className="bm2-br-cap">{fill(data.caption)}</p>

      <div className="bm2-br-row">
        {data.stages.map((stage, i) => (
          <Fragment key={stage.title}>
            {i > 0 && (
              <div className="bm2-br-mid">
                <ul className="bm2-br-lines">
                  {data.steps[i - 1].map((line, j) => (
                    <li key={`${j}-${line.label}`}>
                      <span>{line.label}</span>
                      <b>{bridgeAmount(line.value, unit, true)}</b>
                    </li>
                  ))}
                </ul>
                <i className="ti ti-arrow-right bm2-br-arrow" aria-hidden="true" />
              </div>
            )}
            <div className={`bm2-br-stage is-${tones[i]}`}>
              <h3>{stage.title}</h3>
              <span className="bm2-br-big">{bridgeAmount(totals[i], unit, false)}</span>
              <p>{stage.sub}</p>
            </div>
          </Fragment>
        ))}
      </div>

      <div className="bm2-br-callout">
        <p>{fill(data.callout)}</p>
      </div>
      <p className="bm2-br-note">{data.note}</p>
    </div>
  );
}

function formatMoney(n: number, unit: string): string {
  return `${unit}${round1(n).toLocaleString("en-US", { maximumFractionDigits: 1 })}`;
}

/** Rates such as 0.25% need two decimals, so they are not rounded like amounts. */
function formatPct(n: number): string {
  return `${Math.round(n * 100) / 100}%`;
}

function CustomerEconomicsDiagram({ data }: { data: CustomerEconomics }) {
  const unit = data.unit ?? "$";
  const months = data.months ?? 24;
  const cac = data.acquisitionCost;

  // Every result is calculated here from the five inputs, never typed in the data.
  const gp = (data.monthlyPrice * data.grossMarginPct) / 100;
  const lifetime = 100 / data.monthlyChurnPct;
  const payback = cac / gp;
  const ltv = gp * lifetime;
  const ratio = ltv / cac;

  const cumAt = (m: number) => gp * Math.min(m, lifetime);
  const maxV = Math.max(cac, cumAt(months)) * 1.25; // headroom for the labels
  const paybackMonth = Math.max(1, Math.ceil(payback - 1e-9));
  const leaveMonth = Math.min(months, Math.max(1, Math.round(lifetime)));
  // Only mark what really happens inside the chart.
  const showPayback = paybackMonth <= months && paybackMonth <= lifetime;
  const showLeave = lifetime <= months;

  const monthList = Array.from({ length: months }, (_, i) => i + 1);
  const marks = [
    ...(showPayback
      ? [{ key: "payback", month: paybackMonth, text: `Payback: month ${paybackMonth}` }]
      : []),
    ...(showLeave
      ? [{ key: "leave", month: leaveMonth, text: `Customer leaves: month ${leaveMonth}` }]
      : []),
  ];

  const paybackText = `${round1(payback)} ${round1(payback) === 1 ? "month" : "months"}`;
  const lifeText = `${round1(lifetime)} ${round1(lifetime) === 1 ? "month" : "months"}`;

  return (
    <div className="bm2-ce">
      <p className="bm2-ce-cap">{data.caption}</p>

      <div className="bm2-ce-card">
        <div className="bm2-ce-plot">
          <div className="bm2-ce-bars">
            <span className="bm2-ce-cac" style={{ bottom: `${(cac / maxV) * 100}%` }} />
            <span
              className="bm2-ce-cac-label"
              style={{ bottom: `calc(${(cac / maxV) * 100}% + 6px)` }}
            >
              {data.acquisitionLabel ?? "Cost to win the customer (CAC)"}: {formatMoney(cac, unit)}
            </span>
            {monthList.map((m) => {
              const cum = cumAt(m);
              const state =
                m > lifetime ? "is-gone" : cum < cac - 1e-9 ? "is-early" : "is-paid";
              return (
                <div key={m} className="bm2-ce-col">
                  <span
                    className={`bm2-ce-bar ${state}`}
                    style={{ height: `${(cum / maxV) * 100}%` }}
                  />
                </div>
              );
            })}
          </div>

          {marks.map((mark) => (
            <span
              key={mark.key}
              className="bm2-ce-pill"
              style={
                {
                  left: `${((mark.month - 0.5) / months) * 100}%`,
                  bottom: `calc(var(--ce-h) * ${cumAt(mark.month) / maxV} + 18px)`,
                } as CSSProperties
              }
            >
              {mark.text}
            </span>
          ))}
        </div>

        <div className="bm2-ce-axis" aria-hidden="true">
          {monthList.map((m) => (
            <span
              key={m}
              className={`bm2-ce-m${m === 1 || m % 6 === 0 ? " is-tick" : ""}`}
            >
              {m}
            </span>
          ))}
        </div>
        <p className="bm2-ce-axis-note">
          Months since the customer joined. Bars show gross profit earned so far.
        </p>

        {marks.length > 0 && (
          <ul className="bm2-ce-marks">
            {marks.map((mark) => (
              <li key={mark.key}>{mark.text}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="bm2-ce-result">
        <div className="bm2-ce-stat">
          <span className="bm2-ce-big">{paybackText}</span>
          <b>payback</b>
          <p>CAC ÷ gross profit per month</p>
        </div>
        <div className="bm2-ce-stat">
          <span className="bm2-ce-big">{formatMoney(ltv, unit)}</span>
          <b>customer lifetime value (LTV)</b>
          <p>
            {formatMoney(gp, unit)} a month for {lifeText}
          </p>
        </div>
        <div className="bm2-ce-stat">
          <span className="bm2-ce-big">{ratio.toFixed(1)}×</span>
          <b>LTV ÷ CAC</b>
          <p>
            {formatMoney(ltv, unit)} earned for every {formatMoney(cac, unit)} spent
          </p>
        </div>
      </div>

      <p className="bm2-ce-note">{data.note}</p>
    </div>
  );
}

/** How It Works with variant "options": parallel business models, no numbers, no line. */
function HowOptions({ chain }: { chain: readonly HowItWorksStep[] }) {
  return (
    <ul className="bm2-ho-list">
      {chain.map((step) => (
        <li key={step.title} className="bm2-ho-row">
          <span className="bm2-ho-tag">{step.tag}</span>
          <div className="bm2-ho-body">
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function RoutesDiagram({ data }: { data: Routes }) {
  return (
    <div className="bm2-rt">
      <p className="bm2-rt-cap">{data.caption}</p>

      {data.lanes.map((lane) => {
        // More than 4 boxes do not fit on one line, so the lane wraps into two rows.
        const perRow =
          lane.stops.length > 4 ? Math.ceil(lane.stops.length / 2) : lane.stops.length;
        const rows = [lane.stops.slice(0, perRow), lane.stops.slice(perRow)].filter(
          (row) => row.length > 0,
        );

        return (
          <section key={lane.title} className="bm2-rt-lane">
            <h3 className="bm2-rt-lane-title">{lane.title}</h3>
            {rows.map((row, r) => (
              <Fragment key={r}>
                {r > 0 && (
                  <i className="ti ti-arrow-down bm2-rt-down" aria-hidden="true" />
                )}
                <div className="bm2-rt-row">
                  {row.map((stop, i) => (
                    <Fragment key={`${i}-${stop.title}`}>
                      {i > 0 && (
                        <i className="ti ti-arrow-right bm2-rt-arrow" aria-hidden="true" />
                      )}
                      <div
                        className={`bm2-rt-stop is-${stop.tone}${stop.wide ? " is-wide" : ""}`}
                      >
                        <h4>{stop.title}</h4>
                        <p>{stop.text}</p>
                      </div>
                    </Fragment>
                  ))}
                </div>
              </Fragment>
            ))}
          </section>
        );
      })}

      <div className="bm2-rt-callout">
        <p>{data.callout}</p>
      </div>
      <p className="bm2-rt-note">{data.note}</p>
    </div>
  );
}

function FeeSplitDiagram({ data }: { data: FeeSplit }) {
  const unit = data.unit ?? "$";
  const fees = round1(data.parties.reduce((sum, party) => sum + party.value, 0));
  const kept = round1(data.base - fees);
  const feePct = round1((fees / data.base) * 100);
  const max = Math.max(...data.parties.map((party) => party.value));

  // Every amount and percentage is calculated here, never typed in the data.
  const tokens: Record<string, string> = {
    base: formatMoney(data.base, unit),
    kept: formatMoney(kept, unit),
    fees: formatMoney(fees, unit),
    feePct: `${feePct}%`,
  };
  const fill = (text: string) =>
    text.replace(/\{(base|kept|fees|feePct)\}/g, (_match, key: string) => tokens[key]);

  return (
    <div className="bm2-fs">
      <p className="bm2-fs-cap">{fill(data.caption)}</p>

      <div className="bm2-fs-top">
        <div className="bm2-fs-box">
          <span className="bm2-fs-big">{tokens.base}</span>
          <span className="bm2-fs-lab">
            <span>{data.volume.label}</span>
            <span>{data.volume.sub}</span>
          </span>
        </div>
        <i className="ti ti-arrow-right bm2-fs-arrow" aria-hidden="true" />
        <div className="bm2-fs-box is-kept">
          <span className="bm2-fs-big">{tokens.kept}</span>
          <span className="bm2-fs-lab">
            <span>{data.kept}</span>
          </span>
        </div>
      </div>

      <div className="bm2-fs-grid">
        {data.parties.map((party, i) => {
          const tone = Math.min(i, 2);
          return (
            <section key={`${i}-${party.label}`} className="bm2-fs-card">
              <h3 className={`bm2-fs-head is-${tone}`}>{party.label}</h3>
              <div className="bm2-fs-body">
                <span className="bm2-fs-amt">{formatMoney(party.value, unit)}</span>
                <p className="bm2-fs-sub">{fill(data.partyNote)}</p>
                <span className="bm2-fs-track" aria-hidden="true">
                  <span
                    className={`bm2-fs-fill is-${tone}`}
                    style={{ width: `${(party.value / max) * 100}%` }}
                  />
                </span>
                <p className="bm2-fs-pcts">
                  <span>
                    <b>{round1((party.value / data.base) * 100)}%</b> of the payment
                  </span>
                  <span>
                    <b>{Math.round((party.value / fees) * 100)}%</b> of the fees
                  </span>
                </p>
              </div>
            </section>
          );
        })}
      </div>

      <div className="bm2-fs-summary">
        <span className="bm2-fs-sum-big">{tokens.fees}</span>
        <div>
          <h3>{fill(data.summary.title)}</h3>
          <p>{fill(data.summary.text)}</p>
        </div>
      </div>
      <p className="bm2-fs-note">{data.note}</p>
    </div>
  );
}

function RateCompareDiagram({ data }: { data: RateCompare }) {
  const unit = data.unit ?? "$";

  // Every revenue, bar length and the ratio are calculated here, never typed in the data.
  const revenues = data.cases.map((c) => (data.base * c.ratePct) / 100);
  const maxRevenue = Math.max(...revenues);
  const minRevenue = Math.min(...revenues);
  const ratio = minRevenue > 0 ? maxRevenue / minRevenue : 1;
  const rates = data.cases.map((c) => c.ratePct);

  const tokens: Record<string, string> = {
    base: formatMoney(data.base, unit),
    ratio: `${round1(ratio)}×`,
    high: formatPct(Math.max(...rates)),
    low: formatPct(Math.min(...rates)),
  };
  const fill = (text: string) =>
    text.replace(/\{(base|ratio|high|low)\}/g, (_match, key: string) => tokens[key]);

  return (
    <div className="bm2-rc">
      <p className="bm2-rc-cap">{data.caption}</p>

      <div className="bm2-rc-grid">
        {data.cases.map((c, i) => {
          const tone = Math.min(i, 2);
          return (
            <section key={`${i}-${c.title}`} className="bm2-rc-card">
              <h3 className={`bm2-rc-head is-${tone}`}>{c.title}</h3>
              <div className="bm2-rc-body">
                <p className="bm2-rc-line">
                  <span>{data.baseLabel}</span>
                  <b>{formatMoney(data.base, unit)}</b>
                </p>
                <p className="bm2-rc-line">
                  <span>{data.rateLabel}</span>
                  <b>{formatPct(c.ratePct)}</b>
                </p>
                <div className="bm2-rc-rule" aria-hidden="true" />
                <span className="bm2-rc-lab">{data.resultLabel}</span>
                <span className="bm2-rc-amt">{formatMoney(revenues[i], unit)}</span>
                <span className="bm2-rc-track" aria-hidden="true">
                  <span
                    className={`bm2-rc-fill is-${tone}`}
                    style={{ width: `${(revenues[i] / maxRevenue) * 100}%` }}
                  />
                </span>
              </div>
            </section>
          );
        })}
      </div>

      <div className="bm2-rc-summary">
        <span className="bm2-rc-sum-big">{tokens.ratio}</span>
        <div>
          <h3>{fill(data.summary.title)}</h3>
          <p>{fill(data.summary.text)}</p>
        </div>
      </div>
      <p className="bm2-rc-note">{data.note}</p>
    </div>
  );
}

function FunnelBox({
  big,
  label,
  tone,
}: {
  big: string;
  label: string;
  tone: "plain" | "soft" | "main";
}) {
  return (
    <div className={`bm2-cf-box is-${tone}`}>
      <span className="bm2-cf-big">{big}</span>
      <span className="bm2-cf-lab">{label}</span>
    </div>
  );
}

function FunnelLinkBox({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="bm2-cf-link">
      <b>{title}</b>
      <span>{sub}</span>
      <i className="ti ti-arrow-right bm2-cf-arrow" aria-hidden="true" />
    </div>
  );
}

function ConversionFunnelDiagram({ data }: { data: ConversionFunnel }) {
  const unit = data.unit ?? "$";
  const [s1, s2] = data.steps;

  // Every count, amount and the return is calculated here, never typed in the data.
  const first = (data.start.value * s1.ratePct) / 100;
  const second = (first * s2.ratePct) / 100;
  const spend = first * data.cost.perFirst;
  const revenue = second * data.value.perResult;
  const ret = spend > 0 ? revenue / spend : 0;
  const costOfOne = second > 0 ? spend / second : 0;

  const count = (n: number) =>
    round1(n).toLocaleString("en-US", { maximumFractionDigits: 1 });
  // Prices such as a $0.35 cost per click need two decimals.
  const money = (n: number) =>
    `${n < 0 ? "\u2212" : ""}${unit}${(Math.round(Math.abs(n) * 100) / 100).toLocaleString(
      "en-US",
      { maximumFractionDigits: 2 },
    )}`;

  const tokens: Record<string, string> = {
    cpa: money(costOfOne),
    value: money(data.value.perResult),
    roas: `${round1(ret)}\u00d7`,
    gap: money(revenue - spend),
    spend: money(spend),
    revenue: money(revenue),
  };
  const fill = (text: string) =>
    text.replace(/\{(cpa|value|roas|gap|spend|revenue)\}/g, (_match, key: string) => tokens[key]);

  return (
    <div className="bm2-cf">
      <p className="bm2-cf-cap">{data.caption}</p>

      <section className="bm2-cf-lane">
        <h3 className="bm2-cf-lane-title">{data.lanes.people}</h3>
        <div className="bm2-cf-row">
          <FunnelBox big={count(data.start.value)} label={data.start.label} tone="plain" />
          <FunnelLinkBox title={`${formatPct(s1.ratePct)} ${s1.rateLabel}`} sub={s1.rateSub} />
          <FunnelBox big={count(first)} label={s1.label} tone="soft" />
          <FunnelLinkBox title={`${formatPct(s2.ratePct)} ${s2.rateLabel}`} sub={s2.rateSub} />
          <FunnelBox big={count(second)} label={s2.label} tone="soft" />
        </div>
      </section>

      <section className="bm2-cf-lane">
        <h3 className="bm2-cf-lane-title">{data.lanes.money}</h3>
        <div className="bm2-cf-row">
          <FunnelBox big={money(spend)} label={data.cost.label} tone="plain" />
          <FunnelLinkBox
            title={`${money(data.cost.perFirst)} ${data.cost.rateLabel}`}
            sub={data.cost.rateSub}
          />
          <FunnelBox big={money(revenue)} label={data.value.label} tone="soft" />
          <FunnelLinkBox title={data.result.linkTitle} sub={data.result.linkSub} />
          <FunnelBox big={tokens.roas} label={data.result.label} tone="main" />
        </div>
      </section>

      <div className="bm2-cf-callout">
        <p>{fill(data.callout)}</p>
      </div>
      <p className="bm2-cf-note">{data.note}</p>
    </div>
  );
}

function CheckGrid({
  title,
  sub,
  items,
  tone,
  markIcon,
}: {
  title: string;
  sub: string;
  items: readonly DetailItem[];
  tone: "strength" | "risk";
  markIcon: string;
}) {
  return (
    <>
      <h2 className="bm2-pay-title">{title}</h2>
      <p className="bm2-pay-sub">{sub}</p>
      <div className={`bm2-chk-card is-${tone}`}>
        <div className="bm2-chk-grid">
          {items.map((item) => (
            <div key={item.title} className="bm2-chk-cell">
              <span className="bm2-chk-mark">
                <i className={`ti ${markIcon}`} aria-hidden="true" />
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/** "Label: text" -> bold label + text. Text without that shape is shown as is. */
function BulletText({ text }: { text: string }) {
  const m = /^([^:]{3,45}):\s+([\s\S]*)$/.exec(text);
  if (!m) return <span>{text}</span>;
  return (
    <span>
      <b>{m[1]}.</b> {m[2]}
    </span>
  );
}

function BulletBoard({
  left,
  right,
  rightTone = "default",
  callout,
}: {
  left: BulletPanel;
  right: BulletPanel;
  rightTone?: "default" | "risk";
  callout?: string;
}) {
  // Both cards stretch to the same height; the last row of the shorter one grows.
  const cards = [
    { panel: left, tone: "default", mark: "ti-check" },
    {
      panel: right,
      tone: rightTone,
      mark: rightTone === "risk" ? "ti-minus" : "ti-check",
    },
  ] as const;

  return (
    <>
      <div className="bm2-gc-grid">
        {cards.map(({ panel, tone, mark }) => (
          <section key={panel.title} className={`bm2-gc-card is-${tone}`}>
            <h2 className="bm2-gc-head">{panel.title}</h2>
            {panel.items.map((item, i) => (
              <div key={`${i}-${item}`} className="bm2-gc-row">
                <span className="bm2-gc-mark" aria-hidden="true">
                  <i className={`ti ${mark}`} />
                </span>
                <BulletText text={item} />
              </div>
            ))}
          </section>
        ))}
      </div>
      {callout && (
        <div className="bm2-gc-callout">
          <p>{callout}</p>
        </div>
      )}
    </>
  );
}

const METRIC_LABELS =
  /(What it measures:|What they measure:|Why it matters:|Why they matter:|Limitation:)/;

/** Metric text written as "What it measures: ... Why it matters: ... Limitation: ..."
 *  is shown as three short lines. Any other text is shown as one paragraph. */
function MetricText({ text }: { text: string }) {
  const parts = text.split(METRIC_LABELS).map((p) => p.trim());
  const body = parts.slice(1);
  const ok =
    parts[0] === "" &&
    body.length === 6 &&
    body.every((v, i) => (i % 2 === 0 ? METRIC_LABELS.test(v) : v !== ""));
  if (!ok) return <p>{text}</p>;

  return (
    <div className="bm2-me-text">
      {[0, 2, 4].map((i) => (
        <p key={body[i]}>
          <b>{body[i]}</b> {body[i + 1]}
        </p>
      ))}
    </div>
  );
}

function Panel({
  styleKey,
  title,
  items,
}: {
  styleKey: PanelStyleKey;
  title: string;
  items: readonly string[];
}) {
  const { icon, iconBg, iconColor, markIcon } = PANEL_STYLE[styleKey];
  return (
    <div className="bm-panel">
      <div className="bm-panel-head">
        <div className="bm-mini-icon" style={{ background: iconBg, color: iconColor }}>
          <i className={`ti ${icon}`} aria-hidden="true" />
        </div>
        <h2>{title}</h2>
      </div>

      {items.map((item, i) => (
        <div key={`${i}-${item}`} className="bm-li">
          <span className="bm-li-mark" style={{ background: iconBg, color: iconColor }}>
            <i className={`ti ${markIcon}`} aria-hidden="true" />
          </span>
          {item}
        </div>
      ))}
    </div>
  );
}

function Section({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`bm-section${className ? ` ${className}` : ""}`}>
      {children}
    </section>
  );
}

/* --------------------------- Built-in sections --------------------------- */

const BUILT_IN: Record<SectionKey, (ctx: SectionContext) => ReactNode> = {
  characteristics: ({ detail }) => (
    <section
      id={SECTION_META.characteristics.id}
      className="bm2-char"
      aria-labelledby="bm-characteristics-title"
    >
      <h2 id="bm-characteristics-title" className="bm2-char-head">
        Business Characteristics
      </h2>
      <div className="bm2-char-body">
        <ul className="bm2-char-list">
          {detail.characteristics.tags.map((label) => (
            <li key={label} className="bm2-char-tag">
              {label}
            </li>
          ))}
        </ul>
        <p className="bm2-char-note">{detail.characteristics.note}</p>
      </div>
    </section>
  ),

  whatIsIt: ({ detail }) => (
    <Section id={SECTION_META.whatIsIt.id}>
      <h2 className="bm2-wi-title">What Is It?</h2>
      <p className="bm2-wi-sub">{detail.whatIsIt.sub}</p>
      <div className="bm2-wi-card">
        {detail.whatIsIt.paragraphs.map((p, i) => (
          <div key={i} className="bm2-wi-row">
            <span className="bm2-wi-num" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <p>{p}</p>
          </div>
        ))}
      </div>
      {detail.ecosystem && <EcosystemDiagram data={detail.ecosystem} />}
      {detail.routes?.placement === "whatIsIt" && <RoutesDiagram data={detail.routes} />}
    </Section>
  ),

  flow: ({ detail }) => (
    <Section id={SECTION_META.flow.id}>
      <h2 className="bm2-pay-title">Business Model in One Minute</h2>
      <p className="bm2-pay-sub">{detail.flow.sub}</p>
      <div className="bm2-flow-card">
        <div className="bm2-flow">
          {detail.flow.steps.map((step, index) => {
            const isLast = index === detail.flow.steps.length - 1;
            return (
              <div key={step.title} className={`bm2-step${isLast ? " is-last" : ""}`}>
                <div className="bm2-rail">
                  <div className="bm2-rail-dot">
                    <i className={`ti ${step.icon}`} aria-hidden="true" />
                  </div>
                  {!isLast && (
                    <>
                      <div className="bm2-rail-line" />
                      <i className="ti ti-chevron-down bm2-rail-arrow" aria-hidden="true" />
                    </>
                  )}
                </div>
                <div className="bm2-step-body">
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                  <div className="bm2-chips">
                    {step.examples.map((example) => (
                      <span key={example} className="bm2-chip">
                        {example}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  ),

  howItWorks: ({ detail }) => {
    const chain = detail.howItWorks.chain;
    const isOptions = detail.howItWorks.variant === "options";
    return (
      <Section id={SECTION_META.howItWorks.id}>
        <h2 className="bm2-hw-title">How It Works</h2>
        <p className="bm2-hw-sub">{detail.howItWorks.sub}</p>
        {detail.routes?.placement === "howItWorks" && <RoutesDiagram data={detail.routes} />}

        <div className="bm2-hw-card">
          <div className="bm2-hw-intro">
            <h3>{isOptions ? "Where to start" : "The example"}</h3>
            <p>{detail.howItWorks.intro}</p>
          </div>

          {isOptions ? (
            <HowOptions chain={chain} />
          ) : (
            <ol className="bm2-hw-steps">
              {chain.map((step, index) => {
                const isLast = index === chain.length - 1;
                return (
                  <li
                    key={step.title}
                    className={`bm2-hw-step${isLast ? " is-last" : ""}`}
                  >
                    <div className="bm2-hw-rail">
                      <span className="bm2-hw-num">{index + 1}</span>
                      {!isLast && <span className="bm2-hw-line" aria-hidden="true" />}
                    </div>
                    <div className="bm2-hw-body">
                      <h3>{step.title}</h3>
                      <p>{step.text}</p>
                    </div>
                    <span className="bm2-hw-tag">{step.tag}</span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="bm2-hw-takeaway">
            <h3>Key takeaway</h3>
            <p>{detail.howItWorks.outro}</p>
          </div>
        </div>
      </Section>
    );
  },

  whoPays: ({ detail }) => (
    <Section id={SECTION_META.whoPays.id} className="bm-who-pays">
      <h2 className="bm2-pay-title">Who Pays?</h2>
      <p className="bm2-pay-sub">{detail.whoPays.sub}</p>
      <div className="bm2-pay-grid">
        {detail.whoPays.items.map((item) => (
          <PayCard key={item.title} item={item} />
        ))}
      </div>
    </Section>
  ),

  makeMoney: ({ detail }) => (
    <Section id={SECTION_META.makeMoney.id}>
      <h2 className="bm2-pay-title">How They Make Money</h2>
      <p className="bm2-pay-sub">{detail.makeMoney.sub}</p>
      {detail.moneyFlow && <MoneyFlowDiagram data={detail.moneyFlow} />}
      {detail.feeSplit && <FeeSplitDiagram data={detail.feeSplit} />}
      {detail.rateCompare && <RateCompareDiagram data={detail.rateCompare} />}
      <div className="bm2-pay-grid">
        {detail.makeMoney.items.map((item) => (
          <PayCard key={item.title} item={item} />
        ))}
      </div>
    </Section>
  ),

  moneyGoes: ({ detail }) => (
    <Section id={SECTION_META.moneyGoes.id}>
      <h2 className="bm2-pay-title">Where the Money Goes</h2>
      <p className="bm2-pay-sub">{detail.moneyGoes.sub}</p>
      {detail.moneySplit && <MoneySplitDiagram data={detail.moneySplit} />}
      {detail.moneyBridge && <MoneyBridgeDiagram data={detail.moneyBridge} />}
      <div className="bm2-mg-card">
        {detail.moneyGoes.items.map((item) => (
          <div key={item.title} className="bm2-mg-row">
            <div className="bm2-pay-icon">
              <i className={`ti ${item.icon}`} aria-hidden="true" />
            </div>
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  ),

  growth: ({ detail }) => (
    <Section id={SECTION_META.growth.id}>
      <BulletBoard
        left={detail.growth.drivers}
        right={detail.growth.opportunities}
        callout={detail.growth.callout}
      />
    </Section>
  ),

  strength: ({ detail }) => (
    <Section id={SECTION_META.strength.id}>
      <CheckGrid
        title={detail.strength.title}
        sub={detail.strength.sub}
        items={detail.strength.items}
        tone="strength"
        markIcon="ti-check"
      />
    </Section>
  ),

  competition: ({ detail }) => (
    <Section id={SECTION_META.competition.id}>
      <BulletBoard
        left={detail.competition.compete}
        right={detail.competition.challenges}
        rightTone="risk"
      />
    </Section>
  ),

  risks: ({ detail }) => (
    <Section id={SECTION_META.risks.id}>
      <CheckGrid
        title="What Could Go Wrong?"
        sub={detail.risks.sub}
        items={detail.risks.items}
        tone="risk"
        markIcon="ti-alert-triangle"
      />
    </Section>
  ),

  metrics: ({ detail }) => (
    <Section id={SECTION_META.metrics.id}>
      <h2 className="bm2-pay-title">What to Look At</h2>
      <p className="bm2-pay-sub">{detail.metrics.sub}</p>
      {detail.customerEconomics && <CustomerEconomicsDiagram data={detail.customerEconomics} />}
      {detail.conversionFunnel && <ConversionFunnelDiagram data={detail.conversionFunnel} />}
      <div className="bm2-me-card">
        {detail.metrics.items.map((metric) => (
          <div key={metric.label} className="bm2-me-row">
            <div className="bm2-pay-icon">
              <i className={`ti ${metric.icon}`} aria-hidden="true" />
            </div>
            <div className="bm2-me-name">
              <h3>{metric.label}</h3>
              {metric.fullName && <span>{metric.fullName}</span>}
            </div>
            <MetricText text={metric.text} />
          </div>
        ))}
      </div>
      <div className="bm2-me-callout">
        <p>{detail.metrics.callout}</p>
      </div>
    </Section>
  ),

  companies: ({ detail, companies }) => (
    <Section id={SECTION_META.companies.id}>
      <h2 className="bm2-pay-title">Companies Using This Model</h2>
      <p className="bm2-pay-sub">{detail.companies.sub}</p>
      {companies.length > 0 ? (
        <div className="bm2-co-grid">
          {companies.map(({ slug, role, identity }) => (
            <Link key={slug} href={`/company/${slug}`} className="bm2-co-card">
              <div className="bm2-co-head">
                <div className="bm2-co-logo">
                  <Image
                    src={identity.logo}
                    alt={identity.name}
                    width={26}
                    height={26}
                    style={{ width: 26, height: 26, objectFit: "contain" }}
                  />
                </div>
                <h3>{identity.name}</h3>
                <span className="bm2-co-pill">{identity.ticker}</span>
              </div>
              <p className="bm2-co-role">{role}</p>
              <span className="bm2-co-go">
                View company
                <i className="ti ti-arrow-right" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="bm-empty">
          Company examples for this business model are not available yet.
        </div>
      )}
    </Section>
  ),

  related: ({ detail, related }) =>
    related.length > 0 ? (
      <Section id={SECTION_META.related.id}>
        <h2 className="bm2-pay-title">Related Business Models</h2>
        <p className="bm2-pay-sub">{detail.related.sub}</p>

        <div className="bm2-rel-grid">
          {related.map((item) => {
            const tags = EARNS_FROM[item.slug] ?? [];
            return (
              <Link
                key={item.slug}
                href={`/business-models/${item.slug}`}
                className="bm2-rel-card"
              >
                <div className="bm2-rel-head">
                  <div className="bm2-rel-icon">
                    <i className={`ti ${item.icon}`} aria-hidden="true" />
                  </div>
                  <h3>{item.name}</h3>
                </div>
                <div className="bm2-rel-body">
                  <p className="bm2-rel-desc">{item.description}</p>
                  {tags.length > 0 && (
                    <div className="bm2-rel-earn">
                      <span>Earns from</span>
                      <div className="bm2-rel-chips">
                        {tags.map((tag) => (
                          <span key={tag} className="bm2-rel-chip">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <span className="bm2-rel-go">
                    View {item.name}
                    <i className="ti ti-arrow-right" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="bm2-rel-next">
          <div className="bm2-rel-next-links">
            {NEXT_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="bm2-rel-ghost">
                <i className={`ti ${link.icon}`} aria-hidden="true" />
                {link.label}
              </Link>
            ))}
          </div>
          <Link href="/business-models" className="bm2-rel-primary">
            See all business models
            <i className="ti ti-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      </Section>
    ) : null,
};

/* ----------------------- Model-specific sections ----------------------- */

function renderExtra(extra: ExtraSection): ReactNode {
  if (extra.kind === "cards") {
    return (
      <Section id={extra.id}>
        <SectionHeader title={extra.title} sub={extra.sub} />
        <div className={extra.variant === "wide" ? "bm-grid-2" : "bm-grid-4"}>
          {extra.items.map((item) => (
            <MiniCard key={item.title} item={item} variant={extra.variant} />
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section id={extra.id}>
      <div className="bm-split">
        <Panel styleKey={extra.left.style} title={extra.left.title} items={extra.left.items} />
        {extra.right && (
          <Panel styleKey={extra.right.style} title={extra.right.title} items={extra.right.items} />
        )}
      </div>
      {extra.callout && (
        <div className="bm-callout">
          <p>{extra.callout}</p>
        </div>
      )}
    </Section>
  );
}

/* ------------------------------ Entry point ------------------------------ */

export function renderSection(entry: LayoutEntry, ctx: SectionContext): ReactNode {
  const key = typeof entry === "string" ? entry : entry.id;
  return (
    <Fragment key={key}>
      {typeof entry === "string" ? BUILT_IN[entry](ctx) : renderExtra(entry)}
    </Fragment>
  );
}