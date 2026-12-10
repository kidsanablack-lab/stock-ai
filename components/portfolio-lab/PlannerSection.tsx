"use client";

import { useMemo } from "react";
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
  formatSignedPercent,
} from "@/lib/portfolio-lab/currency";
import {
  calculateGoal,
  parseGoalInputs,
  type GoalOutcome,
} from "@/lib/portfolio-lab/goal";
import {
  MAX_ANNUAL_RETURN,
  MIN_ANNUAL_RETURN,
  compareAnnualReturns,
  growthLabel,
  parseProjectionInputs,
  parseSignedDecimalInput,
  splitContribution,
  yearlyPoints,
  type ProjectionOutcome,
} from "@/lib/portfolio-lab/projection";
import {
  DEFAULT_CALCULATOR_INPUTS,
  defaultCalculatorInputs,
  type CalculatorFields,
  type CalculatorInputs,
  type CalculatorMode,
} from "@/lib/portfolio-lab/toolInputs";
import type { CurrencyCode, PortfolioSummary } from "@/lib/portfolio-lab/types";
import AssumptionsList from "./AssumptionsList";
import NumberField from "./NumberField";
import ProjectionChart from "./ProjectionChart";
import "./portfolio-lab-tools.css";
import "./portfolio-lab-planner.css";

type PlannerSectionProps = {
  currency: CurrencyCode;
  /** Read-only. Used for "Use my builder amount" and the split by holding. */
  summary: PortfolioSummary;
  /** The typed values. They live in PortfolioLab so Saved Plans can keep them. */
  inputs: CalculatorInputs;
  onInputsChange: (inputs: CalculatorInputs) => void;
};

type View = CalculatorMode;

// One color per scenario. The legend also shows the values, so color is
// never the only way to tell the lines apart.
const SCENARIO_COLORS = ["#2563EB", "#7C3AED", "#0E7490"]; // --cat-1, --cat-2, --cat-3

const VIEWS: { id: View; title: string; note: string }[] = [
  { id: "lump", title: "Lump sum", note: "Invest once and leave it" },
  { id: "monthly", title: "Monthly investing", note: "Add the same amount each month" },
  { id: "goal", title: "Set a goal", note: "Work out the monthly amount" },
];

function rowLabel(month: number): string {
  if (month === 0) return "Start";
  return month % 12 === 0 ? `Year ${month / 12}` : `Month ${month} (end)`;
}

const yearsWord = (years: number) => (years === 1 ? "year" : "years");

export default function PlannerSection({
  currency,
  summary,
  inputs,
  onInputsChange,
}: PlannerSectionProps) {
  const { mode, fields, rates, goal } = inputs;

  // The chosen view and the goal numbers are part of the saved inputs.
  const view: View = mode;
  const goalTarget = goal.target;
  const goalStart = goal.initial;

  const setGoalTarget = (value: string) =>
    onInputsChange({ ...inputs, goal: { ...goal, target: value } });

  const setGoalStart = (value: string) =>
    onInputsChange({ ...inputs, goal: { ...goal, initial: value } });

  function selectView(next: View) {
    onInputsChange({ ...inputs, mode: next });
  }

  const setField = (key: keyof CalculatorFields) => (value: string) =>
    onInputsChange({ ...inputs, fields: { ...fields, [key]: value } });

  const setRate = (index: number) => (value: string) =>
    onInputsChange({
      ...inputs,
      rates: rates.map((rate, i) => (i === index ? value : rate)),
    });

  /* ---------- Lump sum and monthly ---------- */

  // Everything except the return, parsed with the same rules as before.
  const base = useMemo(
    () =>
      parseProjectionInputs({
        initial: fields.initial,
        monthly: mode === "monthly" ? fields.monthly : "0",
        years: fields.years,
        annualReturn: "0",
      }),
    [fields, mode],
  );

  const parsedRates = useMemo(
    () =>
      rates.map((raw, index) => {
        const parsed = parseSignedDecimalInput(raw, {
          min: MIN_ANNUAL_RETURN,
          max: MAX_ANNUAL_RETURN,
          label: `Return ${index + 1}`,
        });

        return {
          value: parsed.value,
          error: parsed.isEmpty ? "Enter a rate. Use 0 for no growth." : parsed.error,
        };
      }),
    [rates],
  );

  const ratesValid = parsedRates.every((rate) => !rate.error);

  const scenarios = useMemo(() => {
    if (view === "goal" || !base.input || !ratesValid) return null;

    return compareAnnualReturns(
      {
        initial: base.input.initial,
        monthly: base.input.monthly,
        years: base.input.years,
      },
      parsedRates.map((rate) => rate.value),
    );
  }, [view, base.input, parsedRates, ratesValid]);

  const firstFailure = scenarios?.find(
    (scenario): scenario is { rate: number; outcome: Extract<ProjectionOutcome, { ok: false }> } =>
      !scenario.outcome.ok,
  );

  const okScenarios =
    scenarios && !firstFailure
      ? scenarios.map((scenario) => ({
          rate: scenario.rate,
          result: (scenario.outcome as Extract<ProjectionOutcome, { ok: true }>).result,
        }))
      : null;

  const lead = okScenarios?.[0]?.result;

  /* ---------- Set a goal ---------- */

  const goalParsed = useMemo(
    () => parseGoalInputs({ target: goalTarget, initial: goalStart, years: fields.years }),
    [goalTarget, goalStart, fields.years],
  );

  const goals = useMemo(() => {
    const goalInput = goalParsed.input;
    if (view !== "goal" || !goalInput || !ratesValid) return null;

    return parsedRates.map((rate) => ({
      rate: rate.value,
      outcome: calculateGoal({ ...goalInput, annualReturnPercent: rate.value }),
    }));
  }, [view, goalParsed.input, parsedRates, ratesValid]);

  const goalFailure = goals?.find(
    (item): item is { rate: number; outcome: Extract<GoalOutcome, { ok: false }> } =>
      !item.outcome.ok,
  );

  const goalOk =
    goals && !goalFailure
      ? goals.map((item) => ({
          rate: item.rate,
          result: (item.outcome as Extract<GoalOutcome, { ok: true }>).result,
        }))
      : null;

  const goalLead = goalOk?.[0]?.result;

  /* ---------- What to show ---------- */

  const hasFieldErrors =
    view === "goal"
      ? Object.keys(goalParsed.errors).length > 0
      : Object.keys(base.errors).length > 0;

  const failureText = view === "goal" ? goalFailure?.outcome.error : firstFailure?.outcome.error;
  const hasResults = view === "goal" ? Boolean(goalOk && goalLead) : Boolean(okScenarios && lead);

  const errors = view === "goal" ? goalParsed.errors : base.errors;

  const split =
    view === "monthly" && lead
      ? splitContribution(summary.rows, summary.status, lead.input.monthly, lead.periods)
      : null;

  function reset() {
    if (view === "goal") {
      onInputsChange({
        ...inputs,
        goal: { ...DEFAULT_CALCULATOR_INPUTS.goal },
        rates: [...DEFAULT_CALCULATOR_INPUTS.rates],
      });
      return;
    }

    // Resets the numbers only. The chosen mode and the goal values are kept.
    onInputsChange({ ...defaultCalculatorInputs(), mode, goal });
  }

  return (
    <section
      id="investment-planner"
      className="pl-section pl-dca2"
      aria-labelledby="pl-plan-title"
    >
      {/* Older links point to these two names. */}
      <span id="dca-planner" className="pl-sr-only" />
      <span id="investment-calculator" className="pl-sr-only" />

      <h2 id="pl-plan-title" className="pl-dca2-title">
        Plan your investing
      </h2>
      <p className="pl-dca2-lead">
        Try a one-time amount, regular monthly investing, or work backwards from
        a goal. Each one compares three assumed yearly returns side by side. The
        returns are examples you can edit, not forecasts, and nobody can promise
        a return.
      </p>

      <div className="pl-dca2-panel">
        <h3 className="pl-dca2-h3">Your plan</h3>

        <fieldset className="pl-calc2-mode pl-pl-modes">
          <legend>What do you want to try?</legend>

          <div className="pl-calc2-seg-group">
            {VIEWS.map((item) => (
              <label key={item.id} className="pl-calc2-seg">
                <input
                  type="radio"
                  name="pl-planner-mode"
                  value={item.id}
                  checked={view === item.id}
                  onChange={() => selectView(item.id)}
                />
                <span>
                  {item.title}
                  <small>{item.note}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="pl-dca2-fields">
          {view === "goal" ? (
            <>
              <NumberField
                id="plan-goal"
                label="Goal amount"
                value={goalTarget}
                onChange={setGoalTarget}
                error={goalParsed.errors.target}
                hint="The amount you want to reach, for example 100000."
                prefix={currency}
              />

              <NumberField
                id="plan-goal-start"
                label="Amount you already have (optional)"
                value={goalStart}
                onChange={setGoalStart}
                error={goalParsed.errors.initial}
                hint="Blank counts as 0."
                prefix={currency}
              />
            </>
          ) : (
            <>
              <NumberField
                id="plan-initial"
                label="Initial investment"
                value={fields.initial}
                onChange={setField("initial")}
                error={base.errors.initial}
                prefix={currency}
              />

              {view === "monthly" && (
                <NumberField
                  id="plan-monthly"
                  label="Monthly contribution"
                  value={fields.monthly}
                  onChange={setField("monthly")}
                  error={base.errors.monthly}
                  hint="Added at the end of every month."
                  prefix={currency}
                />
              )}
            </>
          )}

          <NumberField
            id="plan-years"
            label={view === "goal" ? "Time to reach the goal" : "Investment duration"}
            value={fields.years}
            onChange={setField("years")}
            error={errors.years}
            hint="Up to 60 years. Use 0.5 for six months."
            suffix="years"
          />
        </div>

        <fieldset className="pl-calc2-rates">
          <legend>Assumed annual returns to compare</legend>

          <div className="pl-calc2-rate-grid">
            {rates.map((rate, index) => (
              <NumberField
                key={index}
                id={`plan-rate-${index}`}
                label={`Scenario ${index + 1}`}
                value={rate}
                onChange={setRate(index)}
                error={parsedRates[index].error}
                suffix="%"
              />
            ))}
          </div>

          <p className="pl-dca2-hint">
            Illustrative only. You can use negative numbers such as -5, from -50
            to 50.
          </p>
        </fieldset>

        <div className="pl-dca2-actions pl-calc2-actions">
          {view !== "goal" && summary.investment > 0 && (
            <button
              type="button"
              className="pl-dca2-btn pl-dca2-btn-ghost"
              onClick={() => setField("initial")(String(summary.investment))}
            >
              <i className="ti ti-arrow-back-up" aria-hidden="true" />
              Use my builder amount ({formatMoney(summary.investment, currency)})
            </button>
          )}

          <button
            type="button"
            className="pl-dca2-btn pl-dca2-btn-quiet"
            onClick={reset}
          >
            <i className="ti ti-restore" aria-hidden="true" />
            Reset these fields
          </button>
        </div>

        <p className="pl-dca2-hint">All amounts are in USD. Nothing is converted.</p>
      </div>

      {/* Results */}
      <div className="pl-dca2-results" aria-live="polite">
        {hasFieldErrors || !ratesValid ? (
          <div className="pl-dca2-empty">
            <i className="ti ti-alert-circle" aria-hidden="true" />
            <p className="pl-dca2-empty-title">Check the highlighted fields</p>
            <p className="pl-dca2-empty-text">
              Results appear as soon as every field has a valid number.
            </p>
          </div>
        ) : failureText ? (
          <div className="pl-dca2-empty">
            <i className="ti ti-alert-triangle" aria-hidden="true" />
            <p className="pl-dca2-empty-title">This can&apos;t be calculated</p>
            <p className="pl-dca2-empty-text">{failureText}</p>
          </div>
        ) : view === "goal" && goalOk && goalLead ? (
          <div className="pl-dca2-hero">
            <p className="pl-dca2-hero-label">Your goal</p>
            <p className="pl-dca2-hero-value">
              {formatMoney(goalLead.input.target, currency)}
            </p>
            <p className="pl-dca2-hero-sub">
              In {goalLead.input.years} {yearsWord(goalLead.input.years)}, here is
              the monthly amount that would reach it under each assumed return.
              {goalLead.input.initial > 0 &&
                ` Starting with ${formatMoney(goalLead.input.initial, currency)}.`}
            </p>

            <div className="pl-dca2-hero-stats pl-calc2-stats">
              {goalOk.map(({ rate, result }, index) => (
                <div key={index} className="pl-calc2-stat">
                  <p className="pl-dca2-hero-stat-label">
                    <span
                      className="pl-calc2-dot"
                      style={{ background: SCENARIO_COLORS[index] }}
                      aria-hidden="true"
                    />
                    Assumed {formatPercent(rate)} a year
                  </p>
                  <p className="pl-dca2-hero-stat-value">
                    {formatMoney(result.monthly, currency)}
                    <span className="pl-pl-unit">a month</span>
                  </p>
                  <p className="pl-dca2-hero-stat-note">
                    {result.alreadyReached
                      ? "What you already have would reach the goal."
                      : `You put in ${formatMoney(result.principal, currency)}. Growth covers ${formatMoney(result.projection.futureValue - result.principal, currency)}.`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : view !== "goal" && okScenarios && lead ? (
          <div className="pl-dca2-hero">
            <p className="pl-dca2-hero-label">
              {view === "lump" ? "Your investment" : "What you would put in"}
            </p>
            <p className="pl-dca2-hero-value">{formatMoney(lead.principal, currency)}</p>
            <p className="pl-dca2-hero-sub">
              {view === "lump"
                ? `A single amount, left for ${lead.input.years} ${yearsWord(lead.input.years)}.`
                : `${formatMoney(lead.initial, currency)} at the start plus ${lead.periods} × ${formatMoney(lead.input.monthly, currency)} (${formatMoney(lead.totalContributions, currency)}) over ${lead.input.years} ${yearsWord(lead.input.years)}.`}
            </p>

            <div className="pl-dca2-hero-stats pl-calc2-stats">
              {okScenarios.map(({ rate, result }, index) => (
                <div
                  key={index}
                  className={`pl-calc2-stat${result.isLoss ? " is-loss" : ""}`}
                >
                  <p className="pl-dca2-hero-stat-label">
                    <span
                      className="pl-calc2-dot"
                      style={{ background: SCENARIO_COLORS[index] }}
                      aria-hidden="true"
                    />
                    Assumed {formatPercent(rate)} a year
                  </p>
                  <p className="pl-dca2-hero-stat-value">
                    {formatMoney(result.futureValue, currency)}
                  </p>
                  <p className="pl-dca2-hero-stat-note">
                    {growthLabel(result)}: {formatSignedMoney(result.growth, currency)}
                    {result.growthPercent !== null &&
                      ` (${formatSignedPercent(result.growthPercent)})`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Chart: the three assumed returns in one picture */}
      {hasResults && view === "goal" && goalOk && goalLead && (
        <div className="pl-dca2-panel">
          <h3 className="pl-dca2-h3">Reaching the goal over time</h3>

          <ProjectionChart
            currency={currency}
            summary={`Value over ${goalLead.input.years} ${yearsWord(goalLead.input.years)} for three assumed returns. Each line ends at the goal of ${formatMoney(goalLead.input.target, currency)}.`}
            series={[
              {
                id: "goal",
                label: "Goal",
                color: "#8691A2", // --color-chart-compare
                dashed: true,
                values: goalLead.projection.points.map(() => goalLead.input.target),
              },
              ...goalOk.map(({ rate, result }, index) => ({
                id: `rate-${index}`,
                label: `Assumed ${formatPercent(rate)} a year`,
                color: SCENARIO_COLORS[index],
                values: result.projection.points.map((point) => point.balance),
              })),
            ]}
          />

          <ul className="pl-dca2-legend" aria-label="Chart legend">
            <li>
              <span className="pl-dca2-line is-dashed" aria-hidden="true" />
              Goal
              <strong>{formatMoney(goalLead.input.target, currency)}</strong>
            </li>

            {goalOk.map(({ rate, result }, index) => (
              <li key={index}>
                <span
                  className="pl-dca2-line"
                  style={{ background: SCENARIO_COLORS[index] }}
                  aria-hidden="true"
                />
                Assumed {formatPercent(rate)} a year
                <strong>{formatMoney(result.monthly, currency)} a month</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {hasResults && view !== "goal" && okScenarios && lead && (
        <div className="pl-dca2-panel">
          <h3 className="pl-dca2-h3">Projection over time</h3>

          <ProjectionChart
            currency={currency}
            summary={`Projection over ${lead.input.years} ${yearsWord(lead.input.years)} for three assumed returns.`}
            series={[
              {
                id: "principal",
                label: "Contributed principal",
                color: "#8691A2", // --color-chart-compare
                dashed: true,
                values: lead.points.map((point) => point.principal),
              },
              ...okScenarios.map(({ rate, result }, index) => ({
                id: `rate-${index}`,
                label: `Assumed ${formatPercent(rate)} a year`,
                color: SCENARIO_COLORS[index],
                values: result.points.map((point) => point.balance),
              })),
            ]}
          />

          <ul className="pl-dca2-legend" aria-label="Chart legend">
            <li>
              <span className="pl-dca2-line is-dashed" aria-hidden="true" />
              Contributed principal
              <strong>{formatMoney(lead.principal, currency)}</strong>
            </li>

            {okScenarios.map(({ rate, result }, index) => (
              <li key={index}>
                <span
                  className="pl-dca2-line"
                  style={{ background: SCENARIO_COLORS[index] }}
                  aria-hidden="true"
                />
                Assumed {formatPercent(rate)} a year
                <strong>{formatMoney(result.futureValue, currency)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Second layer: tables and assumptions */}
      {hasResults && (
        <details className="pl-as-more">
          <summary>
            <span>See details</span>
            <i className="ti ti-chevron-down" aria-hidden="true" />
          </summary>

          <div className="pl-as-more-body">
            <div className="pl-dca2-panel">
              <h3 className="pl-dca2-h3">Year by year</h3>

              {view === "goal" && goalOk && goalLead ? (
                <div
                  className="pl-dca2-scroll"
                  role="region"
                  aria-label="Year-by-year table for the goal"
                  tabIndex={0}
                >
                  <table className="pl-dca2-table">
                    <caption className="pl-sr-only">
                      Year-by-year hypothetical value for each assumed return,
                      using the monthly amount that reaches the goal
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">When</th>
                        {goalOk.map(({ rate, result }, index) => (
                          <th key={index} scope="col" className="pl-dca2-num">
                            At {formatPercent(rate)}
                            <small className="pl-pl-unit">
                              {formatMoney(result.monthly, currency)} a month
                            </small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {yearlyPoints(goalLead.projection).map((point) => (
                        <tr key={point.month}>
                          <th scope="row">{rowLabel(point.month)}</th>
                          {goalOk.map(({ result }, index) => (
                            <td key={index} className="pl-dca2-num">
                              {formatMoney(result.projection.points[point.month].balance, currency)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : okScenarios && lead ? (
                <div
                  className="pl-dca2-scroll"
                  role="region"
                  aria-label="Year-by-year comparison table"
                  tabIndex={0}
                >
                  <table className="pl-dca2-table">
                    <caption className="pl-sr-only">
                      Year-by-year hypothetical value for each assumed return
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">When</th>
                        <th scope="col" className="pl-dca2-num">Contributed principal</th>
                        {okScenarios.map(({ rate }, index) => (
                          <th key={index} scope="col" className="pl-dca2-num">
                            At {formatPercent(rate)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {yearlyPoints(lead).map((point) => (
                        <tr key={point.month}>
                          <th scope="row">{rowLabel(point.month)}</th>
                          <td className="pl-dca2-num">{formatMoney(point.principal, currency)}</td>
                          {okScenarios.map(({ result }, index) => (
                            <td key={index} className="pl-dca2-num">
                              {formatMoney(result.points[point.month].balance, currency)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>

            {/* The old DCA planner's split by holding, kept for monthly investing */}
            {view === "monthly" && lead && (
              <div className="pl-dca2-panel">
                <h3 className="pl-dca2-h3">How each monthly contribution could be split</h3>

                {lead.input.monthly <= 0 ? (
                  <p className="pl-dca2-hint">
                    Add a monthly contribution to see how it would be divided.
                  </p>
                ) : summary.holdingCount === 0 ? (
                  <p className="pl-dca2-hint">
                    Build a portfolio in the Build tab and the planner will show
                    how each contribution would be divided across your holdings.
                  </p>
                ) : split ? (
                  <>
                    <div
                      className="pl-dca2-scroll"
                      role="region"
                      aria-label="Contribution split table"
                      tabIndex={0}
                    >
                      <table className="pl-dca2-table">
                        <caption className="pl-sr-only">
                          Contribution split by portfolio allocation
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Holding</th>
                            <th scope="col" className="pl-dca2-num">Allocation</th>
                            <th scope="col" className="pl-dca2-num">Each month</th>
                            <th scope="col" className="pl-dca2-num">Over the whole plan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {split.map((row) => (
                            <tr key={row.id}>
                              <th scope="row">{row.name}</th>
                              <td className="pl-dca2-num">{formatPercent(row.percent)}</td>
                              <td className="pl-dca2-num">{formatMoney(row.monthlyAmount, currency)}</td>
                              <td className="pl-dca2-num">{formatMoney(row.totalAmount, currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="pl-dca2-footnote">
                      The projection uses one return for the whole plan. It does
                      not give each holding its own return.
                    </p>
                  </>
                ) : (
                  <p className="pl-dca2-hint">
                    Your portfolio is not fully allocated (it totals{" "}
                    {formatPercent(summary.totalPercent)}), so a split would not
                    add up to your contribution. Make the allocation exactly 100%
                    in the Build tab to see it here.
                  </p>
                )}
              </div>
            )}

            <AssumptionsList
              variant={view === "monthly" ? "dca" : view === "goal" ? "goal" : "lump"}
            />
          </div>
        </details>
      )}
    </section>
  );
}