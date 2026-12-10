"use client";

import { Fragment, useMemo, useState } from "react";
import {
  CATEGORY_BY_ID,
  UNALLOCATED_COLOR,
} from "@/lib/portfolio-lab/categories";
import { formatPercent, formatSignedPercent } from "@/lib/portfolio-lab/currency";
import type { GlossaryId } from "@/lib/portfolio-lab/glossary";
import {
  MAIN_TEMPLATE_IDS,
  QUESTIONS,
  getTemplateStats,
  isComplete,
  matchTemplates,
  type Answers,
  type MatchResult,
} from "@/lib/portfolio-lab/match";
import { getTemplateHistory } from "@/lib/portfolio-lab/templateHistory";
import { TEMPLATES } from "@/lib/portfolio-lab/templates";
import type { PortfolioTemplate } from "@/lib/portfolio-lab/types";
import Term from "./Term";
import "./portfolio-lab-templates.css";

type TemplatesSectionProps = {
  /** True when loading a template would overwrite the user's own edits. */
  confirmNeeded: boolean;
  loadedTemplateId: string | null;
  onUseTemplate: (template: PortfolioTemplate) => void;
};

const MAIN_TEMPLATES = TEMPLATES.filter((t) => MAIN_TEMPLATE_IDS.includes(t.id));
const EXTRA_TEMPLATES = TEMPLATES.filter((t) => !MAIN_TEMPLATE_IDS.includes(t.id));

const MAX_COMPARE = 3;
const NOT_YET = "Not available yet";

/* ---------- Small pieces ---------- */

const HARD_WORDS: Record<string, GlossaryId> = {
  ETF: "etf",
  Equity: "equity",
  Bond: "bond",
};

/** A holding name where the hard words have a tooltip. */
function HoldingName({ name }: { name: string }) {
  return (
    <>
      {name.split(/\b(ETF|Equity|Bond)\b/).map((part, index) =>
        HARD_WORDS[part] ? (
          <Term key={index} id={HARD_WORDS[part]}>
            {part}
          </Term>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Small ring of the template's mix. The list next to it is the readable version. */
function MiniDonut({ template }: { template: PortfolioTemplate }) {
  const arcs = template.holdings.reduce<
    { key: string; percent: number; start: number; color: string }[]
  >((list, holding, index) => {
    const last = list[list.length - 1];

    list.push({
      key: `${holding.name}-${index}`,
      percent: holding.percent,
      start: last ? last.start + last.percent : 0,
      color: CATEGORY_BY_ID[holding.category].color,
    });

    return list;
  }, []);

  return (
    <svg
      viewBox="0 0 42 42"
      className="pl-tp3-donut"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="21"
        cy="21"
        r="15.9155"
        fill="none"
        stroke={UNALLOCATED_COLOR}
        strokeWidth="7"
      />
      {arcs.map((arc) => (
        <circle
          key={arc.key}
          cx="21"
          cy="21"
          r="15.9155"
          fill="none"
          stroke={arc.color}
          strokeWidth="7"
          strokeDasharray={`${arc.percent} ${100 - arc.percent}`}
          strokeDashoffset={25 - arc.start}
        />
      ))}
    </svg>
  );
}

/** Layout for past results. Shows "Not available yet" until real data is added. */
function PastResults({ template }: { template: PortfolioTemplate }) {
  const history = getTemplateHistory(template.id);

  const recovery = history
    ? history.recoveryMonths === null
      ? "Not recovered yet"
      : `${history.recoveryMonths} months`
    : NOT_YET;

  return (
    <div className="pl-tp3-past">
      <h4>Past results</h4>

      <div className="pl-tp3-past-grid">
        <div className="pl-tp3-past-box pl-tp3-past-chart">
          <span>Chart over time</span>
          <p>{history ? "Chart not built yet" : NOT_YET}</p>
        </div>

        <div className="pl-tp3-past-box">
          <span>
            Largest fall (<Term id="drawdown">max drawdown</Term>)
          </span>
          <p>{history ? formatPercent(history.maxDrawdownPercent) : NOT_YET}</p>
        </div>

        <div className="pl-tp3-past-box">
          <span>
            <Term id="recovery">Time to recover</Term>
          </span>
          <p>{recovery}</p>
        </div>

        <div className="pl-tp3-past-box">
          <span>Best year</span>
          <p>
            {history
              ? `${history.bestYear.year}: ${formatSignedPercent(history.bestYear.percent)}`
              : NOT_YET}
          </p>
        </div>

        <div className="pl-tp3-past-box">
          <span>Worst year</span>
          <p>
            {history
              ? `${history.worstYear.year}: ${formatSignedPercent(history.worstYear.percent)}`
              : NOT_YET}
          </p>
        </div>
      </div>

      <p className="pl-tp3-past-note">
        {history
          ? `Source: ${history.source}, checked ${history.asOf}, covering ${history.period}.`
          : "Portfolio Lab shows no past-result numbers until verified, sourced data is added."}
      </p>
    </div>
  );
}

/* ---------- One template card ---------- */

type CardProps = {
  template: PortfolioTemplate;
  isLoaded: boolean;
  isPending: boolean;
  compareChecked: boolean;
  compareFull: boolean;
  onUse: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  onToggleCompare: () => void;
  /** Set when the card is shown as a match for the person's answers. */
  match?: MatchResult;
};

function TemplateCard({
  template,
  isLoaded,
  isPending,
  compareChecked,
  compareFull,
  onUse,
  onConfirm,
  onCancel,
  onToggleCompare,
  match,
}: CardProps) {
  const stats = getTemplateStats(template);

  return (
    <article className="pl-tpl2-card">
      <header className="pl-tpl2-band">
        <div className="pl-tpl2-band-top">
          <h3 className="pl-tpl2-name">{template.name}</h3>
          {isLoaded && <span className="pl-tpl2-badge">In the builder</span>}
        </div>

        <p className="pl-tpl2-desc">{template.description}</p>
      </header>

      <div className="pl-tpl2-body">
        {/* First layer: picture, one key number, one main risk */}
        <div className="pl-tp3-visual">
          <MiniDonut template={template} />

          <ul
            className="pl-tpl2-list pl-tp3-legend"
            aria-label={`${template.name} allocation`}
          >
            {template.holdings.map((holding, index) => (
              <li key={`${holding.name}-${index}`}>
                <span
                  className="pl-tpl2-swatch"
                  style={{ background: CATEGORY_BY_ID[holding.category].color }}
                  aria-hidden="true"
                />
                <span className="pl-tpl2-hname">
                  <HoldingName name={holding.name} />
                </span>
                <span className="pl-tpl2-pct">{holding.percent}%</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="pl-tp3-key">
          <strong>{stats.stocksCrypto}%</strong>
          in stocks and crypto
        </p>

        {match ? (
          <div className="pl-tp3-match">
            <div>
              <h4 className="pl-tp3-sub">Why it matches</h4>
              <ul className="pl-tp3-points">
                {match.why.map((text) => (
                  <li key={text}>
                    <i className="ti ti-circle-check" aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="pl-tp3-sub">Trade-offs</h4>
              <ul className="pl-tp3-points is-caution">
                {match.tradeoffs.map((text) => (
                  <li key={text}>
                    <i className="ti ti-alert-circle" aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            {match.levelNote && <p className="pl-tp3-level">{match.levelNote}</p>}
          </div>
        ) : (
          <p className="pl-tp3-risk">
            <span>Main risk</span>
            {template.risks[0]}
          </p>
        )}

        {/* Second layer */}
        <details className="pl-tpl2-details">
          <summary>
            See details
            <i className="ti ti-chevron-down" aria-hidden="true" />
          </summary>

          <p>{template.objective}</p>
          <p>{template.idea}</p>

          <h4>Main risks and limitations</h4>
          <ul>
            {template.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>

          <p className="pl-tpl2-context">{template.context}</p>

          <PastResults template={template} />
        </details>

        {isPending ? (
          <div
            className="pl-tpl2-confirm"
            role="group"
            aria-label="Confirm replacing your portfolio"
          >
            <p>
              Replace your current holdings with this example? Your investment
              amount stays the same.
            </p>
            <div className="pl-tpl2-confirm-actions">
              <button
                type="button"
                className="pl-tpl2-btn pl-tpl2-btn-solid"
                onClick={onConfirm}
              >
                Replace holdings
              </button>
              <button type="button" className="pl-tpl2-btn" onClick={onCancel}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="pl-tp3-actions">
            <button
              type="button"
              className="pl-tpl2-btn pl-tpl2-use"
              onClick={onUse}
              aria-label={`Use this template: ${template.name}`}
            >
              Use this template
              <i className="ti ti-arrow-right" aria-hidden="true" />
            </button>

            <label className="pl-tp3-compare-check">
              <input
                type="checkbox"
                checked={compareChecked}
                disabled={!compareChecked && compareFull}
                onChange={onToggleCompare}
              />
              <span>Compare {template.name}</span>
            </label>
          </div>
        )}
      </div>
    </article>
  );
}

/* ---------- Side-by-side table ---------- */

function CompareTable({
  templates,
  onUse,
  onClear,
}: {
  templates: PortfolioTemplate[];
  onUse: (template: PortfolioTemplate) => void;
  onClear: () => void;
}) {
  const rows: {
    label: string;
    hint?: string;
    cell: (template: PortfolioTemplate) => { text: string; empty?: boolean };
  }[] = [
    {
      label: "In stocks and crypto",
      cell: (t) => ({ text: `${getTemplateStats(t).stocksCrypto}%` }),
    },
    {
      label: "In bonds and cash",
      cell: (t) => ({ text: `${getTemplateStats(t).bondsCash}%` }),
    },
    {
      label: "In other assets",
      cell: (t) => ({ text: `${getTemplateStats(t).other}%` }),
    },
    {
      label: "Largest holding",
      cell: (t) => {
        const { largest } = getTemplateStats(t);
        return { text: `${largest.name}, ${largest.percent}%` };
      },
    },
    { label: "Main risk", cell: (t) => ({ text: t.risks[0] }) },
    {
      label: "Largest fall (max drawdown)",
      hint: "The biggest fall from a high point to a later low point.",
      cell: (t) => {
        const history = getTemplateHistory(t.id);
        return history
          ? { text: formatPercent(history.maxDrawdownPercent) }
          : { text: NOT_YET, empty: true };
      },
    },
    {
      label: "Time to recover",
      hint: "How long it took to climb back to the earlier high point.",
      cell: (t) => {
        const history = getTemplateHistory(t.id);
        if (!history) return { text: NOT_YET, empty: true };
        return {
          text:
            history.recoveryMonths === null
              ? "Not recovered yet"
              : `${history.recoveryMonths} months`,
        };
      },
    },
    {
      label: "Best and worst year",
      cell: (t) => {
        const history = getTemplateHistory(t.id);
        return history
          ? {
              text: `${history.bestYear.year}: ${formatSignedPercent(history.bestYear.percent)} / ${history.worstYear.year}: ${formatSignedPercent(history.worstYear.percent)}`,
            }
          : { text: NOT_YET, empty: true };
      },
    },
  ];

  return (
    <div className="pl-tp3-compare" id="pl-compare">
      <div className="pl-tp3-compare-head">
        <h3 className="pl-tp3-h3">Compare examples</h3>
        <button type="button" className="pl-tpl2-btn" onClick={onClear}>
          Clear comparison
        </button>
      </div>

      <div
        className="pl-tp3-table-wrap"
        role="region"
        aria-label="Comparison table. Scrolls sideways on small screens."
        tabIndex={0}
      >
        <table className="pl-tp3-table">
          <caption className="pl-sr-only">
            Side-by-side comparison of the selected examples
          </caption>

          <thead>
            <tr>
              <th scope="col">
                <span className="pl-sr-only">Measure</span>
              </th>
              {templates.map((template) => (
                <th key={template.id} scope="col">
                  {template.name}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">
                  {row.label}
                  {row.hint && <small>{row.hint}</small>}
                </th>
                {templates.map((template) => {
                  const cell = row.cell(template);
                  return (
                    <td key={template.id} className={cell.empty ? "is-empty" : undefined}>
                      {cell.text}
                    </td>
                  );
                })}
              </tr>
            ))}

            <tr>
              <th scope="row">
                <span className="pl-sr-only">Use an example</span>
              </th>
              {templates.map((template) => (
                <td key={template.id}>
                  <button
                    type="button"
                    className="pl-tpl2-btn pl-tpl2-btn-solid"
                    onClick={() => onUse(template)}
                    aria-label={`Use this template: ${template.name}`}
                  >
                    Use this template
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Section ---------- */

export default function TemplatesSection({
  confirmNeeded,
  loadedTemplateId,
  onUseTemplate,
}: TemplatesSectionProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const [showMore, setShowMore] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const complete = isComplete(answers);
  const answeredCount = QUESTIONS.filter((q) => answers[q.key]).length;

  const matches = useMemo(
    () => (isComplete(answers) ? matchTemplates(answers) : []),
    [answers],
  );

  const compareTemplates = compareIds
    .map((id) => TEMPLATES.find((t) => t.id === id))
    .filter((t): t is PortfolioTemplate => Boolean(t));

  const pendingCompare =
    compareTemplates.find((t) => pendingKey === `compare-${t.id}`) ?? null;

  function setAnswer(key: keyof Answers, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }) as Partial<Answers>);
  }

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      return current.length >= MAX_COMPARE ? current : [...current, id];
    });
  }

  function handleUse(template: PortfolioTemplate, key: string) {
    if (confirmNeeded) {
      setPendingKey(key);
      return;
    }

    onUseTemplate(template);
  }

  function handleConfirm(template: PortfolioTemplate) {
    setPendingKey(null);
    onUseTemplate(template);
  }

  function renderCard(template: PortfolioTemplate, scope: string, match?: MatchResult) {
    const key = `${scope}-${template.id}`;

    return (
      <TemplateCard
        key={key}
        template={template}
        match={match}
        isLoaded={loadedTemplateId === template.id}
        isPending={pendingKey === key}
        compareChecked={compareIds.includes(template.id)}
        compareFull={compareIds.length >= MAX_COMPARE}
        onUse={() => handleUse(template, key)}
        onConfirm={() => handleConfirm(template)}
        onCancel={() => setPendingKey(null)}
        onToggleCompare={() => toggleCompare(template.id)}
      />
    );
  }

  return (
    <section
      id="portfolio-templates"
      className="pl-section pl-tpl2"
      aria-labelledby="pl-templates-title"
    >
      <h2 id="pl-templates-title" className="pl-tpl2-title">
        Example portfolios
      </h2>
      <p className="pl-tpl2-lead">
        Each example shows one way of splitting money across asset types, and
        what that split can and cannot tell you. They are teaching examples, not
        recommendations, and none is the best choice for everyone.
      </p>

      {/* Five questions */}
      <div className="pl-tp3-quiz">
        <h3 className="pl-tp3-h3">Find examples that match your answers</h3>
        <p className="pl-tp3-quiz-lead">
          Five short questions. This is a teaching exercise, not a risk
          assessment, and your answers are not saved.
        </p>

        {!quizOpen ? (
          <button
            type="button"
            className="pl-tpl2-btn pl-tpl2-btn-solid"
            onClick={() => setQuizOpen(true)}
          >
            Answer 5 questions
            <i className="ti ti-arrow-right" aria-hidden="true" />
          </button>
        ) : (
          <>
            <p className="pl-tp3-progress" role="status">
              {answeredCount} of {QUESTIONS.length} answered
            </p>

            {QUESTIONS.map((question, index) => (
              <fieldset key={question.key} className="pl-tp3-q">
                <legend>
                  <span className="pl-tp3-qnum" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span>{question.title}</span>
                </legend>

                {question.hint && <p className="pl-tp3-hint">{question.hint}</p>}

                <div className="pl-tp3-options">
                  {question.options.map((option) => (
                    <label key={option.id} className="pl-tp3-opt">
                      <input
                        type="radio"
                        name={`pl-q-${question.key}`}
                        value={option.id}
                        checked={answers[question.key] === option.id}
                        onChange={() => setAnswer(question.key, option.id)}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}

            <div className="pl-tp3-quiz-actions">
              <button
                type="button"
                className="pl-tpl2-btn"
                onClick={() => setAnswers({})}
                disabled={answeredCount === 0}
              >
                Clear my answers
              </button>
              <button
                type="button"
                className="pl-tpl2-btn"
                onClick={() => {
                  setQuizOpen(false);
                  setAnswers({});
                }}
              >
                Close the questions
              </button>
            </div>
          </>
        )}
      </div>

      {/* Results */}
      {complete && (
        <section className="pl-tp3-results" aria-labelledby="pl-tp3-results-title">
          <h3 id="pl-tp3-results-title" className="pl-tp3-h3">
            Templates that match your answers
          </h3>
          <p className="pl-tp3-note" role="status">
            {matches.length} examples sit closest to your answers. Matching uses
            your goal, time frame, and comfort with falls. Experience only
            changes how much explanation you see.
          </p>

          <div className="pl-tpl2-grid">
            {matches.map((match) => renderCard(match.template, "match", match))}
          </div>

          <details className="pl-tp3-how">
            <summary>
              How the matching works
              <i className="ti ti-chevron-down" aria-hidden="true" />
            </summary>

            <ol>
              <li>
                Your answers about a 20% fall, the fall you could accept, and
                your <Term id="timeframe">time frame</Term> are combined into
                one number for comfort with ups and downs, from 0 to 100.
              </li>
              <li>
                Each example has a share in stocks and crypto, the parts of a
                portfolio that move the most. The closer that share is to your
                number, the better the match.
              </li>
              <li>Your goal adds a small bonus to the examples built around it.</li>
              <li>
                Experience never changes which examples match. It only changes
                the explanation.
              </li>
              <li>
                Growth + Bitcoin is never matched automatically.
                Dividend &amp; Income is matched only when the goal is regular
                income.
              </li>
            </ol>

            <p>
              These are simple rules for teaching. They know nothing about your
              money, taxes, or situation.
            </p>
          </details>
        </section>
      )}

      {/* All examples */}
      <h3 className="pl-tp3-h3 pl-tp3-grid-head">All examples</h3>

      <div className="pl-tpl2-grid">
        {MAIN_TEMPLATES.map((template) => renderCard(template, "all"))}
      </div>

      {EXTRA_TEMPLATES.length > 0 && (
        <>
          <div className="pl-tp3-more">
            <button
              type="button"
              className="pl-tpl2-btn"
              aria-expanded={showMore}
              aria-controls="pl-tp3-extra"
              onClick={() => setShowMore((open) => !open)}
            >
              {showMore
                ? "Show fewer examples"
                : `See more examples (${EXTRA_TEMPLATES.length})`}
              <i
                className={`ti ${showMore ? "ti-chevron-up" : "ti-chevron-down"}`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div id="pl-tp3-extra" className="pl-tp3-extra" hidden={!showMore}>
            <div className="pl-tpl2-grid">
              {EXTRA_TEMPLATES.map((template) => renderCard(template, "all"))}
            </div>
          </div>
        </>
      )}

      {compareIds.length > 0 && compareIds.length < 2 && (
        <p className="pl-tp3-status" role="status">
          1 example selected for comparison. Pick one more to compare.
        </p>
      )}

      {compareIds.length >= 2 && (
        <>
          <p className="pl-tp3-status" role="status">
            {compareIds.length} examples selected.{" "}
            <a href="#pl-compare">Go to the comparison</a>
          </p>

          <CompareTable
            templates={compareTemplates}
            onUse={(template) => handleUse(template, `compare-${template.id}`)}
            onClear={() => setCompareIds([])}
          />

          {pendingCompare && (
            <div
              className="pl-tpl2-confirm"
              role="group"
              aria-label="Confirm replacing your portfolio"
            >
              <p>
                Replace your current holdings with the {pendingCompare.name}{" "}
                example? Your investment amount stays the same.
              </p>
              <div className="pl-tpl2-confirm-actions">
                <button
                  type="button"
                  className="pl-tpl2-btn pl-tpl2-btn-solid"
                  onClick={() => handleConfirm(pendingCompare)}
                >
                  Replace holdings
                </button>
                <button
                  type="button"
                  className="pl-tpl2-btn"
                  onClick={() => setPendingKey(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}