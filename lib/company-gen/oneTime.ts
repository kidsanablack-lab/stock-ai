// One-time items (a termination fee, a legal charge, a tax benefit) as DATA, not as typed numbers in text.
// The generator uses them to:
//   - take them out of earnings per share, so it can show P/E "without the one-time item"
//   - take the cash part out of the free cash flow that the fair value model starts from
//   - give the text a source for every number (vars: ot.<id>.amountB, ot.<id>.afterTaxB, ot.<id>.epsImpact ...)
//
// An item that happened OUTSIDE the last 12 months (for example a charge in the year-ago quarter) does not change P/E or
// the DCF. It is still available as ot.<id>.amountB, for example to work out last year's margin without it.

export type OneTimeItem = {
  /** Used in text as ot.<id>.*, so letters and digits only, starting with a letter. */
  id: string;
  label: string;
  /** Quarter end date, ISO. It must be one of the quarter dates in the saved data. */
  periodEnd: string;
  /** Where it sits in the income statement. */
  line: "below-operating" | "cost-of-revenue" | "operating-expense" | "tax";
  direction: "gain" | "charge";
  /** Before tax, in billions, always positive. */
  amountB: number;
  /** Give ONE of taxRate, afterTaxB or epsImpact when the item is in the last 12 months. */
  taxRate?: number;
  afterTaxB?: number;
  /** Per diluted share, positive. */
  epsImpact?: number;
  /** Diluted shares of that quarter in billions. Needed to turn an after-tax amount into per share. */
  dilutedSharesB?: number;
  /** True if the after-tax amount is also inside the last-12-month free cash flow. */
  cashReceived?: boolean;
  source: string;
};

export type OneTimeResolved = {
  id: string;
  label: string;
  periodEnd: string;
  line: OneTimeItem["line"];
  direction: OneTimeItem["direction"];
  amountB: number;
  inLtm: boolean;
  sign: 1 | -1;
  taxRate?: number;
  afterTaxB?: number;
  epsImpact?: number;
};

export type OneTimeSet = {
  byId: Record<string, OneTimeResolved>;
  /** Totals for the last 12 months. Positive means the items raised the reported number. */
  ltm: { count: number; epsSigned: number; fcfSigned: number };
};

const LINES = ["below-operating", "cost-of-revenue", "operating-expense", "tax"];

export function resolveOneTime(slug: string, items: OneTimeItem[], ltmDates: string[], allDates: string[]): OneTimeSet {
  const fail = (id: string, m: string) => new Error(`${slug}.json oneTimeItems "${id}": ${m}`);
  const byId: Record<string, OneTimeResolved> = {};
  let count = 0;
  let epsSigned = 0;
  let fcfSigned = 0;

  for (const it of items) {
    const id = String(it?.id ?? "");
    if (!/^[a-z][A-Za-z0-9]*$/.test(id)) throw fail(id || "?", `id must be letters and digits, starting with a lower-case letter (it is used as ot.${id || "<id>"} in text)`);
    if (byId[id]) throw fail(id, "id is used twice");
    if (!LINES.includes(it.line)) throw fail(id, `line must be one of ${LINES.join(", ")}`);
    if (it.direction !== "gain" && it.direction !== "charge") throw fail(id, 'direction must be "gain" or "charge"');
    if (!(typeof it.amountB === "number" && it.amountB > 0)) throw fail(id, "amountB must be a positive number (billions, before tax)");
    if (!it.source) throw fail(id, "source is missing (where the company disclosed it)");
    if (!allDates.includes(it.periodEnd)) {
      throw fail(id, `periodEnd ${it.periodEnd} is not a quarter in data/raw (known quarters: ${allDates.join(", ")})`);
    }
    const inLtm = ltmDates.includes(it.periodEnd);
    const sign: 1 | -1 = it.direction === "gain" ? 1 : -1;
    const r: OneTimeResolved = { id, label: it.label, periodEnd: it.periodEnd, line: it.line, direction: it.direction, amountB: it.amountB, inLtm, sign };
    if (it.taxRate !== undefined) r.taxRate = it.taxRate;

    if (inLtm) {
      let afterTax: number | undefined = it.afterTaxB;
      if (afterTax === undefined && it.taxRate !== undefined) afterTax = it.amountB * (1 - it.taxRate);
      if (afterTax === undefined && it.epsImpact !== undefined && it.dilutedSharesB !== undefined) afterTax = it.epsImpact * it.dilutedSharesB;
      if (afterTax === undefined) throw fail(id, "it is in the last 12 months, so give taxRate, afterTaxB, or epsImpact with dilutedSharesB");
      if (it.taxRate !== undefined && !(it.taxRate >= 0 && it.taxRate < 1)) throw fail(id, "taxRate must be between 0 and 1");

      let eps: number | undefined = it.epsImpact;
      if (eps === undefined) {
        if (!(typeof it.dilutedSharesB === "number" && it.dilutedSharesB > 0)) throw fail(id, "dilutedSharesB is needed to work out the per-share effect");
        eps = afterTax / it.dilutedSharesB;
      }
      r.afterTaxB = afterTax;
      r.epsImpact = eps;
      count++;
      epsSigned += sign * eps;
      if (it.cashReceived) fcfSigned += sign * afterTax;
    }
    byId[id] = r;
  }
  return { byId, ltm: { count, epsSigned, fcfSigned } };
}