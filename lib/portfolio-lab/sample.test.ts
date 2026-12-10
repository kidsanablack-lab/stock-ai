// Run with:  npx vitest run lib/portfolio-lab/sample.test.ts

import { describe, it } from "vitest";
import assert from "node:assert/strict";

import {
  calculatePortfolio,
  parseDecimalInput,
  portfolioMatchesTemplate,
  toHoldings,
  MAX_INVESTMENT,
} from "./calculations";
import { buildPlanData } from "./plans";
import {
  DEFAULT_INVESTMENT_INPUT,
  SAMPLE_TEMPLATE_ID,
  initialState,
  labReducer,
  sampleState,
} from "./state";
import { getTemplate } from "./templates";
import { defaultToolInputs } from "./toolInputs";

describe("the sample portfolio the page opens with", () => {
  it("is the Balanced template: 50 / 40 / 10", () => {
    const template = getTemplate(SAMPLE_TEMPLATE_ID);
    assert.ok(template);
    assert.equal(template?.id, "balanced");

    const { holdings, errors } = toHoldings(sampleState.holdings);
    assert.deepEqual(Object.values(errors).filter(Boolean), []);
    assert.deepEqual(
      holdings.map((h) => [h.category, h.percent]),
      [
        ["equity-etf", 50],
        ["bond-etf", 40],
        ["cash", 10],
      ],
    );
    assert.equal(portfolioMatchesTemplate(holdings, template!), true);
  });

  it("is fully allocated and has a chart-ready amount", () => {
    const investment = parseDecimalInput(sampleState.investmentInput, {
      max: MAX_INVESTMENT,
      label: "Investment amount",
    });
    const summary = calculatePortfolio(
      investment.value,
      toHoldings(sampleState.holdings).holdings,
    );

    assert.equal(summary.status, "complete");
    assert.equal(summary.investment, 10000);
    assert.equal(sampleState.currency, "USD");
    assert.equal(sampleState.loadedTemplateId, SAMPLE_TEMPLATE_ID);
  });

  it("uses fixed, unique ids, so the server and the browser render the same page", () => {
    const ids = sampleState.holdings.map((h) => h.id);
    assert.deepEqual(ids, ["sample-1", "sample-2", "sample-3"]);
    assert.equal(new Set(ids).size, ids.length);
  });
});

describe("starting from the sample or from scratch", () => {
  it("loadSample replaces whatever is there with the sample", () => {
    const edited = {
      ...sampleState,
      investmentInput: "999",
      holdings: sampleState.holdings.slice(0, 1),
      loadedTemplateId: null,
    };

    assert.deepEqual(labReducer(edited, { type: "loadSample" }), sampleState);
  });

  it("reset starts an empty portfolio ('Build my own')", () => {
    const next = labReducer(sampleState, { type: "reset" });

    assert.deepEqual(next, initialState);
    assert.equal(next.holdings.length, 0);
    assert.equal(next.investmentInput, DEFAULT_INVESTMENT_INPUT);
  });

  it("the sample can be saved as a plan with the default tools", () => {
    const result = buildPlanData(sampleState, defaultToolInputs());

    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.data.currency, "USD");
      assert.equal(result.data.holdings.length, 3);
      assert.equal("savedCurrency" in result.data, false);
    }
  });
});