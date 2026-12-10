// Short plain-language meanings for hard words. Shown in small tooltips.
// Keep each one to a single sentence.

export type GlossaryId =
  | "etf"
  | "equity"
  | "bond"
  | "diversification"
  | "drawdown"
  | "recovery"
  | "timeframe"
  | "effective";

export const GLOSSARY: Record<GlossaryId, { term: string; meaning: string }> = {
  etf: {
    term: "ETF",
    meaning: "A fund that holds many investments in one package.",
  },
  equity: {
    term: "Equity",
    meaning: "Ownership in companies. Stocks are the usual example.",
  },
  bond: {
    term: "Bond",
    meaning: "A loan to a company or government that pays interest.",
  },
  diversification: {
    term: "Diversification",
    meaning: "Spreading money across different things, so one problem hurts less.",
  },
  drawdown: {
    term: "Max drawdown",
    meaning: "The biggest fall from a high point to a later low point.",
  },
  recovery: {
    term: "Recovery time",
    meaning: "How long it took to climb back to the earlier high point.",
  },
  timeframe: {
    term: "Time frame",
    meaning: "How long the money can stay invested.",
  },
  effective: {
    term: "Effective holdings",
    meaning: "How many equal-sized holdings would be about as concentrated.",
  },
};