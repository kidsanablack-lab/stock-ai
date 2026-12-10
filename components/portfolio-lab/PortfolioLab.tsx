"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  MAX_INVESTMENT,
  buildChartSegments,
  calculatePortfolio,
  generateObservations,
  parseDecimalInput,
  portfolioMatchesTemplate,
  toHoldings,
} from "@/lib/portfolio-lab/calculations";
import { analyzeRisk, buildRiskNotes } from "@/lib/portfolio-lab/risk";
import {
  DEFAULT_INVESTMENT_INPUT,
  SAMPLE_TEMPLATE_ID,
  draftsFromTemplate,
  labReducer,
  sampleState,
} from "@/lib/portfolio-lab/state";
import { getTemplate } from "@/lib/portfolio-lab/templates";
import { defaultToolInputs, type ToolInputs } from "@/lib/portfolio-lab/toolInputs";
import type { LabState } from "@/lib/portfolio-lab/state";
import type { PortfolioTemplate } from "@/lib/portfolio-lab/types";
import BuilderSection from "./BuilderSection";
import PlannerSection from "./PlannerSection";
import AllocationSection from "./AllocationSection";
import PlansSection from "./PlansSection";
import RebalanceSection from "./RebalanceSection";
import TemplatesSection from "./TemplatesSection";
import WhatIfSection from "./WhatIfSection";
import LearnMore from "./LearnMore";
import "./portfolio-lab-shell.css";
import "./portfolio-lab-views.css";

/* ---------- Tabs ---------- */

type TabId = "build" | "allocation" | "risk-test" | "plan";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "build", label: "Build", icon: "ti-adjustments-horizontal" },
  { id: "allocation", label: "Allocation", icon: "ti-chart-donut-3" },
  { id: "risk-test", label: "Risk test", icon: "ti-flask" },
  { id: "plan", label: "Plan", icon: "ti-calendar-stats" },
];

/** Which tab holds the element with this id (found from the DOM, so it
 *  keeps working when a section is moved to another tab). */
function tabOfId(id: string): TabId | null {
  const panel = document.getElementById(id)?.closest<HTMLElement>("[data-pl-tab]");
  return (panel?.dataset.plTab as TabId | undefined) ?? null;
}

function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (!element) return;

  // A target inside a collapsed "details" cannot be seen until it is open.
  const details = element.closest("details");
  if (details && !details.open) details.open = true;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

export default function PortfolioLab() {
  // The ONLY portfolio state. The page opens with the Balanced sample loaded
  // (fixed ids, so the server and the browser render the same thing).
  const [state, dispatch] = useReducer(labReducer, sampleState);

  // Typed values of the DCA planner, calculator, and rebalancing target.
  // Kept here (not inside each tool) so Saved Plans can save and restore them.
  const [tools, setTools] = useState<ToolInputs>(defaultToolInputs);

  const [tab, setTab] = useState<TabId>("build");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [confirmStart, setConfirmStart] = useState<"sample" | "own" | null>(null);

  const pendingRef = useRef<(() => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const handleFocused = useCallback(() => setFocusId(null), []);

  /* ---------- Moving between tabs and sections ---------- */

  const runPending = useCallback(() => {
    const run = pendingRef.current;
    if (run) {
      pendingRef.current = null;
      run();
    }
  }, []);

  /** Shows a tab, then runs `run` once its panel is visible. */
  const goTo = useCallback(
    (target: TabId, run: () => void) => {
      pendingRef.current = run;
      setTab(target);
      window.requestAnimationFrame(() => window.requestAnimationFrame(runPending));
    },
    [runPending],
  );

  // Runs the waiting action right after a tab change has been drawn.
  useEffect(() => {
    runPending();
  }, [tab, runPending]);

  // Links such as "#tab-plan" or "#portfolio-builder" open the right tab.
  useEffect(() => {
    function apply() {
      const id = window.location.hash.replace(/^#/, "");
      if (!id) return;

      const asTab = TABS.find((item) => `tab-${item.id}` === id);
      if (asTab) {
        setTab(asTab.id);
        return;
      }

      const target = tabOfId(id);
      if (target) goTo(target, () => scrollToId(id));
    }

    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [goTo]);

  function selectTab(id: TabId, moveFocus = false) {
    setTab(id);
    window.history.replaceState(null, "", `#tab-${id}`);
    if (moveFocus) tabRefs.current[id]?.focus();

    // Keep the new panel in view if the page was scrolled past the tab bar.
    const top = document.getElementById("pl-shell-top");
    if (top && top.getBoundingClientRect().top < 0) {
      top.scrollIntoView({ block: "start" });
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = -1;

    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;

    if (next < 0) return;

    event.preventDefault();
    selectTab(TABS[next].id, true);
  }

  /* ---------- Derived data (one calculation feeds the chart, table, and cards) ---------- */

  const investment = useMemo(
    () =>
      parseDecimalInput(state.investmentInput, {
        max: MAX_INVESTMENT,
        label: "Investment amount",
      }),
    [state.investmentInput],
  );

  const parsed = useMemo(() => toHoldings(state.holdings), [state.holdings]);

  const summary = useMemo(
    () => calculatePortfolio(investment.value, parsed.holdings),
    [investment.value, parsed.holdings],
  );

  const segments = useMemo(() => buildChartSegments(summary), [summary]);
  const analysis = useMemo(() => analyzeRisk(summary), [summary]);
  const riskNotes = useMemo(
    () => [...generateObservations(summary), ...buildRiskNotes(analysis)],
    [summary, analysis],
  );

  const loadedTemplate = getTemplate(state.loadedTemplateId);
  const templateModified = loadedTemplate
    ? !portfolioMatchesTemplate(parsed.holdings, loadedTemplate)
    : false;

  // Loading a template only needs a confirmation if it would overwrite
  // holdings the user created or changed.
  const confirmNeeded =
    state.holdings.length > 0 && (!loadedTemplate || templateModified);

  // The sample exactly as the page opened: nothing of the user's to lose.
  const isUntouchedSample =
    state.loadedTemplateId === SAMPLE_TEMPLATE_ID &&
    !templateModified &&
    state.investmentInput === DEFAULT_INVESTMENT_INPUT;

  const hasWork =
    !isUntouchedSample &&
    (state.holdings.length > 0 || state.investmentInput !== DEFAULT_INVESTMENT_INPUT);

  /* ---------- Handlers ---------- */

  function showBuilder(focusTitle = false) {
    goTo("build", () => {
      scrollToId("portfolio-builder");
      if (focusTitle) {
        document.getElementById("pl-builder-title")?.focus({ preventScroll: true });
      }
    });
  }

  function startWith(kind: "sample" | "own") {
    setConfirmStart(null);

    if (kind === "sample") {
      dispatch({ type: "loadSample" });
      setAnnouncement("Loaded the Balanced sample portfolio.");
    } else {
      dispatch({ type: "reset" });
      setAnnouncement("Started an empty portfolio. Add your first holding.");
    }

    showBuilder(true);
  }

  function requestStart(kind: "sample" | "own") {
    if (hasWork) {
      setConfirmStart(kind);
      return;
    }

    startWith(kind);
  }

  function handleUseTemplate(template: PortfolioTemplate) {
    dispatch({
      type: "loadTemplate",
      templateId: template.id,
      holdings: draftsFromTemplate(template),
    });

    setAnnouncement(
      `Loaded the ${template.name} example. Your investment amount was kept.`,
    );

    showBuilder(true);
  }

  function loadSampleHere() {
    dispatch({ type: "loadSample" });
    setAnnouncement("Loaded the Balanced sample portfolio.");
  }

  function openPlans() {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }

  function closePlans() {
    dialogRef.current?.close();
  }

  function handleLoadPlan(nextState: LabState, nextTools: ToolInputs) {
    closePlans();
    dispatch({ type: "replaceAll", state: nextState });
    setTools(nextTools);
    setAnnouncement("Loaded the saved plan.");

    showBuilder();
  }

  function handleEditFromTable(id: string) {
    showBuilder();
    setFocusId(id);
  }

  function handleRemoveFromTable(id: string, name: string) {
    dispatch({ type: "removeHolding", id });
    setAnnouncement(`Removed ${name}.`);
  }

  /* ---------- Render ---------- */

  return (
    <>
      <div className="pl-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Start: the sample is already loaded below. */}
      <section className="pl-shell-start" aria-labelledby="pl-start-title">
        <h2 id="pl-start-title" className="pl-sr-only">
          Start
        </h2>

        <div className="pl-shell-start-actions">
          <button
            type="button"
            className="pl-hero2-btn pl-hero2-btn-primary"
            onClick={() => requestStart("sample")}
          >
            <i className="ti ti-chart-donut-3" aria-hidden="true" />
            Try the sample portfolio
          </button>

          <button
            type="button"
            className="pl-hero2-btn pl-hero2-btn-ghost"
            onClick={() => requestStart("own")}
          >
            <i className="ti ti-pencil-plus" aria-hidden="true" />
            Build my own
          </button>
        </div>

        {confirmStart ? (
          <div className="pl-shell-confirm" role="group" aria-label="Please confirm">
            <p>
              {confirmStart === "sample"
                ? "Replace your holdings and amount with the sample portfolio?"
                : "Clear your holdings and amount and start an empty portfolio?"}{" "}
              Plans you saved are not affected.
            </p>
            <div className="pl-shell-confirm-actions">
              <button
                type="button"
                className="pl-hero2-btn pl-hero2-btn-primary"
                onClick={() => startWith(confirmStart)}
              >
                {confirmStart === "sample" ? "Load the sample" : "Start empty"}
              </button>
              <button
                type="button"
                className="pl-hero2-btn pl-hero2-btn-ghost"
                onClick={() => setConfirmStart(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="pl-shell-start-note">
            A Balanced sample (50% equity ETF, 40% bond ETF, 10% cash) is
            already loaded below. It is a teaching example, and you can change
            every number.
          </p>
        )}
      </section>

      {/* Sticky bar: tabs, save, and the one warning */}
      <div id="pl-shell-top" />
      <div className="pl-shell-bar">
        <div className="pl-shell-bar-row">
          <div className="pl-shell-tabs" role="tablist" aria-label="Portfolio Lab">
            {TABS.map((item, index) => {
              const selected = item.id === tab;

              return (
                <button
                  key={item.id}
                  ref={(element) => {
                    tabRefs.current[item.id] = element;
                  }}
                  id={`pl-tab-${item.id}`}
                  type="button"
                  role="tab"
                  className="pl-shell-tab"
                  aria-selected={selected}
                  aria-controls={`pl-panel-${item.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTab(item.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  <i className={`ti ${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pl-shell-save"
            aria-label="Save plan"
            aria-haspopup="dialog"
            onClick={openPlans}
          >
            <i className="ti ti-device-floppy" aria-hidden="true" />
            <span>Save plan</span>
          </button>
        </div>

        <p className="pl-shell-warn">
          <i className="ti ti-info-circle" aria-hidden="true" />
          <span>
            Educational tool, not investment advice. Examples are hypothetical
            and results are not guaranteed.{" "}
            <a href="#pl-disclaimer">Read more</a>
          </span>
        </p>
      </div>

      {/* Tab 1: Build */}
      <div
        id="pl-panel-build"
        className="pl-shell-panel"
        role="tabpanel"
        aria-labelledby="pl-tab-build"
        data-pl-tab="build"
        hidden={tab !== "build"}
      >
        <BuilderSection
          state={state}
          dispatch={dispatch}
          investmentError={investment.error}
          holdingErrors={parsed.errors}
          summary={summary}
          segments={segments}
          loadedTemplate={loadedTemplate}
          templateModified={templateModified}
          focusId={focusId}
          onFocused={handleFocused}
          onRequestFocus={setFocusId}
          onAnnounce={setAnnouncement}
        />

        <TemplatesSection
          confirmNeeded={confirmNeeded}
          loadedTemplateId={state.loadedTemplateId}
          onUseTemplate={handleUseTemplate}
        />

        <details className="pl-shell-more">
          <summary>
            <span>Compare with a target allocation</span>
            <i className="ti ti-chevron-down" aria-hidden="true" />
          </summary>

          <RebalanceSection
            summary={summary}
            currency={state.currency}
            targetInputs={tools.target}
            onTargetInputsChange={(target) =>
              setTools((current) => ({ ...current, target }))
            }
          />
        </details>

        <LearnMore topicIds={["asset-allocation", "stocks-vs-etfs", "rebalancing"]} />
      </div>

      {/* Tab 2: Allocation */}
      <div
        id="pl-panel-allocation"
        className="pl-shell-panel"
        role="tabpanel"
        aria-labelledby="pl-tab-allocation"
        data-pl-tab="allocation"
        hidden={tab !== "allocation"}
      >
        <AllocationSection
          summary={summary}
          analysis={analysis}
          segments={segments}
          notes={riskNotes}
          currency={state.currency}
          onEdit={handleEditFromTable}
          onRemove={handleRemoveFromTable}
          onLoadSample={loadSampleHere}
        />

        <LearnMore topicIds={["diversification", "concentration-risk"]} />
      </div>

      {/* Tab 3: Risk test (what-if) */}
      <div
        id="pl-panel-risk-test"
        className="pl-shell-panel"
        role="tabpanel"
        aria-labelledby="pl-tab-risk-test"
        data-pl-tab="risk-test"
        hidden={tab !== "risk-test"}
      >
        <WhatIfSection
          summary={summary}
          currency={state.currency}
          onLoadSample={loadSampleHere}
        />

        <LearnMore topicIds={["investment-horizon", "bonds", "bitcoin-crypto"]} />
      </div>

      {/* Tab 4: Plan */}
      <div
        id="pl-panel-plan"
        className="pl-shell-panel"
        role="tabpanel"
        aria-labelledby="pl-tab-plan"
        data-pl-tab="plan"
        hidden={tab !== "plan"}
      >
        <PlannerSection
          currency={state.currency}
          summary={summary}
          inputs={tools.calculator}
          onInputsChange={(calculator) =>
            setTools((current) => ({ ...current, calculator }))
          }
        />

        <LearnMore topicIds={["dollar-cost-averaging", "compounding"]} />
      </div>

      {/* Saved plans. Always mounted, so what it remembers (which plan is
          loaded, unsaved changes) survives closing the panel. */}
      <dialog
        ref={dialogRef}
        className="pl-modal"
        aria-labelledby="pl-plans-title"
        onClick={(event) => {
          // A click on the dark area outside the panel closes it.
          if (event.target === event.currentTarget) closePlans();
        }}
      >
        <div className="pl-modal-inner">
          <button
            type="button"
            className="pl-modal-close"
            onClick={closePlans}
            aria-label="Close saved plans"
          >
            <i className="ti ti-x" aria-hidden="true" />
          </button>

          <PlansSection labState={state} tools={tools} onLoadPlan={handleLoadPlan} />
        </div>
      </dialog>
    </>
  );
}