"use client";

import { useState } from "react";
import {
  calculateDcf,
  calculatePe,
  calculatePs,
  FORECAST_YEARS_MAX,
  FORECAST_YEARS_MIN,
  REPORTING_CURRENCIES,
  type ScenarioName,
  type SharesMeasure,
} from "@/lib/valuation-lab";
import {
  buildSensitivity,
  DEFAULT_SENSITIVITY_SETTINGS,
  evaluateScenarioForms,
  ILLUSTRATIVE_SCENARIO_FORMS,
  type ScenarioForm,
  type ScenarioFormSet,
  type SensitivitySettings,
  type ValuationSource,
} from "@/lib/valuation-lab/analysis-form";
import type { CompanyPreset } from "@/lib/valuation-lab/company-prefill";
import {
  buildDcfInputs,
  EXAMPLE_FORM,
  ILLUSTRATIVE_ASSUMPTIONS,
  INITIAL_FORM,
  readNumber,
  type FormState,
} from "@/lib/valuation-lab/form";
import { parseNumericInput } from "@/lib/valuation-lab/numbers";
import DcfSection from "./DcfSection";
import DcfSimple, { fitsSimpleMode } from "./DcfSimple";
import { Explain, ExplainGroup } from "./Explain";
import { NumberField, PERIOD_OPTIONS, SelectField, TextField } from "./Fields";
import MarginOfSafetySection from "./MarginOfSafetySection";
import { PePanel, PsPanel } from "./RelativePanels";
import { missingNames, onlyMissing } from "./ResultBits";
import ReverseDcf from "./ReverseDcf";
import ScenarioSection from "./ScenarioSection";
import SensitivitySection, { type SelectedCell } from "./SensitivitySection";
import ValuationSummary from "./ValuationSummary";

const CURRENCY_OPTIONS = REPORTING_CURRENCIES.map((code) => ({
  value: code,
  label: code,
}));

const SHARES_OPTIONS: { value: SharesMeasure; label: string }[] = [
  { value: "diluted", label: "Diluted shares" },
  { value: "basic", label: "Basic shares" },
];

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
      value,
    );
  } catch {
    return value.toFixed(2);
  }
}

const times = (value: number) => `${value.toFixed(1)}×`;

const MOS_LABELS: Record<string, string> = {
  main: "main DCF",
  bear: "lower-growth",
  base: "base-case",
  bull: "higher-growth",
};

const NAV = [
  { href: "#inputs", label: "Inputs" },
  { href: "#relative", label: "P/E and P/S" },
  { href: "#dcf", label: "DCF" },
  { href: "#scenarios", label: "Scenarios" },
  { href: "#sensitivity", label: "Sensitivity" },
  { href: "#margin-of-safety", label: "Margin of Safety" },
  { href: "#summary", label: "Summary" },
  { href: "#learning", label: "Learn" },
];

export default function ValuationWorkspace({
  presets,
}: {
  presets: CompanyPreset[];
}) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);

  // Kept separate from the main DCF so exploring never changes it.
  const [scenarioForms, setScenarioForms] = useState<ScenarioFormSet>(
    ILLUSTRATIVE_SCENARIO_FORMS,
  );
  const [sensSettings, setSensSettings] = useState<SensitivitySettings>(
    DEFAULT_SENSITIVITY_SETTINGS,
  );
  const [selectedCell, setSelectedCell] = useState<SelectedCell | null>(null);
  const [mosChoice, setMosChoice] = useState<ValuationSource>("base");

  const [companySlug, setCompanySlug] = useState("");
  const company = presets.find((p) => p.slug === companySlug) ?? null;
  const isEdited = company !== null && form !== company.form;

  // Simple mode is the default once a company is picked.
  const [detailed, setDetailed] = useState(false);
  const showSimple =
    company !== null &&
    !detailed &&
    (!company.hasDcf || fitsSimpleMode(form));

  // True only while the form is untouched example data (any edit makes a new
  // object). Used to label invented numbers as a hypothetical example.
  const isExample = form === EXAMPLE_FORM;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const resetAnalysis = () => {
    setScenarioForms(ILLUSTRATIVE_SCENARIO_FORMS);
    setSensSettings(DEFAULT_SENSITIVITY_SETTINGS);
    setSelectedCell(null);
    setMosChoice("base");
  };

  const loadCompany = (slug: string) => {
    const preset = presets.find((p) => p.slug === slug);
    setCompanySlug(preset ? slug : "");
    setDetailed(false);
    setForm(preset ? preset.form : INITIAL_FORM);
    resetAnalysis();
    if (preset?.scenarios) setScenarioForms(preset.scenarios);
  };

  const loadExample = () => {
    setCompanySlug("");
    setForm(EXAMPLE_FORM);
    resetAnalysis();
  };

  const clearAll = () => {
    setCompanySlug("");
    setForm(INITIAL_FORM);
    resetAnalysis();
  };

  // Changing the forecast period keeps the growth rates already typed and
  // only adds or removes years at the end.
  const setYears = (value: string) =>
    setForm((current) => {
      const parsed = parseNumericInput(value);
      let growthRates = current.growthRates;

      if (
        parsed.status === "valid" &&
        Number.isInteger(parsed.value) &&
        parsed.value >= FORECAST_YEARS_MIN &&
        parsed.value <= FORECAST_YEARS_MAX
      ) {
        const fill =
          current.growthRates[current.growthRates.length - 1] ?? "";
        growthRates = Array.from(
          { length: parsed.value },
          (_, index) => current.growthRates[index] ?? fill,
        );
      }

      return { ...current, forecastYears: value, growthRates };
    });

  const setGrowth = (index: number, value: string) =>
    setForm((current) => ({
      ...current,
      growthRates: current.growthRates.map((rate, i) =>
        i === index ? value : rate,
      ),
    }));

  const fillGrowth = () =>
    setForm((current) => ({
      ...current,
      growthRates: current.growthRates.map(
        () => current.growthRates[0] ?? "",
      ),
    }));

  // With a company picked, "reset" goes back to that company's base case.
  const resetAssumptions = () => {
    const source = company?.hasDcf ? company.form : ILLUSTRATIVE_ASSUMPTIONS;
    setForm((current) => ({
      ...current,
      forecastYears: source.forecastYears,
      growthRates: source.growthRates,
      discountRate: source.discountRate,
      terminalGrowth: source.terminalGrowth,
    }));
  };

  const setScenario = (
    name: ScenarioName,
    key: keyof ScenarioForm,
    value: string,
  ) =>
    setScenarioForms((current) => ({
      ...current,
      [name]: { ...current[name], [key]: value },
    }));

  const setSensitivity = (key: keyof SensitivitySettings, value: string) =>
    setSensSettings((current) => ({ ...current, [key]: value }));

  // All numbers come from the calculation engine. Nothing is calculated here.
  const pe = calculatePe({
    sharePrice: readNumber(form.sharePrice),
    eps: readNumber(form.eps),
    epsPeriod: form.epsPeriod,
  });

  const ps = calculatePs({
    sharePrice: readNumber(form.sharePrice),
    sharesOutstanding: readNumber(form.sharesOutstanding),
    sharesMeasure: form.sharesMeasure,
    revenue: readNumber(form.revenue),
    revenuePeriod: form.revenuePeriod,
  });

  const dcf = calculateDcf(buildDcfInputs(form));
  const scenarios = evaluateScenarioForms(form, scenarioForms);
  const sensitivity = buildSensitivity(form, sensSettings);

  const valuations = {
    main: dcf,
    bear: scenarios.bear.result,
    base: scenarios.base.result,
    bull: scenarios.bull.result,
  };

  // Before input, sections show one message instead of N/A tables.
  const dcfWaiting =
    dcf.status !== "ok" && onlyMissing(dcf.issues)
      ? missingNames(dcf.issues)
      : null;
  const scenarioWaiting = (
    [
      ["Starting FCFF", form.startingFcff],
      ["Cash and cash equivalents", form.cash],
      ["Debt", form.debt],
      ["Other claims", form.otherClaims],
      ["Diluted shares outstanding", form.dilutedShares],
    ] as const
  )
    .filter(([, value]) => value.trim() === "")
    .map(([label]) => label);
  // A picked company without a fair value: explain once, not three times.
  const noDcf =
    company !== null && !company.hasDcf && form.startingFcff.trim() === "";

  // Section titles state the result in one sentence. Each one falls back to a
  // plain title when its inputs are missing, so nothing ever shows a made-up
  // number or a zero for a missing value.
  const rawPrice = readNumber(form.sharePrice);
  const price =
    typeof rawPrice === "number" && Number.isFinite(rawPrice) ? rawPrice : null;
  const money = (value: number) => formatMoney(value, form.currency);

  const peValue = pe.status === "ok" ? pe.value : null;
  const psValue = ps.status === "ok" ? ps.value : null;

  let relativeTitle = "Ratios compare the price with earnings and revenue";
  if (price !== null && peValue !== null && psValue !== null) {
    relativeTitle = `At ${money(price)}, investors pay ${times(peValue)} earnings and ${times(psValue)} revenue`;
  } else if (price !== null && peValue !== null) {
    relativeTitle = `At ${money(price)}, investors pay ${times(peValue)} earnings`;
  } else if (price !== null && psValue !== null) {
    relativeTitle = `At ${money(price)}, investors pay ${times(psValue)} revenue`;
  }

  let dcfTitle = "A DCF turns your growth and discount rate into one estimate";
  if (dcf.status === "ok") {
    const share = dcf.terminalValueShareOfEv;
    dcfTitle =
      share !== null && share >= 0 && share <= 1
        ? `About ${Math.round(share * 100)}% of the estimated value comes from cash flows after year ${dcf.forecast.length}`
        : `The estimate is ${money(dcf.valuePerShare)} per share, based on your assumptions`;
  }

  let scenarioTitle = "Three sets of assumptions show a range of estimates";
  const scenarioValues = [
    scenarios.bear.result,
    scenarios.base.result,
    scenarios.bull.result,
  ].flatMap((result) => (result.status === "ok" ? [result.valuePerShare] : []));
  if (scenarioValues.length === 3) {
    scenarioTitle = `Three sets of assumptions give estimates from ${money(Math.min(...scenarioValues))} to ${money(Math.max(...scenarioValues))}`;
  }

  let mosTitle =
    "A margin of safety compares an estimate with the price you entered";
  const chosen = valuations[mosChoice];
  if (price !== null && chosen.status === "ok") {
    mosTitle = `The ${MOS_LABELS[mosChoice] ?? "selected"} estimate is ${money(chosen.valuePerShare)} per share, compared with the ${money(price)} you entered`;
  }

  return (
    <section
      id="workspace"
      className="vl-section"
      aria-labelledby="vl-workspace-title"
    >
      <h2 id="vl-workspace-title" className="vl-h2">
        Your inputs decide the result, so every step stays visible
      </h2>

      <p className="vl-section-lead">
        Pick a company to fill in the numbers, or enter your own. Every number
        can be changed.
      </p>

      <nav aria-label="Valuation Lab sections" className="vl-jump">
        <ul>
          {NAV.map((item) => (
            <li key={item.href}>
              <a href={item.href}>{item.label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="vl-note vl-note-flat" role="note">
        <i className="ti ti-info-circle" aria-hidden="true" />
        <p>
          Company numbers come from Scope&apos;s saved data and are not live.
          Numbers you type or change are not checked by Scope. Results are
          estimates that depend on assumptions. This is an educational tool,
          not personalized investment advice.
        </p>
      </div>

      {presets.length > 0 && (
        <div className="vl-group vl-group-tint">
          <div className="vl-fields">
            <SelectField
              label="Choose a company"
              value={companySlug}
              options={[
                { value: "", label: "Enter my own numbers" },
                ...presets.map((p) => ({ value: p.slug, label: p.name })),
              ]}
              onChange={loadCompany}
              hint="Fills the fields below. Replaces what is there now."
            />
          </div>

          {company && (
            <div className="vl-note vl-note-flat" role="status">
              <i className="ti ti-info-circle" aria-hidden="true" />
              <p>
                {company.name}: price on {company.priceDate}, last 12 months to{" "}
                {company.quarterEnd}, balance sheet on {company.balanceDate}.
                Amounts and shares are in billions.{" "}
                {company.hasDcf
                  ? "DCF assumptions are Scope's base case, not a forecast. Free cash flow (operating cash flow minus capital spending, adjusted for one-time items) is used as the starting FCFF. Scenarios use Scope's three cases for this company."
                  : "No DCF is filled in, because Scope shows no fair value for this company. See its company page for the reason."}
                {isEdited && " You have changed some values."}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="vl-toolbar">
        <button
          type="button"
          className="vl-btn vl-btn-outline"
          onClick={loadExample}
        >
          Load a hypothetical example
        </button>
        <button
          type="button"
          className="vl-btn vl-btn-outline"
          onClick={clearAll}
        >
          Clear all inputs
        </button>
        {isExample && (
          <span className="vl-chip">Hypothetical example loaded</span>
        )}
      </div>

      {/* Company and market */}
      <fieldset id="inputs" className="vl-group vl-group-tint vl-scroll-target">
        <legend>
          <span className="vl-group-head">
            <span className="vl-group-num" aria-hidden="true">
              1
            </span>
            Company and market
          </span>
        </legend>

        <div className="vl-fields">
          <TextField
            label="Company name (optional)"
            value={form.companyName}
            onChange={(v) => update("companyName", v)}
            hint="Only a label. It is not needed for any calculation."
          />
          <TextField
            label="Ticker (optional)"
            value={form.ticker}
            onChange={(v) => update("ticker", v)}
            maxLength={12}
          />
          <SelectField
            label="Reporting currency"
            value={form.currency}
            options={CURRENCY_OPTIONS}
            onChange={(v) => update("currency", v)}
            hint="Used for display only. No conversion is done."
          />
          <NumberField
            label="Share price"
            value={form.sharePrice}
            onChange={(v) => update("sharePrice", v)}
            hint="A saved closing price or your own. It is not live."
          />
          <TextField
            label="Share price date (optional)"
            type="date"
            value={form.priceDate}
            onChange={(v) => update("priceDate", v)}
          />
          <TextField
            label="Data source note (optional)"
            value={form.sourceNote}
            onChange={(v) => update("sourceNote", v)}
            maxLength={120}
            hint="For example, which report the numbers came from."
          />
        </div>
      </fieldset>

      {/* Financial inputs for the ratios */}
      <fieldset className="vl-group vl-group-tint">
        <legend>
          <span className="vl-group-head">
            <span className="vl-group-num" aria-hidden="true">
              2
            </span>
            Financial data for the ratios
          </span>
        </legend>

        <div className="vl-fields">
          <NumberField
            label="Earnings per share (EPS)"
            value={form.eps}
            onChange={(v) => update("eps", v)}
            hint="Profit per share, in the currency above."
          />
          <SelectField
            label="EPS period"
            value={form.epsPeriod}
            options={PERIOD_OPTIONS}
            onChange={(v) => update("epsPeriod", v)}
          />
          <NumberField
            label="Revenue"
            value={form.revenue}
            onChange={(v) => update("revenue", v)}
            hint="Use the same unit as market capitalization, for example millions."
          />
          <SelectField
            label="Revenue period"
            value={form.revenuePeriod}
            options={PERIOD_OPTIONS}
            onChange={(v) => update("revenuePeriod", v)}
          />
          <NumberField
            label="Shares outstanding"
            value={form.sharesOutstanding}
            onChange={(v) => update("sharesOutstanding", v)}
            hint="Used to turn the share price into market capitalization."
          />
          <SelectField
            label="Share count measure"
            value={form.sharesMeasure}
            options={SHARES_OPTIONS}
            onChange={(v) => update("sharesMeasure", v)}
          />
        </div>

        <ExplainGroup
          title="Key terms for these fields"
          terms={["eps", "revenue", "marketCap"]}
        />
      </fieldset>

      {/* Relative valuation */}
      <div id="relative" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">{relativeTitle}</h2>
        <p className="vl-section-lead">
          Ratios relate the price of a business to its results. They are a
          starting point for questions, not a verdict.
        </p>

        {isExample && (
          <p className="vl-section-chip">
            <span className="vl-chip">Hypothetical example</span>
          </p>
        )}

        <div className="vl-two-col">
          <PePanel form={form} result={pe} />
          <PsPanel form={form} result={ps} />
        </div>
      </div>

      {/* DCF */}
      <div id="dcf" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">{dcfTitle}</h2>
        <p className="vl-section-lead">
          {showSimple
            ? "A DCF estimates what the company's future cash is worth today."
            : "A two-stage model of free cash flow to the firm. You choose the growth, discount rate, and terminal growth, and the table shows every step."}
        </p>

        {company && (
          <div className="vl-toolbar">
            <button
              type="button"
              className="vl-btn vl-btn-outline"
              onClick={() => setDetailed(showSimple)}
              disabled={!showSimple && company.hasDcf && !fitsSimpleMode(form)}
            >
              {showSimple ? "Show detailed mode" : "Back to simple mode"}
            </button>
            {!showSimple && company.hasDcf && !fitsSimpleMode(form) && (
              <span className="vl-hint">
                Simple mode needs 10 years, with one growth rate for years 1–5
                and one for years 6–10. Reset assumptions to go back.
              </span>
            )}
          </div>
        )}

        {isExample && (
          <p className="vl-section-chip">
            <span className="vl-chip">Hypothetical example</span>
          </p>
        )}

        {showSimple && company ? (
          company.hasDcf ? (
            <DcfSimple
              form={form}
              result={dcf}
              onChange={update}
              onReset={resetAssumptions}
            />
          ) : (
            <div className="vl-note vl-note-flat" role="note">
              <i className="ti ti-info-circle" aria-hidden="true" />
              <p>
                No DCF value is shown for {company.name}, because Scope shows
                no fair value for this company.{" "}
                <a href={`/company/${company.slug}`}>
                  Read why on its company page
                </a>
                .
              </p>
            </div>
          )
        ) : (
        <DcfSection
          companyName={company?.hasDcf ? company.name : null}
          form={form}
          result={dcf}
          onChange={update}
          onYears={setYears}
          onGrowth={setGrowth}
          onFillGrowth={fillGrowth}
          onResetAssumptions={resetAssumptions}
        />
        )}

        {dcf.status === "ok" && (
          <ReverseDcf
            form={form}
            past={company?.pastGrowth ?? null}
            fromCompany={company !== null}
          />
        )}

        <div className="vl-panel vl-spaced">
          <ExplainGroup
            title="Key terms in the DCF"
            terms={[
              "fcff",
              "discountRate",
              "terminalGrowth",
              "terminalValue",
              "enterpriseValue",
              "equityValue",
              "dilutedShares",
            ]}
          />
        </div>
      </div>

      {noDcf && company ? (
        <div id="scenarios" className="vl-anchor">
          <span id="sensitivity" />
          <span id="margin-of-safety" />
          <h2 className="vl-h2 vl-h2-sub">
            No scenarios, sensitivity or margin of safety for {company.name}
          </h2>
          <p className="vl-section-lead">
            All three need a DCF value, and Scope shows no fair value for this
            company.{" "}
            <a href={`/company/${company.slug}`}>Read why on its company page</a>.
          </p>
        </div>
      ) : (
        <>
      {/* Scenarios */}
      <div id="scenarios" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">{scenarioTitle}</h2>
        <p className="vl-section-lead">
          Compare three sets of assumptions side by side. Each one runs
          through the same DCF engine.
        </p>

        {isExample && (
          <p className="vl-section-chip">
            <span className="vl-chip">Hypothetical example</span>
          </p>
        )}

        <ScenarioSection
          waiting={scenarioWaiting}
          forms={scenarioForms}
          results={scenarios}
          currency={form.currency}
          onChange={setScenario}
          companyName={company?.scenarios ? company.name : null}
          onReset={() =>
            setScenarioForms(company?.scenarios ?? ILLUSTRATIVE_SCENARIO_FORMS)
          }
        />
      </div>

      {/* Sensitivity */}
      <div id="sensitivity" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">
          Small changes in the discount rate can move the estimate a lot
        </h2>
        <p className="vl-section-lead">
          See how much the estimate moves when the discount rate and terminal
          growth change a little. Small changes can have large effects.
        </p>

        {isExample && (
          <p className="vl-section-chip">
            <span className="vl-chip">Hypothetical example</span>
          </p>
        )}

        <SensitivitySection
          waiting={dcfWaiting}
          currency={form.currency}
          settings={sensSettings}
          build={sensitivity}
          selected={selectedCell}
          onSettings={setSensitivity}
          onSelect={setSelectedCell}
        />
      </div>

      {/* Margin of safety */}
      <div id="margin-of-safety" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">{mosTitle}</h2>
        <p className="vl-section-lead">
          Compare an estimated value per share with the share price you
          entered. It depends entirely on the assumptions behind the estimate.
        </p>

        <MarginOfSafetySection
          form={form}
          choice={mosChoice}
          results={valuations}
          onChoice={setMosChoice}
        />

        <div className="vl-panel vl-spaced">
          <Explain term="marginOfSafety" />
        </div>
      </div>

        </>
      )}

      {/* Summary */}
      <div id="summary" className="vl-anchor">
        <h2 className="vl-h2 vl-h2-sub">
          One place shows everything you entered and everything calculated
        </h2>
        <ValuationSummary
          noDcf={noDcf}
          form={form}
          pe={pe}
          ps={ps}
          dcf={dcf}
          scenarios={scenarios}
          scenarioForms={scenarioForms}
          sensitivity={sensitivity}
          mosChoice={mosChoice}
          mosResults={valuations}
        />
      </div>
    </section>
  );
}