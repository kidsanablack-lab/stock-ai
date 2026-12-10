"use client";

import { useMemo, useState } from "react";
import { CATEGORIES } from "@/lib/portfolio-lab/categories";
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
  formatSignedPercent,
} from "@/lib/portfolio-lab/currency";
import {
  MAX_CHANGE_PERCENT,
  MIN_CHANGE_PERCENT,
  SCENARIO_PRESETS,
  calculateScenario,
  emptyScenarioInputs,
  parseScenario,
  presetToInputs,
  scenarioCategoryLabel,
  type ScenarioInputs,
  type ScenarioPreset,
  type ScenarioResult,
} from "@/lib/portfolio-lab/scenario";
import type {
  CategoryId,
  CurrencyCode,
  PortfolioSummary,
} from "@/lib/portfolio-lab/types";
import NumberField from "./NumberField";
import "./portfolio-lab-tools.css";
import "./portfolio-lab-whatif.css";

type WhatIfSectionProps = {
  /** Read-only. The simulator never changes the portfolio. */
  summary: PortfolioSummary;
  currency: CurrencyCode;
  /** Used by the empty-portfolio message. */
  onLoadSample: () => void;
};

const DIRECTION_WORD = {
  up: "Higher",
  down: "Lower",
  none: "No change",
} as const;

/** Two bars: the value before and after the assumed change. */
function BeforeAfter({
  result,
  currency,
}: {
  result: ScenarioResult;
  currency: CurrencyCode;
}) {
  const largest = Math.max(result.baseValue, result.scenarioValue, 0);
  const share = (value: number) =>
    largest > 0 ? Math.min(100, (value / largest) * 100) : 0;

  const lowered = result.scenarioValue < result.baseValue;

  const description = `Value before: ${formatMoney(result.baseValue, currency)}. Value after: ${formatMoney(result.scenarioValue, currency)}. Change: ${formatSignedMoney(result.absoluteChange, currency)}.`;

  return (
    <figure className="pl-ba" role="img" aria-label={description}>
      <div className="pl-ba-row">
        <span className="pl-ba-label">Before</span>
        <div className="pl-ba-track">
          <div className="pl-ba-bar" style={{ width: `${share(result.baseValue)}%` }} />
        </div>
        <span className="pl-ba-value">{formatMoney(result.baseValue, currency)}</span>
      </div>

      <div className="pl-ba-row">
        <span className="pl-ba-label">After</span>
        <div className="pl-ba-track">
          <div
            className={`pl-ba-bar${lowered ? " is-lower" : ""}`}
            style={{ width: `${share(result.scenarioValue)}%` }}
          />
          {lowered && (
            <div
              className="pl-ba-lost"
              style={{
                left: `${share(result.scenarioValue)}%`,
                width: `${share(result.baseValue) - share(result.scenarioValue)}%`,
              }}
            />
          )}
        </div>
        <span className="pl-ba-value">{formatMoney(result.scenarioValue, currency)}</span>
      </div>

      <figcaption className="pl-ba-caption">
        {lowered
          ? "The hatched part is the value that would be lost in this scenario."
          : result.scenarioValue > result.baseValue
            ? "The value would be higher in this scenario."
            : "The value would not change in this scenario."}
      </figcaption>
    </figure>
  );
}

export default function WhatIfSection({
  summary,
  currency,
  onLoadSample,
}: WhatIfSectionProps) {
  // Simulation state lives here, completely separate from the portfolio state.
  const [inputs, setInputs] = useState<ScenarioInputs>(emptyScenarioInputs);
  const [presetId, setPresetId] = useState<string | null>(null);

  const parsed = useMemo(() => parseScenario(inputs), [inputs]);

  const result = useMemo(
    () => (parsed.isValid ? calculateScenario(summary.rows, parsed.changes) : null),
    [parsed, summary.rows],
  );

  const inPortfolio = useMemo(
    () => new Set<CategoryId>(summary.rows.filter((r) => r.amount > 0).map((r) => r.category)),
    [summary.rows],
  );

  const noHoldings = summary.rows.every((row) => row.percent <= 0);

  function setChange(id: CategoryId, value: string) {
    setInputs((current) => ({ ...current, [id]: value }));
    setPresetId(null); // hand-edited, so it is no longer the example
  }

  function loadPreset(preset: ScenarioPreset) {
    setInputs(presetToInputs(preset));
    setPresetId(preset.id);
  }

  function reset() {
    setInputs(emptyScenarioInputs());
    setPresetId(null);
  }

  const ignored =
    result && !noHoldings
      ? CATEGORIES.filter(
          (category) =>
            parsed.changes[category.id] !== 0 && !inPortfolio.has(category.id),
        )
      : [];

  const activePreset = SCENARIO_PRESETS.find((preset) => preset.id === presetId);

  return (
    <section
      id="what-if-simulator"
      className="pl-section pl-dca2"
      aria-labelledby="pl-whatif-title"
    >
      <h2 id="pl-whatif-title" className="pl-dca2-title">
        What if prices fell?
      </h2>
      <p className="pl-dca2-lead">
        Pick a made-up price change and see what it would do to your portfolio.
        These are assumptions, not predictions, and your holdings are not
        changed.
      </p>

      {noHoldings ? (
        <div className="pl-dca2-empty">
          <i className="ti ti-chart-pie" aria-hidden="true" />
          <p className="pl-dca2-empty-title">Add holdings to run a scenario</p>
          <p className="pl-dca2-empty-text">
            The simulator uses the money allocated in your portfolio. Add
            holdings in the Build tab, or load the sample portfolio.
          </p>
          <div className="pl-as-empty-actions">
            <a className="pl-wi2-btn-primary" href="#tab-build">
              Go to the Build tab
            </a>
            <button type="button" className="pl-dca2-btn pl-dca2-btn-ghost" onClick={onLoadSample}>
              Load the sample portfolio
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 1. Ready-made scenarios */}
          <div className="pl-dca2-panel">
            <h3 className="pl-dca2-h3">Pick a scenario</h3>

            <div className="pl-wi2-presets" role="group" aria-label="Ready-made scenarios">
              {SCENARIO_PRESETS.map((preset) => {
                const active = preset.id === presetId;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`pl-wi2-preset${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => loadPreset(preset)}
                  >
                    <span className="pl-wi2-preset-name">
                      {active && <i className="ti ti-check" aria-hidden="true" />}
                      {preset.name}
                    </span>
                    <small>{preset.description}</small>
                  </button>
                );
              })}
            </div>

            <p className="pl-dca2-hint">
              Examples only. You can also set your own percentages below.
            </p>
          </div>

          {/* 2. Result and before / after */}
          <div className="pl-dca2-results" aria-live="polite">
            {!result ? (
              <div className="pl-dca2-empty">
                <i className="ti ti-alert-circle" aria-hidden="true" />
                <p className="pl-dca2-empty-title">Check the highlighted fields</p>
                <p className="pl-dca2-empty-text">
                  Results appear as soon as every category has a valid number.
                </p>
              </div>
            ) : result.baseValue <= 0 ? (
              <div className="pl-dca2-empty">
                <i className="ti ti-info-circle" aria-hidden="true" />
                <p className="pl-dca2-empty-title">Percentage change is not available</p>
                <p className="pl-dca2-empty-text">
                  The amount allocated to your holdings is {formatMoney(0, currency)},
                  so there is nothing to simulate. Enter an investment amount in
                  the Build tab.
                </p>
              </div>
            ) : (
              <>
                {summary.status === "incomplete" && (
                  <div className="pl-wi2-status is-incomplete">
                    <i className="ti ti-info-circle" aria-hidden="true" />
                    <div>
                      <p className="pl-wi2-status-title">
                        Only the allocated part is simulated
                      </p>
                      <p className="pl-wi2-status-text">
                        {formatPercent(summary.totalPercent)} of your initial
                        investment ({formatMoney(summary.allocatedAmount, currency)})
                        is allocated to holdings. The{" "}
                        {formatMoney(summary.unallocatedAmount, currency)} that is
                        not allocated is left out.
                      </p>
                    </div>
                  </div>
                )}

                {summary.status === "over" && (
                  <div className="pl-wi2-status is-over">
                    <i className="ti ti-alert-triangle" aria-hidden="true" />
                    <div>
                      <p className="pl-wi2-status-title">The allocation is above 100%</p>
                      <p className="pl-wi2-status-text">
                        The holdings add up to {formatPercent(summary.totalPercent)},
                        so the amounts below are more than your initial
                        investment. The simulation uses them exactly as entered.
                      </p>
                    </div>
                  </div>
                )}

                <div
                  className={`pl-dca2-hero pl-wi2-hero${result.direction === "down" ? " is-loss" : ""}`}
                >
                  <p className="pl-dca2-hero-label">
                    Hypothetical value after these changes
                  </p>
                  <p className="pl-dca2-hero-value">
                    {formatMoney(result.scenarioValue, currency)}
                  </p>
                  <p className="pl-dca2-hero-growth">
                    <strong>{DIRECTION_WORD[result.direction]}:</strong>{" "}
                    {formatSignedMoney(result.absoluteChange, currency)}
                    {result.percentageChange !== null &&
                      ` (${formatSignedPercent(result.percentageChange)})`}
                  </p>
                  <p className="pl-dca2-hero-sub">
                    {activePreset
                      ? `Scenario: ${activePreset.name}. `
                      : "Your own percentages. "}
                    An assumption you chose, not a forecast.
                  </p>
                </div>

                <BeforeAfter result={result} currency={currency} />

                {ignored.length > 0 && (
                  <p className="pl-dca2-hint pl-wi2-ignored">
                    No effect on this portfolio:{" "}
                    {ignored.map((category) => category.label).join(", ")}. You
                    entered a change for{" "}
                    {ignored.length === 1 ? "a category" : "categories"} you do
                    not hold.
                  </p>
                )}
              </>
            )}
          </div>

          {/* 3. Your own percentages */}
          <details className="pl-as-more">
            <summary>
              <span>Set your own percentages</span>
              <i className="ti ti-chevron-down" aria-hidden="true" />
            </summary>

            <div className="pl-as-more-body">
              <fieldset className="pl-wi2-fieldset">
                <legend>Assumed change for each asset category</legend>

                <div className="pl-wi2-grid">
                  {CATEGORIES.map((category) => (
                    <NumberField
                      key={category.id}
                      id={`whatif-${category.id}`}
                      label={category.label}
                      value={inputs[category.id]}
                      onChange={(value) => setChange(category.id, value)}
                      error={parsed.errors[category.id]}
                      hint={
                        inPortfolio.has(category.id)
                          ? "In your portfolio"
                          : "Not in your portfolio"
                      }
                      suffix="%"
                    />
                  ))}
                </div>

                <p className="pl-dca2-hint">
                  Use negative numbers for a fall, for example -20. An asset
                  cannot lose more than 100% of its value, so the lowest allowed
                  number is {MIN_CHANGE_PERCENT}. The highest is {MAX_CHANGE_PERCENT}.
                </p>
              </fieldset>

              <div className="pl-dca2-actions pl-wi2-actions">
                <button
                  type="button"
                  className="pl-dca2-btn pl-dca2-btn-quiet"
                  onClick={reset}
                >
                  <i className="ti ti-restore" aria-hidden="true" />
                  Reset to no change
                </button>
              </div>
            </div>
          </details>

          {/* 4. Second layer */}
          {result && result.baseValue > 0 && (
            <details className="pl-as-more">
              <summary>
                <span>See details</span>
                <i className="ti ti-chevron-down" aria-hidden="true" />
              </summary>

              <div className="pl-as-more-body">
                <div className="pl-dca2-panel">
                  <h3 className="pl-dca2-h3">Impact on each holding</h3>

                  <div
                    className="pl-dca2-scroll"
                    role="region"
                    aria-label="What-if impact by holding"
                    tabIndex={0}
                  >
                    <table className="pl-dca2-table pl-wi2-table">
                      <caption className="pl-sr-only">
                        Hypothetical value of each holding after the assumed changes
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Holding</th>
                          <th scope="col" className="pl-dca2-num">Current amount</th>
                          <th scope="col" className="pl-dca2-num">Assumed change</th>
                          <th scope="col" className="pl-dca2-num">Hypothetical amount</th>
                          <th scope="col" className="pl-dca2-num">Difference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.rows.map((row) => (
                          <tr key={row.id}>
                            <th scope="row">
                              {row.displayName}
                              <small className="pl-wi2-cat">
                                {scenarioCategoryLabel(row.category)}
                              </small>
                            </th>
                            <td className="pl-dca2-num">{formatMoney(row.baseAmount, currency)}</td>
                            <td className="pl-dca2-num">{formatSignedPercent(row.changePercent)}</td>
                            <td className="pl-dca2-num">{formatMoney(row.scenarioAmount, currency)}</td>
                            <td className="pl-dca2-num">
                              {formatSignedMoney(row.changeAmount, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th scope="row">Total</th>
                          <td className="pl-dca2-num">{formatMoney(result.baseValue, currency)}</td>
                          <td className="pl-dca2-num">
                            {result.percentageChange !== null
                              ? formatSignedPercent(result.percentageChange)
                              : "—"}
                          </td>
                          <td className="pl-dca2-num">
                            {formatMoney(result.scenarioValue, currency)}
                          </td>
                          <td className="pl-dca2-num">
                            {formatSignedMoney(result.absoluteChange, currency)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <p className="pl-dca2-footnote">
                    Amounts are rounded for display, so rows may differ slightly
                    from the rounded total. The total&apos;s change is a share of
                    the whole portfolio, not an average of the rows.
                  </p>
                </div>

                <div className="pl-assumptions">
                  <h3 className="pl-h3">How to read this, and what it leaves out</h3>

                  <ul>
                    <li>
                      <strong>Assumptions, not predictions.</strong> You chose
                      every percentage. Scope does not know what any market will
                      do, and a real fall or rise can be smaller or larger.
                    </li>
                    <li>
                      <strong>One instant change.</strong> Each change is applied
                      once to today&apos;s amounts. It does not show how long a
                      fall lasts, whether prices recover, or what happens along
                      the way.
                    </li>
                    <li>
                      <strong>Only allocated money.</strong> The base is the
                      amount currently allocated to your holdings. Unallocated
                      money is left out. If cash is one of your holdings, the
                      Cash change is applied to it, and it starts at 0%.
                    </li>
                    <li>
                      <strong>Categories are broad.</strong> Every holding in a
                      category gets the same change. Real funds and companies in
                      the same category can move very differently, and assets can
                      move together or in opposite directions. This tool does not
                      model that.
                    </li>
                    <li>
                      <strong>What is left out.</strong> Fees, taxes, trading
                      costs, new contributions, rebalancing, and inflation are
                      not included. All amounts are in USD.
                    </li>
                    <li>
                      <strong>Your portfolio is unchanged.</strong> Nothing here
                      edits your holdings, and it is not a suggestion to change
                      anything.
                    </li>
                  </ul>
                </div>
              </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}