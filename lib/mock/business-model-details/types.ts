/**
 * Shared schema for Business Model detail content.
 *
 * Rules:
 * - Name, icon, and theme colors live in the catalog (lib/mock/business-models.ts).
 * - Companies are referenced by slug only. Name, ticker, and logo are resolved
 *   from the real company profiles at render time.
 * - Related models are referenced by catalog slug only.
 * - Page layout is optional: omit `layout` and the model uses DEFAULT_LAYOUT.
 */

/** A Tabler icon class, e.g. "ti-server". */
export type TablerIcon = `ti-${string}`;

export type NonEmptyArray<T> = [T, ...T[]];

/** Educational disclaimer shown at the bottom of every detail page. */
export const SCOPE_DISCLAIMER =
  "Scope is built for understanding businesses and industries, not for investment advice.";

/** Icon + title + short text. Used by Who Pays, Make Money, Money Goes, Strength, Risks. */
export interface DetailItem {
  title: string;
  text: string;
  icon: TablerIcon;
}

/** A step in the "Business Model in One Minute" flow. */
export interface FlowStep extends DetailItem {
  examples: NonEmptyArray<string>;
}

/** One step in "How It Works". */
export interface HowItWorksStep {
  /** Short bold heading, a few words. */
  title: string;
  /** The full sentence (or phrase) explaining the step. */
  text: string;
  /** Short label shown on the right, e.g. "Customer" or "Pricing". */
  tag: string;
}

export interface MetricItem {
  /** Short label, e.g. "MRR". */
  label: string;
  /** Spelled-out name when the label is an abbreviation, e.g. "Monthly Recurring Revenue". */
  fullName?: string;
  text: string;
  icon: TablerIcon;
}

/** Reference to a company by its existing /company/[slug] slug. */
export interface CompanyReference {
  slug: string;
  /** How THIS company participates in THIS business model (name the relevant business/product). */
  role: string;
}

export interface ItemSection {
  sub: string;
  items: NonEmptyArray<DetailItem>;
}

export interface BulletPanel {
  title: string;
  items: NonEmptyArray<string>;
}

/** Optional "layers" diagram shown under What Is It. Layers go bottom (first) to top (last). */
export interface EcosystemLayer {
  title: string;
  text: string;
  /** Company names shown as chips. Plain text, not slugs. */
  examples: string[];
}

export interface Ecosystem {
  /** One sentence above the diagram. */
  caption: string;
  layers: NonEmptyArray<EcosystemLayer>;
  /** Shown at the top of the stack, with an arrow pointing up to it. */
  customers: { title: string; text: string };
  /** Limit / caveat shown under the diagram. */
  note: string;
}

/** Optional "money flow" diagram shown in How They Make Money:
 *  party 1 <-> the business <-> party 2, with a result below (e.g. Banking: net interest income). */
export interface MoneyFlowLabel {
  /** Short bold line, e.g. "$100 deposited". */
  title: string;
  /** Small line under it, e.g. "money in". */
  text: string;
}

export interface MoneyFlowNode {
  title: string;
  text: string;
}

export interface MoneyFlowLinks {
  /** Shown with a right arrow. */
  out: MoneyFlowLabel;
  /** Shown with a left arrow. */
  back: MoneyFlowLabel;
}

export interface MoneyFlow {
  /** One sentence above the diagram. */
  caption: string;
  /** Left party, the business (shown in blue), right party. */
  nodes: [MoneyFlowNode, MoneyFlowNode, MoneyFlowNode];
  /** Arrows between node 1 and the business. */
  left: MoneyFlowLinks;
  /** Arrows between the business and node 3. */
  right: MoneyFlowLinks;
  /** The big number below. Keep it consistent with the labels above. */
  result: { value: string; title: string; text: string };
  /** Say it is an illustration (made-up numbers) and what it leaves out. */
  note: string;
}

/** Optional "where $100 goes" diagram shown at the top of Where the Money Goes
 *  (first user: Insurance). One or two made-up cases side by side. Each case lists the
 *  costs taken out of `base`. The page adds the costs up, so the percentage in the card
 *  header and the result at the bottom are always calculated, never typed. */
export interface MoneySplitRow {
  label: string;
  /** Same unit as `base`, e.g. 65 for $65 out of $100. Keep it positive. */
  value: number;
}

export interface MoneySplitCase {
  /** Card header, e.g. "Lower claims year". */
  title: string;
  /** Up to 5 rows get their own color (extra rows reuse the last one). */
  rows: NonEmptyArray<MoneySplitRow>;
}

export interface MoneySplit {
  /** One sentence above the cards. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** What the costs are taken out of, e.g. 100 for "$100 of earned premium". */
  base: number;
  /** Small label under the percentage in the header, e.g. "combined ratio". */
  ratioLabel: string;
  /** Footer text under the cards: what is left when it is >= 0, and when it is negative. */
  resultLabels: { gain: string; loss: string };
  cases: [MoneySplitCase] | [MoneySplitCase, MoneySplitCase];
  /** Dark-blue band under the cards: what the comparison teaches. */
  callout: string;
  /** Must say "Illustration only", that the numbers are made up, and what it leaves out. */
  note: string;
}

/** Optional "fee split" diagram shown at the top of How They Make Money
 *  (first user: Payments). One payment, how much the merchant keeps, and one card per company
 *  that takes a fee: its amount, its share of the payment, and its share of all the fees. It
 *  makes the point that payment volume is not revenue. The page adds the fees up, so what the
 *  merchant keeps, the total fees and every percentage are calculated, never typed. Use {base},
 *  {kept}, {fees} and {feePct} inside the text fields to print them. */
export interface FeeSplitParty {
  /** e.g. "Card network". */
  label: string;
  /** Same unit as `base`. Keep it positive. */
  value: number;
}

export interface FeeSplit {
  /** One sentence above the diagram. May use {base}, {kept}, {fees}, {feePct}. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** The whole payment, e.g. 1000. */
  base: number;
  /** The first box: the payment volume, e.g. { label: "payment volume", sub: "what the customer pays" }. */
  volume: { label: string; sub: string };
  /** Label of the second box, which shows what is left for the merchant, e.g. "to the merchant". */
  kept: string;
  /** One card per company that takes a fee. Three is the most that gets its own color. */
  parties: NonEmptyArray<FeeSplitParty>;
  /** Small line under each amount, e.g. "earned on a {base} payment". */
  partyNote: string;
  /** Blue band under the cards. The total fees are shown as the big number. */
  summary: { title: string; text: string };
  /** Must say "Illustration only", that the numbers are made up, and what it leaves out. */
  note: string;
}

/** Optional "rate compare" diagram shown at the top of How They Make Money
 *  (first user: Financial Services; also fits any model where revenue = a base x a rate,
 *  e.g. Marketplace: sales volume x take rate). Two or three made-up cases that all start from
 *  the SAME `base` but charge a different rate. Each card shows the base, the rate and the
 *  revenue. It makes the point that a big base is not revenue: the rate decides how much of it
 *  the company keeps. The page calculates each revenue, the bar lengths and the ratio between
 *  the highest and the lowest, so none of those are typed. Use {base}, {ratio}, {high} and {low}
 *  inside the summary text to print them ({high} and {low} are the highest and lowest rate). */
export interface RateCompareCase {
  /** Card header, e.g. "Manager 1". Made-up names only, never a real company. */
  title: string;
  /** Rate in percent (0.5 = 0.5%). Must be above 0. */
  ratePct: number;
}

export interface RateCompare {
  /** One sentence above the cards. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** The same base for every case, e.g. 1000 for $1,000 of assets under management. */
  base: number;
  /** Row label for the base, e.g. "Assets under management". */
  baseLabel: string;
  /** Row label for the rate, e.g. "Fee rate". */
  rateLabel: string;
  /** Label above the revenue number, e.g. "Revenue a year". */
  resultLabel: string;
  /** Two or three cases. Each gets its own header color. */
  cases: [RateCompareCase, RateCompareCase] | [RateCompareCase, RateCompareCase, RateCompareCase];
  /** Blue band under the cards. The ratio (highest revenue / lowest revenue) is the big number.
   *  `title` is the line next to it, e.g. "the revenue from the same {base} of assets". */
  summary: { title: string; text: string };
  /** Must say "Illustration only", that the numbers and the cases are made up, and what it leaves out. */
  note: string;
}

/** Optional "conversion funnel" diagram shown at the top of What to Look At
 *  (first user: Advertising; also fits E-commerce and SaaS sign-ups). Two lanes. "People":
 *  a starting count narrows through two steps, each with a rate (impressions -> clicks -> actions).
 *  "Money": what the first step's results cost, what the final results are credited with, and the
 *  return (ad spend -> attributed revenue -> ROAS). The page calculates every count, both money
 *  amounts, the return and the cost of one final result from the inputs below, so none of them are
 *  typed. Every number must be above 0. Use {cpa}, {value}, {roas}, {gap}, {spend} and {revenue}
 *  inside `callout` to print them ({cpa} = cost of one final result, {value} = what one final result
 *  is credited with, {gap} = revenue minus spend, with a minus sign if it is negative). */
export interface ConversionFunnelStep {
  /** Name of what this step produces, e.g. "clicks". */
  label: string;
  /** Share of the previous count that reaches this step, in percent (2 = 2%). */
  ratePct: number;
  /** Short name of the rate, printed after the percentage, e.g. "CTR". */
  rateLabel: string;
  /** Small line under the rate, e.g. "clicks ÷ impressions". */
  rateSub: string;
}

export interface ConversionFunnel {
  /** One sentence above the lanes. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** The starting count and its name, e.g. { value: 10000, label: "ad impressions" }. */
  start: { value: number; label: string };
  /** Two steps, e.g. clicks, then actions. */
  steps: [ConversionFunnelStep, ConversionFunnelStep];
  /** Headings of the two lanes, e.g. "People: how many ads turn into actions". */
  lanes: { people: string; money: string };
  /** What the first step's results cost. `perFirst` is the price of ONE result of step 1
   *  (e.g. 1 for a $1 cost per click). `label` names the total, e.g. "ad spend". */
  cost: { perFirst: number; label: string; rateLabel: string; rateSub: string };
  /** What ONE final result is credited with (e.g. 50 for $50 per action). `label` names the total. */
  value: { perResult: number; label: string };
  /** The last box, shown in solid blue, e.g. "ROAS". The link before it says how it is calculated. */
  result: { label: string; linkTitle: string; linkSub: string };
  /** Dark-blue band under the lanes. May use {cpa}, {value}, {roas}, {gap}, {spend}, {revenue}. */
  callout: string;
  /** Must say "Illustration only", that the numbers are made up, and what it leaves out. */
  note: string;
}

/** Optional "customer economics" diagram shown at the top of What to Look At
 *  (first user: SaaS; also fits Telecom). One customer: the cost of winning them, then gross
 *  profit earned month by month as bars, the month it is paid back, and the month they leave.
 *  The page calculates gross profit per month, payback, lifetime, LTV and LTV / CAC from the
 *  five inputs below, so none of those results are typed. */
export interface CustomerEconomics {
  /** One sentence above the chart. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** What one customer pays each month. */
  monthlyPrice: number;
  /** Share of that price left after the direct cost of serving the customer, in percent (80 = 80%). */
  grossMarginPct: number;
  /** One-off cost of winning the customer (CAC), same unit as the price. */
  acquisitionCost: number;
  /** Share of customers who leave each month, in percent. Must be above 0. */
  monthlyChurnPct: number;
  /** How many months the chart shows. Default 24. */
  months?: number;
  /** Name of the dashed line. Default "Cost to win the customer (CAC)". */
  acquisitionLabel?: string;
  /** Must say "Illustration only", that the numbers are made up, and what it leaves out. */
  note: string;
}

/** Optional "money bridge" diagram shown at the top of Where the Money Goes
 *  (first user: Energy, revenue -> profit -> free cash flow). Three big stages joined by two
 *  lists of what is added or taken out in between. The page adds the lines up, so the profit
 *  and cash numbers are always calculated. Use {start}, {mid} and {end} inside `caption` and
 *  `callout` to print them, never type those numbers by hand. Not red: a negative stage is
 *  shown with a minus sign only. */
export interface MoneyBridgeLine {
  label: string;
  /** Signed, in the same unit as `start`: -55 takes money out, 15 adds money back. */
  value: number;
}

export interface MoneyBridgeStage {
  /** e.g. "Revenue". */
  title: string;
  /** Small line under the number, e.g. "what customers pay". */
  sub: string;
}

export interface MoneyBridge {
  /** One sentence above the stages. May use {start}, {mid}, {end}. */
  caption: string;
  /** Put before every amount. Default "$". */
  unit?: string;
  /** The first stage's amount, e.g. 100. The next two stages are calculated from it. */
  start: number;
  /** First stage, middle stage, last stage (the last one is shown in solid blue). */
  stages: [MoneyBridgeStage, MoneyBridgeStage, MoneyBridgeStage];
  /** Lines between stage 1 and 2, then between stage 2 and 3. */
  steps: [NonEmptyArray<MoneyBridgeLine>, NonEmptyArray<MoneyBridgeLine>];
  /** Dark-blue band under the stages. May use {start}, {mid}, {end}. */
  callout: string;
  /** Must say "Illustration only", that the numbers are made up, and what it leaves out. */
  note: string;
}

/** Optional "routes" diagram: the path a product takes through companies, one lane per business
 *  model (first user: Semiconductors, Telecom). Boxes are joined by arrows, left to right
 *  (top to bottom on a phone). It shows who hands off to whom, with no numbers. */
export interface RouteStop {
  title: string;
  text: string;
  /** main = solid blue, deep = dark blue, soft = light blue with outline, plain = white with border. */
  tone: "main" | "deep" | "soft" | "plain";
  /** A box that should be wider than the others, e.g. one company doing several steps. */
  wide?: boolean;
}

export interface RouteLane {
  /** Lane heading, e.g. "Fabless route: several companies". */
  title: string;
  stops: NonEmptyArray<RouteStop>;
}

export interface Routes {
  /** Which section shows it: under What Is It, or at the top of How It Works. */
  placement: "whatIsIt" | "howItWorks";
  /** One sentence above the lanes. */
  caption: string;
  lanes: NonEmptyArray<RouteLane>;
  /** Dark-blue band under the lanes: what the comparison teaches. */
  callout: string;
  /** Say it is simplified and what it leaves out. Positions must come from the page's own text. */
  note: string;
}

/* ------------------------------ Layout ------------------------------ */

/** Every built-in section. A model's `layout` picks which ones to show, and in what order. */
export type SectionKey =
  | "characteristics"
  | "whatIsIt"
  | "flow"
  | "howItWorks"
  | "whoPays"
  | "makeMoney"
  | "moneyGoes"
  | "growth"
  | "strength"
  | "competition"
  | "risks"
  | "metrics"
  | "companies"
  | "related";

/** Look of a bullet panel (icon + colors). Same look for every model. */
export type PanelStyleKey = "drivers" | "opportunities" | "compete" | "challenges";

/** Model-specific section: a title + cards. e.g. Banking -> "Interest Rates". */
export interface ExtraCardsSection {
  kind: "cards";
  /** Unique within the page, lowercase-with-dashes. Must not equal a built-in id. */
  id: string;
  /** Label in the header jump links. Leave out to keep it out of the jump links. */
  jump?: string;
  title: string;
  sub: string;
  /** wide = 2 columns, horizontal. strong / warn = 3 columns, icon beside title. */
  variant: "wide" | "strong" | "warn";
  items: NonEmptyArray<DetailItem>;
}

/** Model-specific section: one or two bullet panels, optional callout. */
export interface ExtraBulletsSection {
  kind: "bullets";
  id: string;
  jump?: string;
  left: BulletPanel & { style: PanelStyleKey };
  right?: BulletPanel & { style: PanelStyleKey };
  callout?: string;
}

export type ExtraSection = ExtraCardsSection | ExtraBulletsSection;

/** A built-in section key, or a model-specific section. */
export type LayoutEntry = SectionKey | ExtraSection;

export interface BusinessModelDetail {
  /** Must equal a slug in MOCK_BUSINESS_MODELS. */
  slug: string;
  /** Hero paragraph. */
  headline: string;
  /** Unique, beginner-friendly page description (used for SEO metadata). */
  description: string;

  /**
   * Optional. Sections to show, in order. Omit to use DEFAULT_LAYOUT.
   * A built-in section listed here must have its data filled in below.
   */
  layout?: readonly LayoutEntry[];

  characteristics: { tags: NonEmptyArray<string>; note: string };

  whatIsIt: { sub: string; paragraphs: NonEmptyArray<string> };
  /** Optional. Leave out for models without a layered structure. */
  ecosystem?: Ecosystem;
  /** Optional. Shown at the top of How They Make Money. */
  moneyFlow?: MoneyFlow;
  /** Optional. Shown at the top of Where the Money Goes. */
  moneySplit?: MoneySplit;
  /** Optional. Shown at the top of Where the Money Goes, under `moneySplit` if both are set. */
  moneyBridge?: MoneyBridge;
  /** Optional. Shown at the top of What to Look At (Metrics). */
  customerEconomics?: CustomerEconomics;
  /** Optional. Shown at the top of What to Look At (Metrics), under `customerEconomics` if both are set. */
  conversionFunnel?: ConversionFunnel;
  /** Optional. Shown at the top of How They Make Money, under `moneyFlow` if both are set. */
  feeSplit?: FeeSplit;
  /** Optional. Shown at the top of How They Make Money, under `moneyFlow` and `feeSplit` if set. */
  rateCompare?: RateCompare;
  /** Optional. Shown under What Is It or at the top of How It Works (see `placement`). */
  routes?: Routes;
  flow: { sub: string; steps: NonEmptyArray<FlowStep> };
  howItWorks: {
    sub: string;
    /** Default "steps": a numbered timeline, for items that happen in order.
     *  "options": no numbers and no line, for items that are different business models side by
     *  side (e.g. Semiconductors, Cybersecurity, Real Estate). Each item's `tag` is shown as the
     *  label on the left, and the top band is titled "Where to start" instead of "The example". */
    variant?: "steps" | "options";
    intro: string;
    chain: NonEmptyArray<HowItWorksStep>;
    outro: string;
  };

  whoPays: ItemSection;
  makeMoney: ItemSection;
  moneyGoes: ItemSection;

  growth: {
    drivers: BulletPanel;
    opportunities: BulletPanel;
    callout: string;
  };
  strength: { title: string; sub: string; items: NonEmptyArray<DetailItem> };
  competition: { compete: BulletPanel; challenges: BulletPanel };
  risks: ItemSection;

  metrics: { sub: string; items: NonEmptyArray<MetricItem>; callout: string };

  companies: { sub: string; items: NonEmptyArray<CompanyReference> };
  related: { sub: string; slugs: NonEmptyArray<string> };

  disclaimer: string;
}