import { impliedGrowthPct } from "@/lib/company-data/dcf";
import { formatCurrency } from "@/lib/valuation-lab";
import { readNumber, readPercent, type FormState } from "@/lib/valuation-lab/form";

// Reverse DCF: which yearly growth in years 1–5 makes the DCF equal the share price?
// Years 6–10, long-term growth and discount rate are the ones in the DCF inputs.
// Render it only when the main DCF calculates, so those inputs are already valid.

interface Props {
  form: FormState;
  /** Past free cash flow growth of the picked company, if its page has one. */
  past: { value: number; label: string } | null;
  /** True when a company is picked, so its page may show a different figure. */
  fromCompany: boolean;
}

const number = (value: number | null): value is number =>
  value !== null && Number.isFinite(value);

export default function ReverseDcf({ form, past, fromCompany }: Props) {
  const price = readNumber(form.sharePrice);
  const fcf0 = readNumber(form.startingFcff);
  const cash = readNumber(form.cash);
  const debt = readNumber(form.debt);
  const other = readNumber(form.otherClaims);
  const shares = readNumber(form.dilutedShares);
  const gt = readPercent(form.terminalGrowth);
  const r = readPercent(form.discountRate);
  const later = form.growthRates.slice(5);
  const g2 = readPercent(later[0] ?? "");

  let message = "";
  let needed: number | null = null;

  if (form.growthRates.length !== 10 || later.some((rate) => rate !== later[0])) {
    message =
      "This needs a 10-year forecast with the same growth rate for years 6–10.";
  } else if (!number(price) || price <= 0) {
    message = "Enter a share price to see the growth it implies.";
  } else if (!number(fcf0) || fcf0 <= 0) {
    message = "This only works when the starting cash flow is above zero.";
  } else if (
    number(cash) && number(debt) && number(other) && number(shares) &&
    number(g2) && number(gt) && number(r)
  ) {
    needed = impliedGrowthPct(
      { fcf0, netCash: cash - debt - other, shares },
      price,
      { g2, gt, r },
    );
    // -50% is the lowest growth the search tries.
    if (needed === null || needed <= -49.9) {
      needed = null;
      message =
        "No growth rate between -50% and 300% a year matches this share price.";
    }
  }

  return (
    <article className="vl-ratio vl-spaced" aria-labelledby="vl-reverse-title">
      <div className="vl-ratio-band">
        <header className="vl-panel-head">
          <h3 id="vl-reverse-title" className="vl-h3">
            Reverse DCF: what growth does the price expect?
          </h3>
        </header>

        {needed !== null && (
          <>
            <p className="vl-headline-label">
              Cash flow growth needed, years 1–5
            </p>
            <p className="vl-headline">{needed.toFixed(1)}% a year</p>
          </>
        )}
      </div>

      <div className="vl-ratio-body">
        {needed !== null && number(price) ? (
          <>
            <p className="vl-text">
              For one share to be worth{" "}
              <strong>{formatCurrency(price, form.currency)}</strong>, cash flow
              would have to grow about <strong>{needed.toFixed(1)}% a year</strong>{" "}
              for 5 years.
            </p>
            {past && (
              <p className="vl-text">
                For comparison, {past.label}:{" "}
                <strong>{past.value.toFixed(1)}% a year</strong>. The past does
                not tell you the future.
              </p>
            )}
            <p className="vl-hint">
              Uses {form.growthRates[5]}% growth for years 6–10,{" "}
              {form.terminalGrowth}% after that, and a {form.discountRate}%
              discount rate.
              {fromCompany &&
                " The company page may use different assumptions, so its figure can differ."}
            </p>
          </>
        ) : (
          <p className="vl-text">{message}</p>
        )}
      </div>
    </article>
  );
}