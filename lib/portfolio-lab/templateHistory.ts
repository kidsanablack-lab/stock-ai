/* =====================================================================
   Portfolio Lab: past results of each example (PLACEHOLDER for now).

   This file is EMPTY on purpose. The page shows "Not available yet" for
   every example until real, sourced numbers are added here.

   Rules for adding data later:
   • Every number must come from a real source. Never type an estimate.
   • Every entry needs `source`, `asOf` (YYYY-MM-DD) and `period`.
     A test fails if one of them is missing.
   • The key is the template id, for example "balanced".
   ===================================================================== */

export type TemplateHistory = {
  /** Where the numbers come from. */
  source: string;
  /** Date the numbers were checked, YYYY-MM-DD. */
  asOf: string;
  /** Time covered, for example "2007 to 2025". */
  period: string;
  /** Size of the biggest fall, as a positive percentage. */
  maxDrawdownPercent: number;
  /** Months to get back to the earlier high point. null = not yet. */
  recoveryMonths: number | null;
  bestYear: { year: number; percent: number };
  worstYear: { year: number; percent: number };
};

export const TEMPLATE_HISTORY: Record<string, TemplateHistory | undefined> = {};

export function getTemplateHistory(templateId: string): TemplateHistory | null {
  return TEMPLATE_HISTORY[templateId] ?? null;
}