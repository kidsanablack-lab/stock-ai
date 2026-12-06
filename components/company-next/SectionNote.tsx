// SectionNote: the small explanatory note used under sections across the company page.
// Server Component. Text only; the caller passes the words.
//
//   <SectionNote title="How to read the grades">A is the strongest grade ...</SectionNote>
//   <SectionNote tone="caution" title="Worth knowing">These figures are estimates ...</SectionNote>
//
// tone "info" (default): solid deep-blue panel, white text.
// tone "caution": solid purple panel, white text (purple = needs attention; never yellow).
// Flat colors only. Tailwind only, no separate CSS file.
import type { ReactNode } from "react";

type SectionNoteProps = {
  /** Short heading, 2 to 4 words. Optional. */
  title?: string;
  children: ReactNode;
  tone?: "info" | "caution";
  className?: string;
};

// Tailwind needs whole class names, so each tone is looked up, not built.
const TONE = {
  info: "bg-[#263FA9]",
  caution: "bg-[var(--cat-2)]",
} as const;

export default function SectionNote({ title, children, tone = "info", className = "" }: SectionNoteProps) {
  return (
    <aside
      className={`rounded-[28px] px-6 py-5 text-white sm:rounded-[32px] sm:px-9 sm:py-7 ${TONE[tone]} ${className}`}
    >
      {title && <p className="text-[16px] font-semibold leading-snug">{title}</p>}
      <div
        className={`max-w-[900px] text-[16px] leading-[1.75] text-white ${title ? "mt-1.5" : ""}`}
      >
        {children}
      </div>
    </aside>
  );
}