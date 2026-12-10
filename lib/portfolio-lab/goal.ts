/* =====================================================================
   Portfolio Lab: "Set a goal" calculation.

   Question: how much must be added each month to reach a goal amount
   after a number of years, if the money grows at an ASSUMED return?

   Same conventions as the rest of the planner (see projection.ts):
   • The return is an effective annual rate, turned into a monthly rate
     r = (1 + annualRate)^(1/12) - 1.
   • The starting amount (if any) is invested at month 0.
   • Monthly contributions are added at the END of each month.
   • Fees, taxes, and inflation are NOT modeled. The return is an
     assumption, not a forecast.

   Closed form, with n months, goal G, starting amount P, monthly rate r:
       monthly = (G - P * (1 + r)^n) * r / ((1 + r)^n - 1)      (r != 0)
       monthly = (G - P) / n                                      (r = 0)
   If P * (1 + r)^n is already G or more, the answer is 0.

   The month-by-month schedule from projection.ts is then run with that
   monthly amount, so the chart and the table come from the same engine as
   every other projection. Tests check that it ends at the goal.
   ===================================================================== */

import { MAX_INVESTMENT, parseDecimalInput } from "./calculations";
import {
  MAX_MONTHLY_CONTRIBUTION,
  MAX_YEARS,
  calculateProjection,
  monthlyRateFromAnnual,
  parseProjectionInputs,
  periodsFromYears,
  type ProjectionResult,
} from "./projection";

export type GoalInput = {
  /** The amount to reach. */
  target: number;
  /** Money already invested at the start. 0 if none. */
  initial: number;
  years: number;
  annualReturnPercent: number;
};

export type GoalResult = {
  input: GoalInput;
  periods: number;
  monthlyRate: number;
  /** Amount to add each month. 0 when the starting amount alone gets there. */
  monthly: number;
  alreadyReached: boolean;
  totalContributions: number;
  /** Starting amount plus all monthly contributions. */
  principal: number;
  /** The schedule that ends at (about) the goal. */
  projection: ProjectionResult;
};

export type GoalOutcome =
  | { ok: true; result: GoalResult }
  | { ok: false; error: string };

function fail(error: string): GoalOutcome {
  return { ok: false, error };
}

export function calculateGoal(input: GoalInput): GoalOutcome {
  const { target, initial, years, annualReturnPercent } = input;

  if (![target, initial, years, annualReturnPercent].every(Number.isFinite)) {
    return fail("One of the values is not a valid number.");
  }
  if (target <= 0) return fail("The goal amount must be greater than 0.");
  if (initial < 0) return fail("Amounts cannot be negative.");
  if (annualReturnPercent <= -100) {
    return fail("A return of -100% or lower is not possible for this calculation.");
  }

  const periods = periodsFromYears(years);

  if (periods < 1 || years > MAX_YEARS) {
    return fail(`Duration must be between one month and ${MAX_YEARS} years.`);
  }

  const monthlyRate = monthlyRateFromAnnual(annualReturnPercent);

  if (!Number.isFinite(monthlyRate)) {
    return fail("The return assumption could not be used.");
  }

  const growthFactor = Math.pow(1 + monthlyRate, periods);
  const startingAmountGrown = initial * growthFactor;
  const alreadyReached = startingAmountGrown >= target;

  let monthly = 0;

  if (!alreadyReached) {
    const annuityFactor =
      monthlyRate === 0 ? periods : (growthFactor - 1) / monthlyRate;
    monthly = (target - startingAmountGrown) / annuityFactor;
  }

  if (!Number.isFinite(monthly) || monthly > MAX_MONTHLY_CONTRIBUTION) {
    return fail(
      "The monthly amount is too large to show reliably. Try a smaller goal or a longer time.",
    );
  }

  const outcome = calculateProjection({
    initial,
    monthly,
    years,
    annualReturnPercent,
  });

  if (!outcome.ok) return outcome;

  return {
    ok: true,
    result: {
      input,
      periods,
      monthlyRate,
      monthly,
      alreadyReached,
      totalContributions: monthly * periods,
      principal: initial + monthly * periods,
      projection: outcome.result,
    },
  };
}

/* ---------- Parsing the text the user typed ---------- */

export type RawGoalAmounts = { target: string; initial: string };

export type GoalAmountErrors = Partial<Record<keyof RawGoalAmounts, string>>;

/**
 * The two money fields of the goal view. A blank starting amount counts as 0.
 * Used by the planner and by Saved Plans, so both follow the same rules.
 * A value that is not valid comes back as 0 together with its error.
 */
export function parseGoalAmounts(raw: RawGoalAmounts): {
  target: number;
  initial: number;
  errors: GoalAmountErrors;
} {
  const errors: GoalAmountErrors = {};

  const target = parseDecimalInput(raw.target, {
    max: MAX_INVESTMENT,
    label: "Goal amount",
  });
  if (target.error) errors.target = target.error;
  else if (target.isEmpty) errors.target = "Enter a goal amount.";
  else if (target.value <= 0) errors.target = "Goal amount must be greater than 0.";

  const initial = parseDecimalInput(raw.initial, {
    max: MAX_INVESTMENT,
    label: "Starting amount",
  });
  if (initial.error) errors.initial = initial.error;

  return { target: target.value, initial: initial.value, errors };
}

export type RawGoalInputs = { target: string; initial: string; years: string };

export type GoalFieldErrors = Partial<Record<keyof RawGoalInputs, string>>;

export function parseGoalInputs(raw: RawGoalInputs): {
  input: Omit<GoalInput, "annualReturnPercent"> | null;
  errors: GoalFieldErrors;
} {
  const amounts = parseGoalAmounts(raw);
  const errors: GoalFieldErrors = { ...amounts.errors };

  // Years follow exactly the same rules as the other planner modes.
  const years = parseProjectionInputs({
    initial: "0",
    monthly: "0",
    years: raw.years,
    annualReturn: "0",
  });
  if (years.errors.years) errors.years = years.errors.years;

  if (Object.keys(errors).length > 0 || !years.input) {
    return { input: null, errors };
  }

  return {
    input: {
      target: amounts.target,
      initial: amounts.initial,
      years: years.input.years,
    },
    errors,
  };
}