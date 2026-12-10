// Run with:  npx vitest run lib/portfolio-lab/goal.test.ts

import { describe, it } from "vitest";
import assert from "node:assert/strict";

import { calculateGoal, parseGoalAmounts, parseGoalInputs } from "./goal";
import { futureValueClosedForm } from "./projection";

function goal(target: number, initial: number, years: number, rate: number) {
  const outcome = calculateGoal({ target, initial, years, annualReturnPercent: rate });
  assert.ok(outcome.ok, outcome.ok ? "" : outcome.error);
  return outcome.ok ? outcome.result : (undefined as never);
}

function close(actual: number, expected: number, message?: string) {
  const tolerance = Math.max(1e-6, Math.abs(expected) * 1e-9);
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message ?? ""} ${actual} vs ${expected}`);
}

describe("the monthly amount needed", () => {
  it("at 0% it is simply the goal divided by the number of months", () => {
    const result = goal(100000, 0, 10, 0);
    close(result.monthly, 100000 / 120);
    assert.equal(result.alreadyReached, false);
  });

  it("the example from the brief: $100,000 in 10 years at 3%, 6%, 9%", () => {
    const [low, mid, high] = [3, 6, 9].map((rate) => goal(100000, 0, 10, rate).monthly);

    assert.ok(low > mid && mid > high, "a higher assumed return needs a smaller monthly amount");
    // Sanity range: all between a quarter and the no-growth amount (833.33).
    for (const value of [low, mid, high]) assert.ok(value > 250 && value < 833.34, String(value));
  });

  it("the schedule ends at the goal, for many combinations", () => {
    for (const rate of [-5, 0, 3, 6, 9, 20]) {
      for (const years of [1, 5, 10, 30]) {
        for (const initial of [0, 5000]) {
          const result = goal(100000, initial, years, rate);
          if (result.alreadyReached) continue;

          const last = result.projection.points[result.projection.points.length - 1];
          close(last.balance, 100000, `rate ${rate}, ${years}y, start ${initial}`);
        }
      }
    }
  });

  it("agrees with the closed-form formula used in the projection tests", () => {
    const result = goal(250000, 10000, 20, 6);
    const closedForm = futureValueClosedForm(10000, result.monthly, result.monthlyRate, result.periods);
    close(closedForm, 250000);
  });

  it("money put in plus growth adds up to the goal", () => {
    const result = goal(100000, 2000, 15, 6);
    const last = result.projection.points[result.projection.points.length - 1];

    close(result.principal, 2000 + result.monthly * 180);
    assert.ok(last.balance > result.principal, "growth is positive at 6%");
  });

  it("a negative assumed return needs more than the no-growth amount", () => {
    const result = goal(100000, 0, 10, -5);
    assert.ok(result.monthly > 100000 / 120);
  });

  it("is 0 when the starting amount alone reaches the goal", () => {
    const result = goal(100000, 100000, 5, 3);

    assert.equal(result.alreadyReached, true);
    assert.equal(result.monthly, 0);
    assert.equal(result.totalContributions, 0);
  });

  it("is never negative", () => {
    for (const rate of [0, 6, 30]) {
      assert.ok(goal(1000, 5000, 3, rate).monthly >= 0);
    }
  });
});

describe("goal calculation refuses what it cannot do", () => {
  const base = { target: 100000, initial: 0, years: 10, annualReturnPercent: 6 };

  it("bad numbers", () => {
    for (const change of [
      { target: 0 },
      { target: -5 },
      { target: Number.NaN },
      { initial: -1 },
      { years: 0 },
      { years: 61 },
      { annualReturnPercent: -100 },
    ]) {
      assert.equal(calculateGoal({ ...base, ...change }).ok, false, JSON.stringify(change));
    }
  });

  it("an absurdly large goal over a short time", () => {
    assert.equal(calculateGoal({ ...base, target: 1e12, years: 0.1 }).ok, false);
  });
});

describe("parsing the goal fields", () => {
  it("accepts normal text, with commas", () => {
    const parsed = parseGoalInputs({ target: "100,000", initial: "", years: "10" });

    assert.deepEqual(parsed.errors, {});
    assert.deepEqual(parsed.input, { target: 100000, initial: 0, years: 10 });
  });

  it("explains each problem next to its field", () => {
    const parsed = parseGoalInputs({ target: "", initial: "abc", years: "0" });

    assert.equal(parsed.input, null);
    assert.ok(parsed.errors.target);
    assert.ok(parsed.errors.initial);
    assert.ok(parsed.errors.years);
  });

  it("a goal of 0 is refused", () => {
    assert.ok(parseGoalInputs({ target: "0", initial: "0", years: "5" }).errors.target);
  });
});
describe("the two goal money fields on their own", () => {
  it("accepts normal text, and a blank starting amount counts as 0", () => {
    const parsed = parseGoalAmounts({ target: "100,000", initial: "" });

    assert.deepEqual(parsed.errors, {});
    assert.equal(parsed.target, 100000);
    assert.equal(parsed.initial, 0);
  });

  it("gives each problem its own message, and 0 for what is not valid", () => {
    const parsed = parseGoalAmounts({ target: "abc", initial: "-1" });

    assert.ok(parsed.errors.target);
    assert.ok(parsed.errors.initial);
    assert.equal(parsed.target, 0);
    assert.equal(parsed.initial, 0);
  });

  it("does not look at the years", () => {
    assert.deepEqual(parseGoalAmounts({ target: "5000", initial: "0" }).errors, {});
  });
});
