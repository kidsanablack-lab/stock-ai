"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import type { CompareEntry } from "@/lib/compare/types";
import { monthsApart } from "@/lib/compare/derive";
import { PICKER, TONE, type Side } from "./tone";
import {
  CushionSection,
  GrowthSection,
  HistorySection,
  MixSection,
  ProfitSection,
  ScoreSection,
  StandsOutSection,
  StrengthsSection,
  ValuationSection,
} from "./CompareSections";

// The Compare page: two company pickers, then the sections in CompareSections.tsx.
// The pair is kept in the address (?a=apple&b=nvidia) so a comparison can be shared.
// The page is built once with the default pair, so it stays fast and static. The address is read after the page loads.



function CompanyPicker({
  side,
  label,
  entries,
  selected,
  otherSlug,
  onSelect,
}: {
  side: Side;
  label: string;
  entries: CompareEntry[];
  selected: CompareEntry;
  otherSlug: string;
  onSelect: (slug: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const tone = PICKER[side];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return entries
      .filter((e) => e.slug !== otherSlug && [e.name, e.shortName, e.ticker, e.slug].some((v) => v.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [entries, otherSlug, query]);

  const choose = (slug: string) => {
    onSelect(slug);
    setQuery("");
    setOpen(false);
  };

  const showList = open && query.trim() !== "";

  // Arrow keys move through the results, Enter picks one, Escape clears.
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setQuery("");
    } else if (showList && results.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const move = event.key === "ArrowDown" ? 1 : -1;
        const next = (active + move + results.length) % results.length;
        setActive(next);
        document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter" && results[active]) {
        event.preventDefault();
        choose(results[active].slug);
      }
    }
  };

  return (
    <div className="min-w-0 flex-[1_1_420px] rounded-3xl border border-border bg-white">
      <div className={`${tone.band} rounded-t-[23px] px-6 py-3.5 text-sm font-semibold text-white`}>{label}</div>
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-center gap-4">
          <div className={`grid size-[60px] shrink-0 place-items-center overflow-hidden rounded-[18px] font-serif text-[26px] font-semibold ${selected.logo ? "border border-border bg-white" : tone.tile}`}>
            {selected.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.logo} alt="" className="size-10 object-contain" />
            ) : (
              selected.name.charAt(0)
            )}
          </div>
          <div className="min-w-0">
            <div className="break-words font-serif text-[26px] font-medium leading-tight text-ink">{selected.name}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.chip}`}>{selected.ticker}</span>
              <span>{selected.sector}</span>
            </div>
          </div>
        </div>

        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
            placeholder="Change company or ticker"
            aria-label={`Change ${label}`}
            autoComplete="off"
            className="block min-h-[46px] w-full rounded-xl border border-border bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted"
          />
          {showList && (
            <div
              id={listId}
              role="listbox"
              // Keeps the focus in the search box, so clicking a result does not close the list first.
              onMouseDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[300px] overflow-y-auto rounded-xl border border-border bg-white shadow-card">
              {results.length > 0 ? (
                results.map((e, i) => (
                  <button
                    type="button"
                    key={e.slug}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(e.slug)}
                    className={`flex w-full items-center justify-between gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 ${i === active ? "bg-primary-soft/40" : ""}`}
                  >
                    <span className="min-w-0">
                      <strong className="block text-sm font-semibold text-ink">{e.name}</strong>
                      <small className="block text-xs text-ink-muted">{e.sector}</small>
                    </span>
                    <span className="text-xs font-bold text-ink-muted">{e.ticker}</span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-4 text-sm text-ink-muted">No companies found.</p>
              )}
            </div>
          )}
        </div>

        {/* With a short list, every company is one tap away. */}
        {entries.length <= 12 && (
          <div className="flex flex-wrap gap-2" aria-label={`Quick pick for ${label}`}>
            {entries
              .filter((e) => e.slug !== otherSlug && e.slug !== selected.slug)
              .map((e) => (
                <button
                  type="button"
                  key={e.slug}
                  onClick={() => choose(e.slug)}
                  className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-ink-muted hover:border-primary hover:text-primary-ink"
                >
                  {e.ticker}
                </button>
              ))}
          </div>
        )}

        <Link href={`/company/${selected.slug}`} className={`text-sm font-semibold hover:underline ${tone.link}`}>
          View {selected.shortName} profile <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </div>
  );
}

const SECTIONS = [
  ["score", "Score"],
  ["stands-out", "Stands out"],
  ["growth", "Growth"],
  ["profit", "Profit"],
  ["cushion", "Cushion"],
  ["price", "Price"],
  ["history", "5 years"],
  ["mix", "Sales mix"],
  ["strengths", "Strengths & risks"],
] as const;

/* Stays at the bottom of the screen: which two companies, swap, copy the link, and jump to a section. */
function CompareBar({ a, b, onSwap }: { a: CompareEntry; b: CompareEntry; onSwap: () => void }) {
  const [copied, setCopied] = useState<"" | "Copied" | "Copy failed">("");

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(""), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("Copied");
    } catch {
      setCopied("Copy failed");
    }
  };

  const button = "shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary";

  return (
    <nav aria-label="Comparison tools" className="sticky bottom-3 z-30 mt-10 rounded-[20px] border border-border bg-white px-4 py-3 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-semibold">
          <span className={TONE.a.name}>{a.ticker}</span> <span className="text-ink-muted">vs</span> <span className={TONE.b.name}>{b.ticker}</span>
        </span>
        <button type="button" onClick={onSwap} className={button}>
          <span aria-hidden="true">⇄ </span>Swap
        </button>
        <button type="button" onClick={copy} className={button}>
          <span aria-live="polite">{copied || "Copy link"}</span>
        </button>
      </div>
      <div className="mt-2 flex gap-4 overflow-x-auto whitespace-nowrap pb-1 text-xs font-semibold text-ink-muted">
        {SECTIONS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            // A button, not a #link, so the shared address keeps only ?a= and ?b=.
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="hover:text-primary-ink"
          >
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}

export default function CompareCompanies({ entries }: { entries: CompareEntry[] }) {
  const defaultA = entries.find((e) => e.slug === "apple")?.slug ?? entries[0]?.slug ?? "";
  const defaultB = entries.find((e) => e.slug === "nvidia")?.slug ?? entries.find((e) => e.slug !== defaultA)?.slug ?? "";

  const [aSlug, setASlug] = useState(defaultA);
  const [bSlug, setBSlug] = useState(defaultB);
  const [ready, setReady] = useState(false);

  // Read ?a= and ?b= once, after the page has loaded.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qa = params.get("a");
    const qb = params.get("b");
    const has = (slug: string | null): slug is string => !!slug && entries.some((e) => e.slug === slug);
    const nextA = has(qa) ? qa : defaultA;
    const nextB = has(qb) && qb !== nextA ? qb : nextA === defaultB ? defaultA : defaultB;
    setASlug(nextA);
    setBSlug(nextB);
    setReady(true);
    // Runs once on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address in step with the choice, so the link can be shared.
  useEffect(() => {
    if (!ready) return;
    window.history.replaceState(null, "", `${window.location.pathname}?a=${aSlug}&b=${bSlug}`);
  }, [ready, aSlug, bSlug]);

  const a = entries.find((e) => e.slug === aSlug);
  const b = entries.find((e) => e.slug === bSlug);

  if (entries.length < 2 || !a || !b) {
    return (
      <main className="mx-auto w-full max-w-[1120px] px-5 py-16 sm:px-6">
        <p className="text-body text-ink-muted">At least two companies are needed to compare.</p>
      </main>
    );
  }

  const gap = monthsApart(a.periodEndIso, b.periodEndIso);

  return (
    <main className="mx-auto w-full max-w-[1120px] px-5 pb-24 pt-14 text-ink sm:px-6 sm:pt-16">
      <header>
        <h1 className="max-w-[820px] font-serif text-page font-medium tracking-title text-ink">Two companies, side by side</h1>
        <p className="mt-5 max-w-[640px] text-lead text-ink-muted">
          See how size, growth, profit, safety and price differ. The numbers describe each business and do not pick a winner.
        </p>
      </header>

      <section aria-label="Choose companies" className="mt-10 flex flex-wrap gap-5">
        <CompanyPicker side="a" label="Company A" entries={entries} selected={a} otherSlug={b.slug} onSelect={setASlug} />
        <CompanyPicker side="b" label="Company B" entries={entries} selected={b} otherSlug={a.slug} onSelect={setBSlug} />
      </section>

      <section className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-[20px] bg-primary-soft/40 px-6 py-4 text-sm text-ink">
        <span className="font-semibold">Periods compared</span>
        {([[a, TONE.a.name], [b, TONE.b.name]] as const).map(([e, tone]) => (
          <span key={e.slug}>
            <b className={tone}>{e.ticker}</b> {e.years[e.years.length - 1]}, ended {e.periodEnd}
          </span>
        ))}
        <span className="text-ink-muted">{gap >= 1 ? `Year ends are about ${gap} ${gap === 1 ? "month" : "months"} apart.` : "Year ends are close together."}</span>
      </section>

      {a.sector !== b.sector && (
        <p className="mt-4 rounded-[20px] border border-border bg-white px-6 py-4 text-sm text-ink">
          <b className="font-semibold">Different kinds of business.</b> {a.shortName} is in {a.sector} and {b.shortName} is in {b.sector}, so margins and price multiples can differ for that reason alone.
        </p>
      )}

      <div id="score" className="scroll-mt-24">
        <ScoreSection a={a} b={b} />
      </div>
      <div id="stands-out" className="scroll-mt-24">
        <StandsOutSection a={a} b={b} />
      </div>
      <div id="growth" className="scroll-mt-24">
        <GrowthSection a={a} b={b} />
      </div>
      <div id="profit" className="scroll-mt-24">
        <ProfitSection a={a} b={b} />
      </div>
      <div id="cushion" className="scroll-mt-24">
        <CushionSection a={a} b={b} />
      </div>
      <div id="price" className="scroll-mt-24">
        <ValuationSection a={a} b={b} />
      </div>
      <div id="history" className="scroll-mt-24">
        <HistorySection a={a} b={b} />
      </div>
      <div id="mix" className="scroll-mt-24">
        <MixSection a={a} b={b} />
      </div>
      <div id="strengths" className="scroll-mt-24">
        <StrengthsSection a={a} b={b} />
      </div>

      <CompareBar
        a={a}
        b={b}
        onSwap={() => {
          setASlug(b.slug);
          setBSlug(a.slug);
        }}
      />

      <p className="mt-16 max-w-[760px] border-t border-border pt-5 text-[13px] leading-relaxed text-ink-muted sm:mt-[72px]">
        For education only. Not investment advice. Figures come from company reports and Scope data and may change. Fiscal years end in different months, so the latest year of each company covers a different stretch of time.
      </p>
    </main>
  );
}