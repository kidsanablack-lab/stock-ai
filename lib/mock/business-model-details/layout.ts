import type {
  BusinessModelDetail,
  LayoutEntry,
  SectionKey,
} from "./types";

/** Order used by every model that does not set its own `layout`. Matches the old page. */
export const DEFAULT_LAYOUT: readonly SectionKey[] = [
  "characteristics",
  "whatIsIt",
  "flow",
  "howItWorks",
  "whoPays",
  "makeMoney",
  "moneyGoes",
  "growth",
  "strength",
  "competition",
  "risks",
  "metrics",
  "companies",
  "related",
];

/**
 * Anchor id + optional header jump label for each built-in section.
 * Only sections that have a `jump` appear in the header links, so a section
 * a model leaves out can never leave a dead link behind.
 */
export const SECTION_META: Record<SectionKey, { id: string; jump?: string }> = {
  characteristics: { id: "characteristics" },
  whatIsIt: { id: "what-is-it", jump: "What Is It" },
  flow: { id: "one-minute" },
  howItWorks: { id: "how-it-works", jump: "How It Works" },
  whoPays: { id: "who-pays", jump: "Who Pays" },
  makeMoney: { id: "make-money", jump: "Make Money" },
  moneyGoes: { id: "money-goes" },
  growth: { id: "growth" },
  strength: { id: "strength" },
  competition: { id: "competition" },
  risks: { id: "risks", jump: "Risks" },
  metrics: { id: "metrics", jump: "Metrics" },
  companies: { id: "companies", jump: "Companies" },
  related: { id: "related" },
};

export function getLayout(detail: BusinessModelDetail): readonly LayoutEntry[] {
  const layout = detail.layout ?? DEFAULT_LAYOUT;

  if (process.env.NODE_ENV !== "production") {
    const seen = new Set<string>();
    for (const entry of layout) {
      const id = typeof entry === "string" ? SECTION_META[entry].id : entry.id;
      if (seen.has(id)) {
        console.warn(`[business-models/${detail.slug}] Duplicate section id: "${id}"`);
      }
      seen.add(id);
    }
  }
  return layout;
}

export function getEntryId(entry: LayoutEntry): string {
  return typeof entry === "string" ? SECTION_META[entry].id : entry.id;
}

export function getEntryJump(entry: LayoutEntry): string | undefined {
  return typeof entry === "string" ? SECTION_META[entry].jump : entry.jump;
}