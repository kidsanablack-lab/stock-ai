import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import Link from "next/link";
import Disclaimer from "@/components/portfolio-lab/Disclaimer";
import HeroSection from "@/components/portfolio-lab/HeroSection";
import PortfolioLab from "@/components/portfolio-lab/PortfolioLab";
import "./portfolio-lab.css";
import "@/components/portfolio-lab/portfolio-lab-learn-page.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--pl-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Portfolio Lab: Build and Understand a Hypothetical Portfolio | Scope",
  description:
    "Build a hypothetical portfolio, explore educational examples, and see how your allocation is distributed. An educational tool, not investment advice.",
  openGraph: {
    title: "Portfolio Lab | Scope",
    description:
      "Build a hypothetical portfolio, explore educational examples, and see how your allocation is distributed.",
    type: "website",
  },
};

export default function PortfolioLabPage() {
  return (
    <main className={`pl-page ${fraunces.variable}`}>
      <HeroSection />
      <PortfolioLab />

      <p className="pl-learn-cta">
        <i className="ti ti-books" aria-hidden="true" />
        <span>New to these ideas?</span>
        <Link href="/portfolio-lab/learn">Read the guides and example paths</Link>
      </p>

      <Disclaimer />
    </main>
  );
}