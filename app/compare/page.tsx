import type { Metadata } from "next";
import CompareCompanies from "@/components/compare/CompareCompanies";
import { getCompareEntries } from "@/lib/compare/entries";

const TITLE = "Compare Companies | Scope";
const DESCRIPTION =
  "Compare two companies side by side: growth, profit, financial cushion and price multiples. Understand how businesses differ with Scope.";

// Open Graph and Twitter are written here too: a page that sets its own openGraph replaces the one from the layout,
// so a shared link shows this page's text, not the home page's.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function ComparePage() {
  const entries = getCompareEntries();
  return <CompareCompanies entries={entries} />;
}