// What the Compare page needs to know about one company.
// Plain numbers and text only, so the whole list can be sent from the server to the browser.
// Amounts are in $ billions, the same as the company page data (profitHistory, cashAndReturns).

export type CompareCategory = {
  /** Scope Score area, for example "Quality" or "Revenue growth". */
  name: string;
  /** 0 to 10. null when the company page has no score for this area. */
  score: number | null;
  /** Letter grade from the company page, for example "A+". null when the page has none. */
  grade: string | null;
};

export type ComparePoint = {
  name: string;
  finding: string;
  /** The number that backs the claim, for example "28.4%". Left out when the company page has none. */
  value?: string;
};

export type CompareEntry = {
  slug: string;
  /** Full name from the company page, for example "Apple Inc.". */
  name: string;
  /** Short name used in sentences, for example "Apple". */
  shortName: string;
  ticker: string;
  sector: string;
  /** Optional logo file under /public. */
  logo?: string;

  score: number;
  scoreLabel: string;
  categories: CompareCategory[];

  /** Fiscal year labels, oldest first, for example FY22 to FY26. */
  years: string[];
  /** End of the latest fiscal year, ISO date, and the same as text. */
  periodEndIso: string;
  periodEnd: string;

  /** One value per year, same length as `years`. */
  revenue: number[];
  grossProfit: number[];
  operatingIncome: number[];
  netIncome: number[];
  fcf: number[];

  /** Latest fiscal year end balance sheet. */
  cash: number;
  debt: number;
  currentAssets: number;
  currentLiabilities: number;

  /** Market value and the last-12-month figures used for price multiples. null when the saved data has none. */
  marketCap: number | null;
  /** The day the share price and market value were saved, as text. */
  priceDate: string;
  revenueLtm: number | null;
  fcfLtm: number | null;
  pe: number | null;
  /** The company's own 5-year average P/E, from its Valuation section. */
  peAvg: number | null;

  /** Share of revenue by product line, in percent. */
  mix: { name: string; share: number }[];

  strengths: ComparePoint[];
  risks: ComparePoint[];
};