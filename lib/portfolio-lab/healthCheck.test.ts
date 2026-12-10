// Run with:  npx vitest run lib/portfolio-lab/healthCheck.test.ts

import { describe, it } from "vitest";
import assert from "node:assert/strict";

import { calculatePortfolio, toHoldings } from "./calculations";
import {
  concentrationLevel,
  healthCheck,
  type ConcentrationLevel,
} from "./healthCheck";
import { analyzeRisk } from "./risk";
import { sampleState } from "./state";
import { TEMPLATES } from "./templates";
import type { CategoryId, HoldingDraft } from "./types";

function analysisFor(drafts: { name: string; category: CategoryId; percent: number }[]) {
  const holdings: HoldingDraft[] = drafts.map((draft, index) => ({
    id: `h${index}`,
    name: draft.name,
    category: draft.category,
    percentInput: String(draft.percent),
  }));

  return analyzeRisk(calculatePortfolio(10000, toHoldings(holdings).holdings));
}

function templateAnalysis(id: string) {
  const template = TEMPLATES.find((t) => t.id === id);
  assert.ok(template, id);
  return analysisFor(template!.holdings);
}

describe("concentration strip", () => {
  it("each example portfolio gets the level its numbers call for", () => {
    const expected: Record<string, ConcentrationLevel> = {
      conservative: "yellow", // 50% in one holding
      balanced: "yellow", // 50% in one holding
      "long-term-growth": "yellow", // 80% in one holding
      "dividend-income": "green", // 40 / 40 / 20
      "global-diversification": "yellow", // 70% in one holding
      "growth-bitcoin": "yellow", // 70% in one holding
    };

    for (const template of TEMPLATES) {
      assert.equal(
        concentrationLevel(templateAnalysis(template.id)).level,
        expected[template.id],
        template.id,
      );
    }
  });

  it("green: five holdings in different categories, none large", () => {
    const result = concentrationLevel(
      analysisFor([
        { name: "A", category: "individual-stocks", percent: 25 },
        { name: "B", category: "bonds", percent: 25 },
        { name: "C", category: "gold", percent: 20 },
        { name: "D", category: "real-estate", percent: 15 },
        { name: "E", category: "cash", percent: 15 },
      ]),
    );

    assert.equal(result.level, "green");
  });

  it("yellow when a few holdings are much larger than the rest", () => {
    const result = concentrationLevel(
      analysisFor([
        { name: "A", category: "individual-stocks", percent: 45 },
        { name: "B", category: "bonds", percent: 45 },
        { name: "C", category: "gold", percent: 5 },
        { name: "D", category: "cash", percent: 5 },
      ]),
    );

    assert.equal(result.level, "yellow");
    assert.match(result.text, /much larger/);
  });

  it("red for one holding, or when one category is 90% or more", () => {
    assert.equal(
      concentrationLevel(analysisFor([{ name: "Only", category: "gold", percent: 100 }])).level,
      "red",
    );

    const fourFunds = analysisFor(
      [1, 2, 3, 4].map((n) => ({ name: `Fund ${n}`, category: "equity-etf" as const, percent: 25 })),
    );
    assert.equal(concentrationLevel(fourFunds).level, "red");
  });

  it("says 'none' for an empty portfolio", () => {
    assert.equal(concentrationLevel(analysisFor([])).level, "none");
  });

  it("mentions funds when the largest holding is a fund", () => {
    const text = concentrationLevel(templateAnalysis("balanced")).text;
    assert.match(text, /fund/i);
  });
});

describe("health check points", () => {
  it("the sample portfolio: one strength, then two things worth watching", () => {
    const analysis = analyzeRisk(
      calculatePortfolio(10000, toHoldings(sampleState.holdings).holdings),
    );
    const points = healthCheck(analysis);

    assert.deepEqual(points.map((p) => p.kind), ["strength", "watch", "watch"]);
    assert.equal(points[0].title, "Fully allocated");
    assert.match(points[1].title, /Equity ETF is a large share/);
    assert.equal(points[2].title, "Mostly in funds");
  });

  it("gives nothing for an empty portfolio, and never more than three points", () => {
    assert.deepEqual(healthCheck(analysisFor([])), []);

    for (const template of TEMPLATES) {
      const points = healthCheck(templateAnalysis(template.id));
      assert.ok(points.length >= 1 && points.length <= 3, template.id);
    }
  });

  it("a portfolio that is not fully allocated says so first", () => {
    const points = healthCheck(
      analysisFor([
        { name: "A", category: "equity-etf", percent: 30 },
        { name: "B", category: "bond-etf", percent: 30 },
      ]),
    );

    assert.equal(points[0].kind, "watch");
    assert.equal(points[0].title, "Not fully allocated");
  });

  it("every point has a title and a sentence", () => {
    for (const template of TEMPLATES) {
      for (const point of healthCheck(templateAnalysis(template.id))) {
        assert.ok(point.title.trim().length > 0);
        assert.ok(point.text.trim().endsWith("."), point.text);
      }
    }
  });
});

describe("wording", () => {
  it("no advice, no buy or sell language, no promises", () => {
    const banned = [
      /\b(buy|buys|buying|bought|sell|sells|selling|sold)\b/i,
      /\b(right|suitable|ideal|perfect) for you\b|\bsuits? you\b|\bfits? you\b/i,
      /\b(you|we|investors|people|everyone|anyone) (should|must|ought to|need to)\b/i,
      /\bwe recommend\b|\bI recommend\b/i,
      /\bwill (rise|fall|grow|increase|decrease|outperform|earn|return|recover|always|never)\b/i,
      /\bguaranteed (returns?|profits?|growth|income|gains?)\b|\brisk-free\b/i,
    ];

    const lines: string[] = [];

    for (const template of TEMPLATES) {
      const analysis = templateAnalysis(template.id);
      lines.push(concentrationLevel(analysis).text, concentrationLevel(analysis).label);
      for (const point of healthCheck(analysis)) lines.push(point.title, point.text);
    }

    for (const line of lines) {
      for (const pattern of banned) assert.doesNotMatch(line, pattern, line);
    }
  });
});