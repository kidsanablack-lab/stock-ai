/* eslint-disable @typescript-eslint/no-explicit-any */
// Company kinds and standard wording.
//
// "standard" and "energy" are built. Banks, insurers, real estate and companies that report in another currency
// (TSMC) do not fit the standard metrics (free cash flow, net debt, operating margin). The generator stops for them with a
// message, and you decide case by case what to show. The kinds are listed here so a flag has a name.
//
// "energy" uses the same page and the same Scope Score cut-offs as "standard" (no change to lib/company-next/types.ts).
// What differs: the page may start its fair value from the average free cash flow of the saved years (dcf.startFcf "avg5y"),
// and the scoring note says that the cut-offs are not adjusted for the commodity price cycle.

export const TEMPLATES = ["standard", "bank", "insurance", "energy", "realEstate", "foreign"] as const;

/** The kinds that the generator can build now. */
export const BUILT_TEMPLATES: readonly string[] = ["standard", "energy"];

export function assertTemplate(slug: string, template: string): void {
  if (!(TEMPLATES as readonly string[]).includes(template)) {
    throw new Error(`${slug}: meta.template "${template}" is not known. Use one of: ${TEMPLATES.join(", ")}.`);
  }
  if (!BUILT_TEMPLATES.includes(template)) {
    throw new Error(
      `${slug}: template "${template}" needs a decision before a page can be built. The standard page uses free cash flow, net debt and operating margin, which do not describe this kind of company well. Decide which measures to show, then add that template.`,
    );
  }
}

// Wording that is the same on every page. A company file can replace any of it by writing the same key.
// {{ }} placeholders are filled like in a content file (co.short is the short company name).
export function defaultSections(): Record<string, any> {
  return {
    signalsToWatch: {
      labels: ["Real data", "Scope’s own thresholds"],
      howToRead:
        "Each track runs from weak (red) to strong (green). The dot is last quarter and the tick is the same quarter a year ago. The red and green zones are Scope’s own thresholds, set around {{co.short}}’s guidance.",
    },
    financialHighlights: {
      labels: ["From {{fy.last}} 10-K"],
      howToRead:
        "The big number is {{fy.last}}. The pill compares it with {{fy.prev}}: green is better, red is worse. The bars show five years and the colored bar is {{fy.last}}.",
    },
    valuation: {
      labels: ["Market data as of {{priceDate}}", "Scope estimate"],
      history: {
        peSubtitle: "Price divided by the last 12 months of earnings, at each fiscal year end, and now",
      },
    },
    profitHistory: {
      labels: ["From 10-K filings"],
      tableTitle: "Every number behind the charts",
      growth: {
        howToRead:
          "Top: average growth per year over four years. Bottom: change from the year before, with one group of bars per year. Bars above the line are growth, bars below are a fall.",
      },
    },
    cashAndReturns: {
      labels: ["From 10-K filings"],
      how: { sharesTitle: "Diluted shares (billions)" },
    },
    strengthsRisks: {
      lead: "What {{co.short}} does well, what could go wrong, and how big each risk is. Every point comes with a number that backs it up.",
      labels: ["Real data", "Scope’s own ratings"],
      strengthsIntro: "What gives {{co.short}} an edge, and the numbers that back it up.",
      risksIntro: "Ranked from highest to lowest. Every rating comes with the reason for it.",
      risksHowToRead:
        "Three filled bars mean High, two mean Medium, one means Low. Ratings are Scope’s own assessment from the evidence shown, not investment advice.",
    },
    moatEcosystem: {
      labels: ["Real data", "Scope’s own ratings"],
      moatTitle: "How wide is the moat",
      moatIntro: "Five possible sources of advantage. A source only scores high if we can show evidence for it. Being famous or large is not enough.",
      moatHowToRead:
        "Each source is scored from 0 to 10. Strong is 8 to 10, Moderate 5 to 7, Weak 0 to 4. The moat score is a weighted average, and the weights are Scope’s own judgement for a {{co.kind}} company. The scores are ratings, not measured figures.",
      loop: { intro: "Each turn makes the next one more likely.", center: "Flywheel", centerSub: "each turn adds revenue" },
      reliance: {
        title: "Who {{co.short}} relies on",
        intro: "Ranked by how hard the group would be to replace. More filled bars mean more reliance.",
        companyName: "{{co.short}}",
        howToRead:
          "Reliance is Scope’s assessment of how hard it would be to replace the group, not a measured figure. Only groups named in company filings or press reports are shown.",
      },
    },
    competitors: {
      labels: [],
      overviewTitle: "Who {{co.short}} competes with",
      compareTitle: "How {{co.short}} compares on results",
      compareHowToRead:
        "Dots to the right are higher values. The label under each line lists every company in rank order, best first. For net debt, lower is better, so rank 1 is the biggest net cash.",
      valuationTitle: "Growth against profitability",
      valuationIntro: "The best place to be is fast growth and a high margin at the same time. Check both together.",
      valuationHowToRead:
        "Each dot is a company. Further right means faster growth, and further up means a higher operating margin. A dot in the top right is both fast and profitable.",
    },
    sourcesMethod: {
      title: "Every number on this page can be traced to a filing, a formula and a score",
      lead: "Where Scope’s data comes from, how each figure is calculated, and how far a score can be trusted.",
      labels: ["Real data", "Scope methodology"],
      traceTitle: "Trace a number",
      traceIntro: "From the filing to the conclusion, for three numbers used across this page.",
      sourcesTitle: "Data sources",
      sourcesIntro: "Where each kind of data comes from, and the documents Scope reads for {{co.short}}.",
      formulasTitle: "How each metric is calculated",
      formulasIntro: "The exact formula behind each metric, and the definition choices that go with it.",
      scoringTitle: "How the Scope Score is built",
      valuationTitle: "How fair value is estimated",
      valuationIntro: "Three reference points, each with its own limit. None of them is a price forecast, and only the cash flow model sets the fair value.",
      freshnessTitle: "Data quality and freshness",
      freshnessIntro: "When a period ended, when it was published and when Scope loaded it are three different dates.",
    },
    closing: {
      title: ["That is one company.", "Here is where to go next."],
      lead: "You have seen what {{co.short}} earns, what protects it and what it costs. Keep building the picture.",
    },
    bottomLine: {
      lead: "Three things to take away from this page before you read the sources.",
    },
  };
}

export const SCORING_NOTE =
  "If an input is missing, its weight is spread over the other inputs in that category, never set to zero. If more than 40% of a category’s weight is missing, the category shows “Not enough data” and the overall score is marked partial. The cut-offs are the same for every company, so a score does not depend on which other companies are on the list.";

/** Added to the scoring note of an "energy" page. */
export const ENERGY_SCORING_NOTE =
  "Scope has not set separate cut-offs for energy companies yet. Profit, margins and growth move with commodity prices, so inputs such as the operating margin range, revenue growth and the valuation against the 5-year average can look better or worse than the underlying business would suggest at a different point of the price cycle.";