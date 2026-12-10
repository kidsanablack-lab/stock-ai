// The two company colors of the Compare page, kept in one place.
// Company A is dark navy with solid lines. Company B is teal with dashed lines, so the two can be told apart
// by hue, by lightness and by line style. Everything neutral (card headers, panels) keeps the Scope blue tokens.
export type Side = "a" | "b";

export const COMPANY_HEX = { a: "#14224A", b: "#0F766E" } as const;

export const TONE: Record<Side, { name: string; bar: string; band: string; soft: string; fill: string; stroke: string; outline: string; dash?: string }> = {
  a: { name: "text-[#14224A]", bar: "bg-[#14224A]", band: "bg-[#14224A]", soft: "bg-[#14224A]/10", fill: "fill-[#14224A]", stroke: "stroke-[#14224A]", outline: "border-[#14224A]" },
  b: { name: "text-[#0F766E]", bar: "bg-[#0F766E]", band: "bg-[#0F766E]", soft: "bg-[#0F766E]/10", fill: "fill-[#0F766E]", stroke: "stroke-[#0F766E]", outline: "border-[#0F766E]", dash: "7 5" },
};

/* Stacked product bar: dark to light of each company's own color. White text only on the dark two. */
export const SEGMENT: Record<Side, string[]> = {
  a: ["bg-[#14224A] text-white", "bg-[#4A5A8C] text-white", "bg-[#A9B4D4] text-ink", "bg-[#D6DCEC] text-ink"],
  b: ["bg-[#0F766E] text-white", "bg-[#5FB3AB] text-ink", "bg-[#A6D6D1] text-ink", "bg-[#D3EBE8] text-ink"],
};

export const PICKER: Record<Side, { band: string; chip: string; link: string; tile: string }> = {
  a: { band: "bg-[#14224A]", chip: "bg-[#14224A]/10 text-[#14224A]", link: "text-[#14224A]", tile: "bg-[#14224A]/10 text-[#14224A]" },
  b: { band: "bg-[#0F766E]", chip: "bg-[#0F766E]/10 text-[#0F766E]", link: "text-[#0F766E]", tile: "bg-[#0F766E]/10 text-[#0F766E]" },
};

/* Strengths and Risks bands (text color on a light background). */
export const POINT_TONE = {
  strengths: "bg-[#E3F2E6] text-[#2F6B3B]",
  risks: "bg-[#FCEEDD] text-[#A34A14]",
} as const;