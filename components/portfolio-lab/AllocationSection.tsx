"use client";

import {
  concentrationLevel,
  healthCheck,
  type ConcentrationLevel,
} from "@/lib/portfolio-lab/healthCheck";
import { formatPercent } from "@/lib/portfolio-lab/currency";
import type { RiskAnalysis } from "@/lib/portfolio-lab/risk";
import type {
  ChartSegment,
  CurrencyCode,
  Observation,
  PortfolioSummary,
} from "@/lib/portfolio-lab/types";
import DonutChart from "./DonutChart";
import HoldingsTable from "./HoldingsTable";
import RiskSection from "./RiskSection";
import Term from "./Term";

type AllocationSectionProps = {
  summary: PortfolioSummary;
  analysis: RiskAnalysis;
  segments: ChartSegment[];
  notes: Observation[];
  currency: CurrencyCode;
  onEdit: (id: string) => void;
  onRemove: (id: string, name: string) => void;
  onLoadSample: () => void;
};

const STRIP_ICON: Record<ConcentrationLevel, string> = {
  none: "ti-info-circle",
  green: "ti-circle-check",
  yellow: "ti-alert-circle",
  red: "ti-alert-triangle",
};

const SCALE: { level: ConcentrationLevel; label: string }[] = [
  { level: "green", label: "Spread out" },
  { level: "yellow", label: "Somewhat" },
  { level: "red", label: "Concentrated" },
];

export default function AllocationSection({
  summary,
  analysis,
  segments,
  notes,
  currency,
  onEdit,
  onRemove,
  onLoadSample,
}: AllocationSectionProps) {
  const top = analysis.topHolding;
  const count = analysis.holdings.length;
  const concentration = concentrationLevel(analysis);
  const points = healthCheck(analysis);

  return (
    <section
      id="portfolio-overview"
      className="pl-section pl-as"
      aria-labelledby="pl-allocation-title"
    >
      <h2 id="pl-allocation-title" className="pl-as-title">
        Your allocation at a glance
      </h2>
      <p className="pl-as-lead">
        Everything here comes from the holdings in the Build tab, and updates
        when you change them.
      </p>

      {!top ? (
        <div className="pl-ov2">
          <div className="pl-ov2-panel pl-ov2-empty">
            <i className="ti ti-chart-donut-3" aria-hidden="true" />
            <p className="pl-ov2-empty-title">Nothing to show yet</p>
            <p className="pl-ov2-empty-text">
              Add holdings in the Build tab, or load the sample portfolio to see
              how this page works.
            </p>
            <div className="pl-as-empty-actions">
              <a href="#tab-build" className="pl-ov2-btn pl-ov2-btn-primary">
                Go to the Build tab
              </a>
              <button type="button" className="pl-ov2-btn" onClick={onLoadSample}>
                Load the sample portfolio
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="pl-as-grid">
            <div className="pl-as-chart">
              <DonutChart
                segments={segments}
                status={summary.status}
                totalPercent={summary.totalPercent}
              />
            </div>

            <div className="pl-as-side">
              {/* Four key numbers */}
              <div className="pl-as-stats">
                <div className="pl-ov2-card">
                  <p className="pl-ov2-card-label">Largest holding</p>
                  <div className="pl-ov2-card-body">
                    <p className="pl-ov2-card-value">{formatPercent(top.percent)}</p>
                    <p className="pl-ov2-card-note">{top.name}</p>
                  </div>
                </div>

                <div className="pl-ov2-card">
                  <p className="pl-ov2-card-label">Three largest</p>
                  <div className="pl-ov2-card-body">
                    <p className="pl-ov2-card-value">
                      {formatPercent(analysis.topThreePercent)}
                    </p>
                    <p className="pl-ov2-card-note">
                      {count < 3 ? `All ${count} with an allocation` : "Combined"}
                    </p>
                  </div>
                </div>

                <div className="pl-ov2-card">
                  <p className="pl-ov2-card-label">
                    <Term id="effective">Effective holdings</Term>
                  </p>
                  <div className="pl-ov2-card-body">
                    <p className="pl-ov2-card-value">
                      {analysis.effectiveHoldings === null
                        ? "—"
                        : (Math.round(analysis.effectiveHoldings * 10) / 10).toFixed(1)}
                    </p>
                    <p className="pl-ov2-card-note">
                      of {count} {count === 1 ? "holding" : "holdings"}
                    </p>
                  </div>
                </div>

                <div className="pl-ov2-card">
                  <p className="pl-ov2-card-label">Asset categories</p>
                  <div className="pl-ov2-card-body">
                    <p className="pl-ov2-card-value">{analysis.categories.length}</p>
                    <p className="pl-ov2-card-note">With an allocation above 0%</p>
                  </div>
                </div>
              </div>

              {/* Concentration strip */}
              <div
                className={`pl-as-strip is-${concentration.level}`}
                role="status"
                aria-live="polite"
              >
                <i className={`ti ${STRIP_ICON[concentration.level]}`} aria-hidden="true" />
                <div>
                  <p className="pl-as-strip-label">{concentration.label}</p>
                  <p className="pl-as-strip-text">{concentration.text}</p>

                  <ul className="pl-as-scale" aria-hidden="true">
                    {SCALE.map((step) => (
                      <li
                        key={step.level}
                        className={`is-${step.level}${step.level === concentration.level ? " is-active" : ""}`}
                      >
                        {step.label}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Health check */}
          {points.length > 0 && (
            <div className="pl-as-check">
              <h3 className="pl-as-h3">Quick health check</h3>

              <ul className="pl-as-points">
                {points.map((point) => (
                  <li key={point.title} className={`is-${point.kind}`}>
                    <i
                      className={`ti ${point.kind === "strength" ? "ti-circle-check" : "ti-eye"}`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="pl-as-point-tag">
                        {point.kind === "strength" ? "Strength" : "Worth watching"}
                      </p>
                      <p className="pl-as-point-title">{point.title}</p>
                      <p className="pl-as-point-text">{point.text}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <p className="pl-as-note">
                Based only on the names, categories, and percentages you
                entered. It is not a risk score or advice.
              </p>
            </div>
          )}

          {/* Second layer */}
          <details className="pl-as-more">
            <summary>
              <span>See details</span>
              <i className="ti ti-chevron-down" aria-hidden="true" />
            </summary>

            <div className="pl-as-more-body">
              <HoldingsTable
                summary={summary}
                currency={currency}
                onEdit={onEdit}
                onRemove={onRemove}
              />

              <RiskSection analysis={analysis} notes={notes} currency={currency} />
            </div>
          </details>
        </>
      )}
    </section>
  );
}