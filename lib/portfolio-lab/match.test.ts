// Run with:  npx vitest run lib/portfolio-lab/match.test.ts

import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { GLOSSARY } from "./glossary";
import {
  MAIN_TEMPLATE_IDS,
  QUESTIONS,
  comfortLevel,
  getTemplateStats,
  isComplete,
  matchTemplates,
  type Answers,
} from "./match";
import { TEMPLATE_HISTORY } from "./templateHistory";
import { TEMPLATES } from "./templates";

/** Every possible set of answers (5 x 4 x 4 x 3 x 3 = 720). */
function allAnswers(): Answers[] {
  let list: Record<string, string>[] = [{}];

  for (const question of QUESTIONS) {
    list = list.flatMap((base) =>
      question.options.map((option) => ({ ...base, [question.key]: option.id })),
    );
  }

  return list as unknown as Answers[];
}

const CAUTIOUS: Answers = {
  goal: "learn",
  horizon: "under3",
  drop: "all-safer",
  swing: "ten",
  experience: "some",
};

const BOLD: Answers = {
  goal: "learn",
  horizon: "over15",
  drop: "add",
  swing: "thirty",
  experience: "some",
};

function textOf(answers: Answers): string {
  return matchTemplates(answers)
    .flatMap((m) => [...m.why, ...m.tradeoffs, m.levelNote ?? ""])
    .join("\n");
}

describe("the questions", () => {
  it("are the five that were asked for, each with at least two options", () => {
    assert.deepEqual(
      QUESTIONS.map((q) => q.key),
      ["goal", "horizon", "drop", "swing", "experience"],
    );

    for (const question of QUESTIONS) {
      assert.ok(question.options.length >= 2, question.key);
      const ids = question.options.map((o) => o.id);
      assert.equal(new Set(ids).size, ids.length, `${question.key}: duplicate option ids`);
    }
  });

  it("isComplete needs every answer to be a real option", () => {
    assert.equal(isComplete({}), false);
    assert.equal(isComplete({ goal: "steady" }), false);
    assert.equal(isComplete(CAUTIOUS), true);
    assert.equal(isComplete({ ...CAUTIOUS, goal: "nonsense" as never }), false);
  });
});

describe("what each template is made of", () => {
  it("every template splits into three parts that add up to 100", () => {
    for (const template of TEMPLATES) {
      const stats = getTemplateStats(template);
      assert.equal(stats.stocksCrypto + stats.bondsCash + stats.other, 100, template.id);
    }
  });

  it("the four main templates are the ones asked for, in order", () => {
    assert.deepEqual(MAIN_TEMPLATE_IDS, [
      "conservative",
      "balanced",
      "long-term-growth",
      "global-diversification",
    ]);

    for (const id of MAIN_TEMPLATE_IDS) {
      assert.ok(TEMPLATES.some((t) => t.id === id), id);
    }

    const extra = TEMPLATES.filter((t) => !MAIN_TEMPLATE_IDS.includes(t.id)).map((t) => t.id);
    assert.deepEqual(extra, ["dividend-income", "growth-bitcoin"]);
  });
});

describe("matching", () => {
  it("always gives 2 or 3 different templates, best match first", () => {
    for (const answers of allAnswers()) {
      const results = matchTemplates(answers);

      assert.ok(results.length >= 2 && results.length <= 3, JSON.stringify(answers));
      assert.equal(new Set(results.map((r) => r.template.id)).size, results.length);

      for (let i = 1; i < results.length; i += 1) {
        assert.ok(results[i - 1].score >= results[i].score, JSON.stringify(answers));
      }
    }
  });

  it("never matches Growth + Bitcoin by itself", () => {
    for (const answers of allAnswers()) {
      assert.ok(!matchTemplates(answers).some((r) => r.template.id === "growth-bitcoin"));
    }
  });

  it("matches Dividend & Income only when the goal is regular income", () => {
    for (const answers of allAnswers()) {
      const hasIncome = matchTemplates(answers).some((r) => r.template.id === "dividend-income");
      if (answers.goal !== "income") assert.equal(hasIncome, false, JSON.stringify(answers));
    }

    const income = matchTemplates({ ...CAUTIOUS, goal: "income", drop: "hold", swing: "twenty", horizon: "3to7" });
    assert.ok(income.some((r) => r.template.id === "dividend-income"));
  });

  it("experience never changes WHICH templates match, or their order", () => {
    const byOthers = new Map<string, string>();

    for (const answers of allAnswers()) {
      const { experience, ...others } = answers;
      void experience;
      const key = JSON.stringify(others);
      const ids = matchTemplates(answers).map((r) => r.template.id).join(",");

      if (byOthers.has(key)) assert.equal(byOthers.get(key), ids, key);
      else byOthers.set(key, ids);
    }
  });

  it("more cautious answers match a mix with less in stocks and crypto", () => {
    assert.ok(comfortLevel(CAUTIOUS) < comfortLevel(BOLD));

    const cautious = matchTemplates(CAUTIOUS)[0].stats.stocksCrypto;
    const bold = matchTemplates(BOLD)[0].stats.stocksCrypto;
    assert.ok(cautious < bold, `${cautious} vs ${bold}`);
  });

  it("every result has reasons and trade-offs, at most three of each", () => {
    for (const answers of allAnswers()) {
      for (const result of matchTemplates(answers)) {
        assert.ok(result.why.length >= 1 && result.why.length <= 3);
        assert.ok(result.tradeoffs.length >= 1 && result.tradeoffs.length <= 3);
      }
    }
  });
});

describe("experience only changes the explanation", () => {
  it("new: plain words. some: nothing extra. experienced: a technical note", () => {
    const plain = matchTemplates({ ...BOLD, experience: "new" })[0];
    const some = matchTemplates({ ...BOLD, experience: "some" })[0];
    const expert = matchTemplates({ ...BOLD, experience: "experienced" })[0];

    assert.match(plain.levelNote ?? "", /^In plain words/);
    assert.equal(some.levelNote, null);
    assert.match(expert.levelNote ?? "", /^Technical note/);

    // Same reasons and trade-offs for all three.
    assert.deepEqual(plain.why, some.why);
    assert.deepEqual(some.why, expert.why);
    assert.deepEqual(plain.tradeoffs, expert.tradeoffs);
  });
});

describe("wording of everything the matching can say", () => {
  it("no advice, no buy or sell language, no promises", () => {
    const banned = [
      /\b(buy|buys|buying|bought|sell|sells|selling|sold)\b/i,
      /\b(right|suitable|ideal|perfect) for you\b|\bsuits? you\b|\bfits? you\b|\brecommended for you\b/i,
      /\b(you|we|investors|people|everyone|anyone) (should|must|ought to|need to)\b/i,
      /\bwe recommend\b|\bI recommend\b|\bwe suggest\b/i,
      /\bbest (investment|portfolio|choice|allocation|mix|option)\b|\bperfect (portfolio|mix|allocation)\b/i,
      /\bwill (rise|fall|grow|increase|decrease|outperform|earn|return|recover|always|never)\b/i,
      /\bguaranteed (returns?|profits?|growth|income|gains?)\b|\brisk-free\b/i,
    ];

    const seen = new Set<string>();

    for (const answers of allAnswers()) {
      for (const line of textOf(answers).split("\n")) seen.add(line);
    }

    for (const line of seen) {
      for (const pattern of banned) {
        assert.doesNotMatch(line, pattern, line);
      }
    }
  });

  it("the new files avoid 'right for you' style wording", () => {
    const files = [
      "components/portfolio-lab/TemplatesSection.tsx",
      "components/portfolio-lab/Term.tsx",
      "lib/portfolio-lab/match.ts",
      "lib/portfolio-lab/glossary.ts",
    ];

    for (const file of files) {
      const text = readFileSync(path.join(process.cwd(), file), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/(^|\s)\/\/.*$/gm, "$1");

      assert.doesNotMatch(
        text,
        /\b(right|suitable|ideal|perfect) for you\b|\bsuits? you\b|\bfits? you\b|\brecommended for you\b|\bwe recommend\b/i,
        file,
      );
    }

    const section = readFileSync(
      path.join(process.cwd(), "components/portfolio-lab/TemplatesSection.tsx"),
      "utf8",
    );
    assert.match(section, /Templates that match your answers/);
  });
});

describe("past results stay empty until there is a real source", () => {
  it("any entry added later needs a source, a date, and a period", () => {
    for (const [id, entry] of Object.entries(TEMPLATE_HISTORY)) {
      assert.ok(TEMPLATES.some((t) => t.id === id), `${id}: unknown template`);
      assert.ok(entry?.source.trim(), `${id}: source`);
      assert.match(entry?.asOf ?? "", /^\d{4}-\d{2}-\d{2}$/, `${id}: asOf`);
      assert.ok(entry?.period.trim(), `${id}: period`);
    }
  });
});

describe("glossary", () => {
  it("each meaning is one short sentence", () => {
    for (const [id, entry] of Object.entries(GLOSSARY)) {
      assert.ok(entry.meaning.length <= 120, id);
      assert.ok(entry.meaning.endsWith("."), id);
      assert.ok(entry.term.length > 0, id);
    }
  });
});