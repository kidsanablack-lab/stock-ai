import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";

export const metadata: Metadata = {
  title: "About — Scope",
  description:
    "Why Scope exists: one place to understand what a company does, explained in pictures and plain English.",
  openGraph: {
    title: "About — Scope",
    description:
      "Why Scope exists: one place to understand what a company does, explained in pictures and plain English.",
    type: "website",
  },
};

// The problems that started Scope, and what Scope does about each.
const BEFORE: string[] = [
  "Ten browser tabs to answer one question about one company.",
  "Waiting for a creator to cover the company I care about, and sometimes they never do.",
  "Pages that are mostly numbers and walls of text.",
];

const WITH_SCOPE: string[] = [
  "One page per company with the whole picture.",
  "30 companies you can open any time, no waiting for a video.",
  "Shapes, charts and short plain-English explanations.",
];

type Principle = {
  key: string;
  icon: string;
  title: string;
  description: string;
};

const PRINCIPLES: Principle[] = [
  {
    key: "see",
    icon: "ti-chart-pie",
    title: "See it, don't just read it",
    description:
      "Revenue splits, business models and the 7 Powers are drawn out, so you get the idea before you read a single paragraph.",
  },
  {
    key: "plain",
    icon: "ti-message-2",
    title: "Plain English first",
    description:
      "Every profile opens with a 30-second summary. Jargon is explained, not assumed.",
  },
  {
    key: "side",
    icon: "ti-columns-3",
    title: "Compare in one place",
    description:
      "Put two companies side by side and see how they differ in scale, growth and profitability.",
  },
  {
    key: "honest",
    icon: "ti-scale",
    title: "Honest about limits",
    description:
      "Scope is for learning. We say where the numbers come from and what the score can't tell you.",
  },
];

export default function AboutPage() {
  return (
    <>
      {/* Why Scope exists */}
      <section className="pb-16 pt-10 lg:pb-[72px]">
        <Container>
          <SectionHeading
            as="h1"
            title="Why I built Scope"
            description="I wanted one place that answers a simple question: what does this company actually do?"
          />

          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <div className="max-w-[620px] space-y-5 text-[17px] leading-relaxed text-ink-muted">
              <p>
                It started with curiosity. I'd hear about a company and want to
                know what it does and how it makes money. The answer was never
                in one place. I'd open a filing, then a news site, then a stock
                page, then a video, and still piece it together myself.
              </p>
              <p>
                Creators help, but they can only cover so many companies, and
                the one I was curious about often wasn't one of them. I didn't
                want to wait for someone else to get to it.
              </p>
              <p>
                I also wanted it to be easy to understand. Too much of this
                information is just numbers and blocks of text. So Scope turns
                it into pictures, short explanations and side-by-side
                comparisons, so anyone can get the idea in minutes.
              </p>
            </div>

            <div className="grid gap-4 self-start">
              <div className="rounded-[24px] border border-border bg-white p-6 shadow-card">
                <h2 className="text-[15px] font-semibold text-ink">
                  Before Scope
                </h2>
                <ul className="mt-3 space-y-3">
                  {BEFORE.map((text) => (
                    <li key={text} className="flex items-start gap-3">
                      <i
                        className="ti ti-x mt-0.5 shrink-0 text-lg text-danger"
                        aria-hidden="true"
                      />
                      <span className="text-[15px] leading-relaxed text-ink-muted">
                        {text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[24px] border border-border bg-primary-soft p-6">
                <h2 className="text-[15px] font-semibold text-primary-ink">
                  With Scope
                </h2>
                <ul className="mt-3 space-y-3">
                  {WITH_SCOPE.map((text) => (
                    <li key={text} className="flex items-start gap-3">
                      <i
                        className="ti ti-check mt-0.5 shrink-0 text-lg text-success"
                        aria-hidden="true"
                      />
                      <span className="text-[15px] leading-relaxed text-ink">
                        {text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Principles */}
      <section className="bg-surface py-16 lg:py-[72px]">
        <Container>
          <SectionHeading
            title="What Scope is built around"
            description="Four ideas that shape every page."
          />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map((item) => (
              <li key={item.key} className="border-t border-border pt-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                  <i className={`ti ${item.icon} text-xl`} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                  {item.description}
                </p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Pointer to the methodology */}
      <section className="py-16 lg:py-[72px]">
        <Container>
          <div className="flex flex-col items-start gap-4 rounded-[24px] border border-border bg-white p-6 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-[560px]">
              <h2 className="font-serif text-[24px] font-normal leading-tight text-ink">
                Want to know where the numbers come from?
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                See how the Scope Score is built, which sources we use, and
                what Scope can't tell you.
              </p>
            </div>
            <Link
              href="/methodology"
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-[22px] text-[15px] font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
            >
              Read the methodology
              <i className="ti ti-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      {/* Closing */}
      <section className="pb-16 lg:pb-[72px]">
        <Container>
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-serif text-[26px] font-normal leading-tight text-ink">
              Ready to see it in action?
            </p>
            <Link
              href="/trending"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-[22px] text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Look up a company
              <i className="ti ti-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}