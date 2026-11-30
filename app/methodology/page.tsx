import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import FaqList from "@/components/about/FaqList";

export const metadata: Metadata = {
  title: "Methodology — Scope",
  description:
    "How Scope builds company profiles: where the data comes from, how a profile is made, the frameworks we use, and what Scope can't tell you.",
  openGraph: {
    title: "Methodology — Scope",
    description:
      "How Scope builds company profiles: where the data comes from, how a profile is made, the frameworks we use, and what Scope can't tell you.",
    type: "website",
  },
};

type Step = { key: string; title: string; description: string };

// A real sequence, so numbered markers are appropriate here.
const STEPS: Step[] = [
  {
    key: "collect",
    title: "Collect public data",
    description:
      "We start with SEC filings, earnings reports and calls, and market data. Nothing private or off the record.",
  },
  {
    key: "break-down",
    title: "Break the business down",
    description:
      "We map where revenue comes from, how the company turns what it does into money, and who it competes with.",
  },
  {
    key: "assess",
    title: "Weigh strengths and risks",
    description:
      "We note what is working and what could go wrong, in plain English rather than filing language.",
  },
  {
    key: "score",
    title: "Calculate the Scope Score",
    description:
      "Four weighted factors combine into one 0–10 number: Business Quality, Growth, Financial Health and Risk.",
  },
  {
    key: "refresh",
    title: "Refresh",
    description:
      "Profiles update quarterly, or sooner when a company reports earnings.",
  },
];

type ProfilePart = { key: string; label: string; description: string };

const PROFILE_PARTS: ProfilePart[] = [
  { key: "summary", label: "30-second summary", description: "How the company works, in plain English." },
  { key: "segments", label: "Business segments", description: "Where the revenue comes from." },
  { key: "model", label: "Business model", description: "How what it does turns into money." },
  { key: "sr", label: "Strengths and risks", description: "What is working, and what could go wrong." },
  { key: "overview", label: "Financial overview", description: "The latest year's key numbers." },
  { key: "history", label: "Financial history", description: "How the key numbers have moved over the years." },
  { key: "ecosystem", label: "Ecosystem", description: "The partners and technology around the business." },
  { key: "competitors", label: "Competitors", description: "Who it competes with, and how big they are." },
];

type Framework = {
  key: string;
  icon: string;
  title: string;
  description: string;
  href: string;
  cta: string;
};

const FRAMEWORKS: Framework[] = [
  {
    key: "powers",
    icon: "ti-shield-check",
    title: "7 Powers",
    description:
      "Hamilton Helmer's framework for why some businesses are hard to beat: scale economies, network economies, counter-positioning, switching costs, branding, cornered resource and process power.",
    href: "/7-powers",
    cta: "Explore the 7 Powers",
  },
  {
    key: "models",
    icon: "ti-category",
    title: "Business models",
    description:
      "We group companies into 24 business models, such as SaaS, Cloud, Banking and Semiconductors, so you can see how different businesses earn, grow and face risk.",
    href: "/business-models",
    cta: "Browse business models",
  },
];

const LIMITS: string[] = [
  "Figures come from publicly reported company data and can change or go out of date between updates.",
  "The Scope Score is Scope's own opinion of a business. Another analyst could weigh the same facts differently.",
  "AI-assisted text can contain mistakes. For anything important, check the original filings.",
  "Valuation Lab and Portfolio Lab run on your own inputs and assumptions, not live market data.",
  "Scope is for education. It is not investment advice and doesn't predict short-term stock price movements.",
];

const FAQ_ITEMS = [
  {
    question: "Where do Scope's numbers come from?",
    answer:
      "Public sources only: SEC filings (10-Ks, 10-Qs and other disclosures), earnings reports and calls, and market data such as prices, volume and valuation multiples.",
  },
  {
    question: "Which year do revenue and growth figures use?",
    answer:
      "The company's latest reported fiscal year. Profiles name the year they use, for example FY26 for NVIDIA.",
  },
  {
    question: "Does a higher score mean the stock is a better buy?",
    answer:
      "No. The score summarises how strong we think the underlying business is. A great business can still be an expensive stock.",
  },
  {
    question: "How is the Scope Score calculated?",
    answer:
      "It blends four weighted factors: Business Quality (30%), Growth (25%), Financial Health (25%) and Risk (20%). The full breakdown is on the About page.",
  },
];

export default function MethodologyPage() {
  return (
    <>
      {/* Header */}
      <section className="pb-12 pt-10 lg:pb-[56px]">
        <Container>
          <SectionHeading
            as="h1"
            title="Methodology"
            description="How Scope turns public company data into a profile you can read in minutes, and where the limits are."
          />
          <p className="max-w-[620px] text-[17px] leading-relaxed text-ink-muted">
            Most stock sites start with the price. Scope starts with the
            business: what it does, how it makes money, and what drives it.
            Looking for the score itself?{" "}
            <Link
              href="/about#ai-score"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              See how the Scope Score works
            </Link>
            .
          </p>
        </Container>
      </section>

      {/* Process */}
      <section id="process" className="scroll-mt-24 bg-surface py-16 lg:py-[72px]">
        <Container>
          <SectionHeading
            title="How a profile is made"
            description="Five steps, the same for every company."
          />
          <ol className="grid gap-6 md:grid-cols-5 md:gap-5">
            {STEPS.map((step, index) => (
              <li key={step.key} className="border-t border-border pt-5">
                <span
                  className="grid h-8 w-8 place-items-center rounded-full bg-primary-soft text-[14px] font-semibold tabular-nums text-primary-ink"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <h3 className="mt-3 text-[17px] font-semibold text-ink">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink-muted">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Inside a profile */}
      <section id="profile" className="scroll-mt-24 py-16 lg:py-[72px]">
        <Container>
          <SectionHeading
            title="What's inside every profile"
            description="Eight parts, from a 30-second summary to competitors."
          />
          <dl className="grid gap-x-10 gap-y-0 sm:grid-cols-2">
            {PROFILE_PARTS.map((part) => (
              <div
                key={part.key}
                className="border-t border-border py-4 last:border-b sm:[&:nth-last-child(2)]:border-b"
              >
                <dt className="text-[16px] font-semibold text-ink">
                  {part.label}
                </dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-muted">
                  {part.description}
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* Frameworks */}
      <section id="frameworks" className="scroll-mt-24 bg-surface py-16 lg:py-[72px]">
        <Container>
          <SectionHeading
            title="The frameworks we use"
            description="Two lenses that sit alongside the numbers."
          />
          <div className="grid gap-6 md:grid-cols-2">
            {FRAMEWORKS.map((item) => (
              <div
                key={item.key}
                className="rounded-[24px] border border-border bg-white p-6 shadow-card sm:p-8"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                  <i className={`ti ${item.icon} text-xl`} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-serif text-[22px] font-normal leading-tight text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                  {item.description}
                </p>
                <Link
                  href={item.href}
                  className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:text-primary-hover"
                >
                  {item.cta}
                  <i className="ti ti-arrow-right" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Limitations */}
      <section id="limits" className="scroll-mt-24 py-16 lg:py-[72px]">
        <Container>
          <SectionHeading title="Limitations" />
          <ul className="max-w-[760px] border-t border-border">
            {LIMITS.map((text) => (
              <li
                key={text}
                className="flex items-start gap-3 border-b border-border px-1 py-4"
              >
                <i
                  className="ti ti-point mt-0.5 shrink-0 text-lg text-ink-muted"
                  aria-hidden="true"
                />
                <span className="text-[16px] leading-relaxed text-ink">
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* FAQ */}
      <section className="bg-surface py-16 lg:py-[72px]">
        <Container>
          <SectionHeading title="Frequently asked questions" />
          <div className="max-w-[760px]">
            <FaqList items={FAQ_ITEMS} defaultOpen={0} />
          </div>
        </Container>
      </section>
    </>
  );
}