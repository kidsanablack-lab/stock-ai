import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import Link from "next/link";
import Disclaimer from "@/components/portfolio-lab/Disclaimer";
import LearnSection from "@/components/portfolio-lab/LearnSection";
import "../portfolio-lab.css";
import "@/components/portfolio-lab/portfolio-lab-learn-page.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--pl-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Learn: the ideas behind a portfolio | Portfolio Lab | Scope",
  description:
    "Plain-language guides to asset allocation, diversification, bonds, ETFs, and more, plus example paths through Scope. Educational, not investment advice.",
  openGraph: {
    title: "Learn the ideas behind a portfolio | Scope",
    description:
      "Plain-language guides to the ideas behind a portfolio. Educational, not investment advice.",
    type: "website",
  },
};

export default function PortfolioLabLearnPage() {
  return (
    <main className={`pl-page pl-learn-page ${fraunces.variable}`}>
      <nav className="pl-learn-back" aria-label="Back to the tool">
        <Link href="/portfolio-lab">
          <i className="ti ti-arrow-left" aria-hidden="true" />
          Back to Portfolio Lab
        </Link>
      </nav>

      <LearnSection titleTag="h1" />
      <Disclaimer />
    </main>
  );
}
