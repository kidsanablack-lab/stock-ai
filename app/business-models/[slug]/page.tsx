import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fraunces } from "next/font/google";
import { renderSection } from "@/components/business-models/DetailSections";
import { getAllCompanyProfiles } from "@/lib/company-data";
import { MOCK_BUSINESS_MODELS } from "@/lib/mock/business-models";
import {
  getBusinessModelDetail,
  resolveCompanyReferences,
  resolveRelatedModels,
} from "@/lib/mock/business-model-details";
import {
  getEntryId,
  getEntryJump,
  getLayout,
} from "@/lib/mock/business-model-details/layout";
import "../business-models.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--bm-serif",
  display: "swap",
});

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const model = MOCK_BUSINESS_MODELS.find((m) => m.slug === slug);
  const detail = getBusinessModelDetail(slug);

  if (!model || !detail) {
    return { title: "Business Model Not Found | Scope" };
  }

  return {
    title: `${model.name} Business Model | Scope`,
    description: detail.description,
  };
}

/* สีธีมของหน้า detail ทุกหน้า (ล็อกเป็นสีฟ้า ไม่เปลี่ยนตาม catalog) */
const DETAIL_THEME = { bg: "#E6F1FB", accent: "#185FA5" };

export default async function BusinessModelDetailPage({ params }: PageProps) {
  const { slug } = await params;

  const model = MOCK_BUSINESS_MODELS.find((m) => m.slug === slug);
  const detail = getBusinessModelDetail(slug);
  if (!model || !detail) notFound();

  const profiles = await getAllCompanyProfiles();

  const { resolved: companies, unresolvedSlugs: missingCompanies } =
    resolveCompanyReferences(detail.companies.items, profiles);
  const { resolved: related, unresolvedSlugs: missingRelated } =
    resolveRelatedModels(detail.related.slugs);

  if (missingCompanies.length > 0) {
    console.warn(
      `[business-models/${slug}] Company slugs with no profile (not displayed): ${missingCompanies.join(", ")}`,
    );
  }
  if (missingRelated.length > 0) {
    console.warn(
      `[business-models/${slug}] Related slugs not in the catalog (not displayed): ${missingRelated.join(", ")}`,
    );
  }

  const theme = {
    "--bm-accent": DETAIL_THEME.accent,
    "--bm-tint": DETAIL_THEME.bg,
  } as CSSProperties;

  // Sections come from the model's own layout (or the default order).
  // Header jump links are built from the same list, so they always match.
  const layout = getLayout(detail);
  const jumpLinks = layout.flatMap((entry) => {
    const label = getEntryJump(entry);
    return label ? [{ id: getEntryId(entry), label }] : [];
  });

  const ctx = { detail, companies, related };

  return (
    <div className={`bm-shell ${fraunces.variable}`} style={theme}>
      <header className="bm2-hero on-primary">
        <Link href="/business-models" className="bm2-hero-back">
          <i className="ti ti-arrow-left" aria-hidden="true" />
          All business models
        </Link>

        <div className="bm2-hero-row">
          <div className="bm2-hero-icon">
            <i className={`ti ${model.icon}`} aria-hidden="true" />
          </div>
          <h1 className="bm2-hero-title">{model.name}</h1>
          <p className="bm2-hero-lead">{detail.headline}</p>
        </div>

        <nav className="bm2-hero-jump" aria-label="Jump to a section">
          {jumpLinks.map((link) => (
            <a key={link.id} href={`#${link.id}`}>
              {link.label}
            </a>
          ))}
        </nav>
      </header>

      {layout.map((entry) => renderSection(entry, ctx))}

      <p className="bm2-disclaimer">{detail.disclaimer}</p>
    </div>
  );
}