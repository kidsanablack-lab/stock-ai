/* =====================================================================
   Portfolio Lab: the quick "health check" on the Allocation tab.

   Everything here comes ONLY from the numbers in the risk analysis:
   names, categories, and percentages the person typed. It does not look
   inside funds and it is not a risk score.

   Concentration strip (wording thresholds, not risk scores):
     red    - one holding is 90% or more, or one category is 90% or more
     yellow - one holding is 50% or more, or one category is 60% or more,
              or a few holdings are much larger than the rest
     green  - none of the above
   The yellow limits are the same ones the "What stands out" notes use.
   ===================================================================== */

import { LARGE_CATEGORY_PERCENT, LARGE_HOLDING_PERCENT } from "./calculations";
import { CATEGORY_BY_ID } from "./categories";
import { formatPercent } from "./currency";
import { UNEVEN_RATIO, type RiskAnalysis } from "./risk";

export const RED_HOLDING_PERCENT = 90;
export const RED_CATEGORY_PERCENT = 90;

export type ConcentrationLevel = "none" | "green" | "yellow" | "red";

export type Concentration = {
  level: ConcentrationLevel;
  label: string;
  text: string;
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function concentrationLevel(analysis: RiskAnalysis): Concentration {
  const top = analysis.topHolding;
  const topCategory = analysis.topCategory;

  if (!top || !topCategory) {
    return {
      level: "none",
      label: "Nothing to check yet",
      text: "Add holdings to see how concentrated the allocation is.",
    };
  }

  const count = analysis.holdings.length;
  const uneven =
    count >= 2 &&
    analysis.effectiveHoldings !== null &&
    analysis.effectiveHoldings / count < UNEVEN_RATIO;

  const isRed =
    top.percent >= RED_HOLDING_PERCENT || topCategory.percent >= RED_CATEGORY_PERCENT;
  const isYellow =
    top.percent >= LARGE_HOLDING_PERCENT ||
    topCategory.percent >= LARGE_CATEGORY_PERCENT ||
    uneven;

  if (!isRed && !isYellow) {
    return {
      level: "green",
      label: "Spread out",
      text: `No holding is ${LARGE_HOLDING_PERCENT}% or more, and no category is ${LARGE_CATEGORY_PERCENT}% or more. This describes the entries you typed, not what is inside any fund.`,
    };
  }

  const reasons: string[] = [];

  if (top.percent >= LARGE_HOLDING_PERCENT) {
    reasons.push(`${top.name} is ${formatPercent(top.percent)} of the portfolio`);
  }

  if (topCategory.percent >= LARGE_CATEGORY_PERCENT) {
    reasons.push(
      `${formatPercent(topCategory.percent)} sits in one category (${CATEGORY_BY_ID[topCategory.category].label})`,
    );
  }

  if (reasons.length === 0) {
    reasons.push("a few holdings are much larger than the rest");
  }

  const isFund = top.category === "equity-etf" || top.category === "bond-etf";
  const fundNote = isFund
    ? " The largest holding is a fund, so what it holds inside matters too, and Portfolio Lab cannot see that."
    : "";

  return {
    level: isRed ? "red" : "yellow",
    label: isRed ? "Concentrated" : "Somewhat concentrated",
    text: `${capitalize(reasons.join(". "))}.${fundNote}`,
  };
}

/* ---------- Two or three short points ---------- */

export type HealthPoint = {
  kind: "strength" | "watch";
  title: string;
  text: string;
};

export function healthCheck(analysis: RiskAnalysis): HealthPoint[] {
  const top = analysis.topHolding;
  const topCategory = analysis.topCategory;

  if (!top || !topCategory) return [];

  const count = analysis.holdings.length;
  const strengths: HealthPoint[] = [];
  const watch: HealthPoint[] = [];

  // How much of the money is allocated
  if (analysis.status === "complete") {
    strengths.push({
      kind: "strength",
      title: "Fully allocated",
      text: "The holdings add up to 100% of the initial investment.",
    });
  } else if (analysis.status === "incomplete") {
    watch.push({
      kind: "watch",
      title: "Not fully allocated",
      text: `${formatPercent(analysis.unallocatedPercent)} of the initial investment is not allocated yet.`,
    });
  } else {
    watch.push({
      kind: "watch",
      title: "Allocated above 100%",
      text: `The holdings add up to ${formatPercent(analysis.totalPercent)}, more than the initial investment.`,
    });
  }

  // Strengths
  if (analysis.categories.length >= 3) {
    strengths.push({
      kind: "strength",
      title: `Spread across ${analysis.categories.length} categories`,
      text: "Different kinds of assets can behave differently from each other.",
    });
  }

  if (count >= 3 && top.percent < LARGE_HOLDING_PERCENT) {
    strengths.push({
      kind: "strength",
      title: "No single holding dominates",
      text: `The largest, ${top.name}, is ${formatPercent(top.percent)}.`,
    });
  }

  if (
    count >= 3 &&
    analysis.effectiveHoldings !== null &&
    analysis.effectiveHoldings / count >= UNEVEN_RATIO
  ) {
    strengths.push({
      kind: "strength",
      title: "The money is spread fairly evenly",
      text: "The holdings are similar in size rather than a few dominating.",
    });
  }

  // Things worth watching
  if (top.percent >= LARGE_HOLDING_PERCENT) {
    watch.push({
      kind: "watch",
      title: `${top.name} is a large share`,
      text: `It is ${formatPercent(top.percent)} of the portfolio, so it weighs heavily on the total.`,
    });
  }

  if (topCategory.percent >= LARGE_CATEGORY_PERCENT) {
    watch.push({
      kind: "watch",
      title: "One category is most of it",
      text: `${CATEGORY_BY_ID[topCategory.category].label} is ${formatPercent(topCategory.percent)}.`,
    });
  }

  if (analysis.cryptoPercent > 0) {
    watch.push({
      kind: "watch",
      title: "Includes cryptocurrency",
      text: `${formatPercent(analysis.cryptoPercent)} is in crypto, which can swing sharply.`,
    });
  }

  if (analysis.fundPercent >= 50) {
    watch.push({
      kind: "watch",
      title: "Mostly in funds",
      text: `${formatPercent(analysis.fundPercent)} is in ETFs. A fund label does not show what is inside, and Portfolio Lab cannot look inside.`,
    });
  }

  if (count <= 2) {
    watch.push({
      kind: "watch",
      title: count === 1 ? "Only one holding" : "Only two holdings",
      text: "With so few holdings, one of them drives most of the result.",
    });
  }

  // First strength, first watch-out, then whatever comes next. At most three.
  return [strengths[0], watch[0], watch[1], strengths[1], strengths[2], watch[2]]
    .filter((point): point is HealthPoint => Boolean(point))
    .slice(0, 3);
}