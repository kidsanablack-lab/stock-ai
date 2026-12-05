import { formatCurrency, type DcfResult } from "@/lib/valuation-lab";
import { readNumber, type FormState } from "@/lib/valuation-lab/form";
import { NumberField } from "./Fields";
import {
  IssueList,
  missingNames,
  onlyMissing,
  StatusBadge,
  Waiting,
} from "./ResultBits";

// Simple mode shows one growth rate for years 1–5 and one for years 6–10,
// so it can only be used when the form really has that shape.
export function fitsSimpleMode(form: FormState): boolean {
  const g = form.growthRates;
  return (
    g.length === 10 &&
    g.slice(0, 5).every((rate) => rate === g[0]) &&
    g.slice(5).every((rate) => rate === g[5])
  );
}

interface Props {
  form: FormState;
  result: DcfResult;
  onChange: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onReset: () => void;
}

export default function DcfSimple({ form, result, onChange, onReset }: Props) {
  const setGrowthBlock = (from: number, value: string) =>
    onChange(
      "growthRates",
      form.growthRates.map((rate, i) => (i >= from && i < from + 5 ? value : rate)),
    );

  const money = (value: number) => formatCurrency(value, form.currency);
  const price = readNumber(form.sharePrice);
  const hasPrice = price !== null && Number.isFinite(price) && price > 0;

  let comparison = "";
  if (result.status === "ok" && hasPrice) {
    const value = money(result.valuePerShare);
    const used = money(price);
    comparison =
      value === used
        ? `That is the same as the ${used} share price used.`
        : `That is ${result.valuePerShare > price ? "above" : "below"} the ${used} share price used.`;
  }

  return (
    <div className="vl-dcf-grid">
      <div className="vl-dcf-inputs">
        <header className="vl-panel-head">
          <h3 className="vl-h3">4 assumptions you can change</h3>
        </header>

        <div className="vl-fields">
          <NumberField
            label="Growth, years 1–5"
            suffix="%"
            value={form.growthRates[0] ?? ""}
            onChange={(v) => setGrowthBlock(0, v)}
            hint="How fast the company's cash grows each year at first."
          />
          <NumberField
            label="Growth, years 6–10"
            suffix="%"
            value={form.growthRates[5] ?? ""}
            onChange={(v) => setGrowthBlock(5, v)}
            hint="How fast it grows each year after that."
          />
          <NumberField
            label="Long-term growth"
            suffix="%"
            value={form.terminalGrowth}
            onChange={(v) => onChange("terminalGrowth", v)}
            hint="Yearly growth after year 10. Must be lower than the discount rate."
          />
          <NumberField
            label="Discount rate"
            suffix="%"
            value={form.discountRate}
            onChange={(v) => onChange("discountRate", v)}
            hint="The yearly return you ask for. Higher means a lower value."
          />
        </div>

        <button
          type="button"
          className="vl-btn vl-btn-outline vl-btn-small"
          onClick={onReset}
        >
          Reset to Scope&apos;s base case
        </button>
      </div>

      <div className="vl-ratio vl-dcf-results" aria-live="polite">
        <div className="vl-ratio-band">
          <header className="vl-panel-head">
            <h3 className="vl-h3">Result</h3>
            {!(result.status !== "ok" && onlyMissing(result.issues)) && (
              <StatusBadge status={result.status} />
            )}
          </header>

          {result.status === "ok" && (
            <>
              <p className="vl-headline-label">Estimated value per share</p>
              <p className="vl-headline">{money(result.valuePerShare)}</p>
            </>
          )}
        </div>

        <div className="vl-ratio-body">
          {result.status === "ok" ? (
            <>
              <p className="vl-text">
                With these assumptions, one share is worth about{" "}
                <strong>{money(result.valuePerShare)}</strong>. {comparison}
              </p>
              <p className="vl-hint">
                An estimate, not a price target or advice. Change an assumption
                and the answer changes.
              </p>
              <IssueList issues={result.warnings} />
            </>
          ) : onlyMissing(result.issues) ? (
            <Waiting
              goal="the value"
              needed={missingNames(result.issues)}
              href="#dcf"
            />
          ) : (
            <IssueList issues={result.issues} />
          )}
        </div>
      </div>
    </div>
  );
}