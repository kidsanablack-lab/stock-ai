import type {
  CategoryId,
  CurrencyCode,
  HoldingDraft,
  PortfolioTemplate,
} from "./types";
import { getTemplate } from "./templates";

/* Single source of truth for the builder.
   Raw text is stored for the investment amount and for each percentage.
   Every number on the page is derived from this state. */

export type LabState = {
  investmentInput: string;
  currency: CurrencyCode;
  holdings: HoldingDraft[];
  loadedTemplateId: string | null;
};

export const DEFAULT_INVESTMENT_INPUT = "10000";

export const initialState: LabState = {
  investmentInput: DEFAULT_INVESTMENT_INPUT,
  currency: "USD",
  holdings: [],
  loadedTemplateId: null,
};

export type LabAction =
  | { type: "setInvestment"; value: string }
  | { type: "loadSample" }
  | { type: "addHolding"; holding: HoldingDraft }
  | {
      type: "updateHolding";
      id: string;
      patch: Partial<Omit<HoldingDraft, "id">>;
    }
  | { type: "removeHolding"; id: string }
  | { type: "loadTemplate"; templateId: string; holdings: HoldingDraft[] }
  | { type: "replaceAll"; state: LabState }
  | { type: "reset" };

export function labReducer(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case "setInvestment":
      return { ...state, investmentInput: action.value };

    case "loadSample":
      // The Balanced example, exactly as the page first opens.
      return sampleState;

    case "addHolding":
      return { ...state, holdings: [...state.holdings, action.holding] };

    case "updateHolding":
      // Only the edited holding changes. Other allocations are never touched.
      return {
        ...state,
        holdings: state.holdings.map((holding) =>
          holding.id === action.id ? { ...holding, ...action.patch } : holding,
        ),
      };

    case "removeHolding":
      return {
        ...state,
        holdings: state.holdings.filter((holding) => holding.id !== action.id),
      };

    case "loadTemplate":
      // Replaces holdings only. Investment amount and currency are kept.
      return {
        ...state,
        holdings: action.holdings,
        loadedTemplateId: action.templateId,
      };

    case "replaceAll":
      // Used when a saved plan is loaded. The state was validated before.
      return action.state;

    case "reset":
      return initialState;

    default:
      return state;
  }
}

/* ---------- Helpers that create drafts ---------- */

let counter = 0;

/** Unique id for a holding. Never based on its position in the list. */
export function makeId(): string {
  counter += 1;
  return `h${Date.now().toString(36)}${counter}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createBlankHolding(
  category: CategoryId = "equity-etf",
): HoldingDraft {
  return { id: makeId(), name: "New holding", category, percentInput: "0" };
}

export function draftsFromTemplate(template: PortfolioTemplate): HoldingDraft[] {
  return template.holdings.map((holding) => ({
    id: makeId(),
    name: holding.name,
    category: holding.category,
    percentInput: String(holding.percent),
  }));
}

/* ---------- The sample the page opens with ---------- */

export const SAMPLE_TEMPLATE_ID = "balanced";

/** Fixed ids ("sample-1", ...) so the server and the browser render the same page. */
function sampleHoldings(): HoldingDraft[] {
  const template = getTemplate(SAMPLE_TEMPLATE_ID);

  if (!template) {
    throw new Error(`Missing sample template: ${SAMPLE_TEMPLATE_ID}`);
  }

  return template.holdings.map((holding, index) => ({
    id: `sample-${index + 1}`,
    name: holding.name,
    category: holding.category,
    percentInput: String(holding.percent),
  }));
}

export const sampleState: LabState = {
  investmentInput: DEFAULT_INVESTMENT_INPUT,
  currency: "USD",
  holdings: sampleHoldings(),
  loadedTemplateId: SAMPLE_TEMPLATE_ID,
};
