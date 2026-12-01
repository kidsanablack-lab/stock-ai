import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";

export const metadata: Metadata = {
  title: "Privacy Policy — Scope",
  description:
    "What information Scope collects, how it is used, and how to contact us or unsubscribe.",
};

const CONTACT_EMAIL = "agarxxx777@gmail.com";
const LAST_UPDATED = "December 1, 2026";

type PolicySection = {
  id: string;
  title: string;
  paragraphs?: string[]; // before the list
  items?: string[];
  after?: string[]; // after the list
};

const SECTIONS: PolicySection[] = [
  {
    id: "overview",
    title: "Overview",
    paragraphs: [
      "Scope (scope-research.xyz) is an educational website that explains what companies do. This page describes what information we collect when you visit the site or subscribe to our email list, and what we do with it.",
      "We try to collect as little as we need.",
    ],
  },
  {
    id: "collect",
    title: "What we collect",
    items: [
      "Email address: only if you choose to subscribe to our email list.",
      "Usage data: if you visit the site, we use Google Analytics to see things like which pages are viewed, how visitors found the site, the type of device and browser, and the approximate location (country or city level).",
    ],
    after: [
      "We don't ask you to create an account, and we don't collect payment information.",
    ],
  },
  {
    id: "use",
    title: "How we use it",
    items: [
      "To send you the emails you signed up for.",
      "To understand which pages are useful so we can improve Scope.",
      "To keep the site working and secure.",
    ],
    after: [
      "We don't sell your email address or personal information.",
    ],
  },
  {
    id: "analytics",
    title: "Google Analytics and cookies",
    paragraphs: [
      "Google Analytics uses cookies and similar technologies to measure how the site is used. The data is processed by Google. You can learn more in Google's own privacy policy, and you can block Analytics with a browser setting, an extension, or Google's opt-out tools.",
      "We also use Google Search Console, which shows us how people find Scope in Google Search. It reports on search activity and doesn't collect personal information from visitors.",
    ],
  },
  {
    id: "email",
    title: "Email subscriptions",
    paragraphs: [
      "When you subscribe, your email address is stored with our email service provider, which sends the emails on our behalf. It processes your address only to deliver and manage our emails.",
      "Every email includes an unsubscribe link. You can also email us to be removed.",
    ],
  },
  {
    id: "sharing",
    title: "Who else sees your data",
    paragraphs: [
      "Only the service providers that help us run Scope: our website hosting provider, Google (Analytics and Search Console) and our email service provider. We may also disclose information if the law requires it.",
    ],
  },
  {
    id: "rights",
    title: "Your choices",
    items: [
      "Unsubscribe at any time using the link in any email.",
      "Ask us what information we hold about you.",
      "Ask us to correct or delete your information.",
    ],
    after: [
      `To do any of these, email ${CONTACT_EMAIL}. Depending on where you live, you may have additional rights under local law.`,
    ],
  },
  {
    id: "children",
    title: "Children",
    paragraphs: [
      "Scope is not directed at children under 13, and we don't knowingly collect their information.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "If we change how we handle information, we will update this page and the date above.",
    ],
  },
  {
    id: "contact",
    title: "Contact",
    paragraphs: [`Questions about privacy? Email ${CONTACT_EMAIL}.`],
  },
];

export default function PrivacyPage() {
  return (
    <section className="pb-16 pt-10 lg:pb-[72px]">
      <Container>
        <SectionHeading
          as="h1"
          title="Privacy Policy"
          description={`Last updated ${LAST_UPDATED}`}
        />

        <div className="max-w-[760px]">
          {SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 border-t border-border py-8 first:border-t-0 first:pt-0"
            >
              <h2 className="font-serif text-[24px] font-normal leading-tight text-ink">
                {section.title}
              </h2>

              {section.paragraphs?.map((text) => (
                <p
                  key={text}
                  className="mt-3 text-[16px] leading-relaxed text-ink-muted"
                >
                  {text}
                </p>
              ))}

              {section.items && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-ink-muted marker:text-ink-muted">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}

              {section.after?.map((text) => (
                <p
                  key={text}
                  className="mt-3 text-[16px] leading-relaxed text-ink-muted"
                >
                  {text}
                </p>
              ))}
            </section>
          ))}
        </div>
      </Container>
    </section>
  );
}