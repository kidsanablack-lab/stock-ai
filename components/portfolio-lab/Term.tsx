"use client";

import { useId, useState, type ReactNode } from "react";
import { GLOSSARY, type GlossaryId } from "@/lib/portfolio-lab/glossary";

/** A hard word with a short tooltip. Works with mouse, keyboard, and touch. */
export default function Term({ id, children }: { id: GlossaryId; children: ReactNode }) {
  const tipId = useId();
  const [open, setOpen] = useState(false);
  const entry = GLOSSARY[id];

  return (
    <span className="pl-term">
      <button
        type="button"
        className="pl-term-btn"
        aria-describedby={open ? tipId : undefined}
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
      >
        {children}
      </button>

      {open && (
        <span role="tooltip" id={tipId} className="pl-term-tip">
          <strong>{entry.term}.</strong> {entry.meaning}
        </span>
      )}
    </span>
  );
}