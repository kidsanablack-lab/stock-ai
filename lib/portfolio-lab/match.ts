/* =====================================================================
   Portfolio Lab: the 5 questions and "templates that match your answers".

   A teaching exercise with simple, visible rules. It is NOT a risk
   assessment and not advice.

   How it works:
   1. Three answers (what you would do after a 20% fall, the fall you could
      accept, and your time frame) become one "comfort with ups and downs"
      number from 0 to 100.
   2. Each template has a share in "stocks and crypto" (the part of a
      portfolio that moves the most). The closer that share is to the
      comfort number, the higher the template scores.
   3. The goal adds a small bonus to the templates built around it.
   4. EXPERIENCE NEVER CHANGES THE SCORE. It only changes how much
      explanation is shown.
   5. "Growth + Bitcoin" is never matched automatically. "Dividend & Income"
      is matched only when the goal is regular income.
   ===================================================================== */

import { TEMPLATES } from "./templates";
import type { CategoryId, PortfolioTemplate } from "./types";

/* ---------- Questions ---------- */

export type GoalId = "steady" | "growth" | "income" | "learn" | "diversify";
export type HorizonId = "under3" | "3to7" | "7to15" | "over15";
export type DropId = "all-safer" | "part-safer" | "hold" | "add";
export type SwingId = "ten" | "twenty" | "thirty";
export type ExperienceId = "new" | "some" | "experienced";

export type Answers = {
  goal: GoalId;
  horizon: HorizonId;
  drop: DropId;
  swing: SwingId;
  experience: ExperienceId;
};

export type AnswerKey = keyof Answers;

export type Question = {
  key: AnswerKey;
  title: string;
  hint?: string;
  options: { id: string; label: string }[];
};

export const QUESTIONS: Question[] = [
  {
    key: "goal",
    title: "What is this portfolio for?",
    options: [
      { id: "steady", label: "Keeping money steady" },
      { id: "growth", label: "Growing it over a long time" },
      { id: "income", label: "Earning regular income" },
      { id: "learn", label: "Learning how portfolios work" },
      { id: "diversify", label: "Understanding diversification" },
    ],
  },
  {
    key: "horizon",
    title: "How long could the money stay invested?",
    options: [
      { id: "under3", label: "Under 3 years" },
      { id: "3to7", label: "3 to 7 years" },
      { id: "7to15", label: "7 to 15 years" },
      { id: "over15", label: "More than 15 years" },
    ],
  },
  {
    key: "drop",
    title: "If the portfolio lost 20% of its value, what would you most likely do?",
    hint: "Pick what you honestly think you would do. There is no wrong answer.",
    options: [
      { id: "all-safer", label: "Move everything to safer assets" },
      { id: "part-safer", label: "Move part of it to safer assets" },
      { id: "hold", label: "Leave it as it is" },
      { id: "add", label: "Add more money" },
    ],
  },
  {
    key: "swing",
    title: "How large a temporary fall could you accept?",
    options: [
      { id: "ten", label: "About 10%" },
      { id: "twenty", label: "About 20%" },
      { id: "thirty", label: "30% or more" },
    ],
  },
  {
    key: "experience",
    title: "How familiar are you with investing?",
    hint: "This changes how much explanation you see. It does not change which examples match.",
    options: [
      { id: "new", label: "New to it" },
      { id: "some", label: "Some experience" },
      { id: "experienced", label: "Experienced" },
    ],
  },
];

export function optionLabel(key: AnswerKey, id: string): string {
  const question = QUESTIONS.find((item) => item.key === key);
  return question?.options.find((option) => option.id === id)?.label ?? id;
}

/** True when every question has a valid answer. */
export function isComplete(answers: Partial<Answers>): answers is Answers {
  return QUESTIONS.every((question) =>
    question.options.some((option) => option.id === answers[question.key]),
  );
}

/* ---------- What each template is made of ---------- */

/** Parts of a portfolio that move the most. */
const STOCKS_CRYPTO: CategoryId[] = [
  "individual-stocks",
  "equity-etf",
  "bitcoin",
  "other-crypto",
];

/** Parts that tend to move less. */
const BONDS_CASH: CategoryId[] = ["bonds", "bond-etf", "cash"];

export type TemplateStats = {
  stocksCrypto: number;
  bondsCash: number;
  other: number;
  holdingCount: number;
  categoryCount: number;
  largest: { name: string; percent: number };
};

export function getTemplateStats(template: PortfolioTemplate): TemplateStats {
  let stocksCrypto = 0;
  let bondsCash = 0;
  let other = 0;

  for (const holding of template.holdings) {
    if (STOCKS_CRYPTO.includes(holding.category)) stocksCrypto += holding.percent;
    else if (BONDS_CASH.includes(holding.category)) bondsCash += holding.percent;
    else other += holding.percent;
  }

  const largest = template.holdings.reduce((best, holding) =>
    holding.percent > best.percent ? holding : best,
  );

  return {
    stocksCrypto,
    bondsCash,
    other,
    holdingCount: template.holdings.length,
    categoryCount: new Set(template.holdings.map((h) => h.category)).size,
    largest: { name: largest.name, percent: largest.percent },
  };
}

/** The four examples shown first. The others sit under "See more". */
export const MAIN_TEMPLATE_IDS = [
  "conservative",
  "balanced",
  "long-term-growth",
  "global-diversification",
];

/* ---------- Scoring ---------- */

const DROP_SCORE: Record<DropId, number> = {
  "all-safer": 10,
  "part-safer": 35,
  hold: 65,
  add: 85,
};

const SWING_SCORE: Record<SwingId, number> = { ten: 15, twenty: 50, thirty: 85 };

const HORIZON_SCORE: Record<HorizonId, number> = {
  under3: 10,
  "3to7": 40,
  "7to15": 70,
  over15: 90,
};

/** Comfort with ups and downs, 0 to 100. Experience is not used. */
export function comfortLevel(answers: Answers): number {
  return Math.round(
    (DROP_SCORE[answers.drop] + SWING_SCORE[answers.swing] + HORIZON_SCORE[answers.horizon]) / 3,
  );
}

const GOAL_PICKS: Record<GoalId, string[]> = {
  steady: ["conservative", "balanced"],
  growth: ["long-term-growth", "global-diversification"],
  income: ["dividend-income", "conservative"],
  learn: ["balanced", "global-diversification"],
  diversify: ["global-diversification", "balanced"],
};

const GOAL_BONUS = [15, 8];

/** Never matched automatically. Still available under "See more". */
const NEVER_MATCHED = ["growth-bitcoin"];

/** A match this close (in points) is described as "close". */
const CLOSE = 15;

/** A third result is shown only if it scores within this of the second. */
const THIRD_PLACE_GAP = 15;

function isEligible(template: PortfolioTemplate, answers: Answers): boolean {
  if (NEVER_MATCHED.includes(template.id)) return false;
  if (template.id === "dividend-income") return answers.goal === "income";
  return true;
}

function comfortBand(comfort: number): string {
  if (comfort < 25) return "low";
  if (comfort < 45) return "low-to-medium";
  if (comfort < 65) return "medium";
  if (comfort < 80) return "medium-to-high";
  return "high";
}

/* ---------- Explaining a match ---------- */

export type MatchResult = {
  template: PortfolioTemplate;
  score: number;
  stats: TemplateStats;
  /** Why this example matches. */
  why: string[];
  /** The downsides of this example for these answers. */
  tradeoffs: string[];
  /** Extra line whose depth depends on experience. null = none. */
  levelNote: string | null;
};

function goalReason(goal: GoalId, stats: TemplateStats): string {
  const chosen = `You chose “${optionLabel("goal", goal)}”.`;

  switch (goal) {
    case "steady":
      return `${chosen} This example holds ${stats.bondsCash}% in bonds and cash, the parts of a portfolio that tend to move less.`;
    case "growth":
      return `${chosen} This example holds ${stats.stocksCrypto}% in stocks and crypto, the part of a portfolio that moves the most in both directions.`;
    case "income":
      return `${chosen} This example holds assets that may pay dividends or interest. Those payments are never guaranteed.`;
    case "learn":
      return `${chosen} It has ${stats.categoryCount} clear parts, which makes it easy to see how each one changes the picture.`;
    default:
      return `${chosen} It spreads money across ${stats.categoryCount} asset types, though only a look inside the funds shows how diversified it really is.`;
  }
}

function levelNote(stats: TemplateStats, experience: ExperienceId): string | null {
  if (experience === "new") {
    const safer =
      stats.bondsCash > 0
        ? ` About $${stats.bondsCash} goes to bonds and cash, which tend to move less.`
        : "";
    const rest = stats.other > 0 ? ` The remaining $${stats.other} goes to other assets.` : "";

    return `In plain words: out of every $100, about $${stats.stocksCrypto} goes to stocks and crypto, which move up and down the most.${safer}${rest}`;
  }

  if (experience === "experienced") {
    return "Technical note: this is a category-level mix. What the funds actually hold, such as duration, credit quality, and country mix, can change the picture, and Portfolio Lab does not look inside them.";
  }

  return null;
}

function explainMatch(
  template: PortfolioTemplate,
  stats: TemplateStats,
  answers: Answers,
  comfort: number,
): Pick<MatchResult, "why" | "tradeoffs" | "levelNote"> {
  const diff = stats.stocksCrypto - comfort;
  const horizonText = optionLabel("horizon", answers.horizon);
  const why: string[] = [];

  if (GOAL_PICKS[answers.goal].includes(template.id)) {
    why.push(goalReason(answers.goal, stats));
  }

  if (Math.abs(diff) <= CLOSE) {
    why.push(
      `Your answers about falls (“${optionLabel("drop", answers.drop)}” and “${optionLabel("swing", answers.swing)}”) and time frame (“${horizonText}”) point to ${comfortBand(comfort)} comfort with ups and downs. This example holds ${stats.stocksCrypto}% in stocks and crypto, which is in the same area.`,
    );
  }

  if ((answers.horizon === "over15" || answers.horizon === "7to15") && stats.stocksCrypto >= 60) {
    why.push(
      `You could leave the money invested for ${horizonText.toLowerCase()}, which gives a stock-heavy mix more time to wait out falls. Recovery is never guaranteed.`,
    );
  }

  if (answers.horizon === "under3" && stats.stocksCrypto <= 30) {
    why.push(
      "With a time frame under 3 years, a mix with less in stocks and crypto has less exposure to large falls.",
    );
  }

  if (why.length === 0) {
    why.push(
      `It is among the closest of the examples to your answers, with ${stats.stocksCrypto}% in stocks and crypto, though the match is loose.`,
    );
  }

  const tradeoffs: string[] = [];

  if (diff > CLOSE) {
    tradeoffs.push(
      `It holds more in stocks and crypto (${stats.stocksCrypto}%) than your answers about falls and time frame point to, so larger falls are possible.`,
    );
  } else if (diff < -CLOSE) {
    tradeoffs.push(
      `It holds less in stocks and crypto (${stats.stocksCrypto}%) than your answers point to, so it has less exposure to growth.`,
    );
  }

  if (answers.horizon === "under3" && stats.stocksCrypto >= 50) {
    tradeoffs.push("With a time frame under 3 years, there may not be time to wait out a fall.");
  }

  tradeoffs.push(...template.risks);

  return {
    why: why.slice(0, 3),
    tradeoffs: tradeoffs.slice(0, 3),
    levelNote: levelNote(stats, answers.experience),
  };
}

/* ---------- The matching itself ---------- */

export function matchTemplates(
  answers: Answers,
  templates: PortfolioTemplate[] = TEMPLATES,
): MatchResult[] {
  const comfort = comfortLevel(answers);

  const scored = templates
    .filter((template) => isEligible(template, answers))
    .map((template, order) => {
      const stats = getTemplateStats(template);
      const pick = GOAL_PICKS[answers.goal].indexOf(template.id);
      const bonus = pick >= 0 ? GOAL_BONUS[pick] : 0;

      return {
        template,
        stats,
        order,
        score: 100 - Math.abs(stats.stocksCrypto - comfort) + bonus,
      };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order);

  const picked = scored.slice(0, 2);
  const third = scored[2];

  if (third && picked[1] && third.score >= picked[1].score - THIRD_PLACE_GAP) {
    picked.push(third);
  }

  return picked.map(({ template, stats, score }) => ({
    template,
    stats,
    score,
    ...explainMatch(template, stats, answers, comfort),
  }));
}