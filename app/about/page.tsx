import { SITE_URL, BUSINESS_URL } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import WikiFrame, { WIKI_TITLE } from "@/components/health-wiki/WikiFrame";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

// New route — the audit found no About/verification-policy page anywhere on the site, which
// hurts both E-E-A-T (Google's trust signal for YMYL/health content) and GEO (AI engines have
// nothing to cite when asked "who runs Doctor Dekho" or "how are doctors verified"). Founder
// details sourced from https://nexeagle.com/team; partner-hospital count and the verification
// mechanism (NMC registration check, see Doctor.IsRegistrationVerified in mappers.ts) confirmed
// directly — nothing below is a placeholder.
const FOUNDERS = [
  { name: "Md Tasquil Noori", role: "Co-Founder & Tech Lead", credential: "BTech, NIT Warangal" },
  { name: "Dr Md Taquedis Noori", role: "Co-Founder & Medical Advisor", credential: "MS, MCh Urology (IPGMER and SSKM Hospital)" },
  { name: "Md Aquib", role: "Co-Founder & Product Manager", credential: "IIT Bombay Alumni" },
  { name: "Dr Md Tabish Noori", role: "Co-Founder & Healthcare Research Advisor", credential: "Research Fellow, Imperial College London" },
];
// Not "About Doctor Dekho | Doctor Dekho" — the root layout's title template already appends
// the brand suffix to every non-absolute title, so this stays "About Us & ..." to avoid
// repeating "Doctor Dekho" back-to-back.
export const metadata: Metadata = {
  title: "About Us & How We Verify Doctors",
  description:
    "Who runs Doctor Dekho, and how every doctor profile is verified before it goes live — registration checks, degree verification and our escalation process.",
  alternates: { canonical: "/about" },
  openGraph: { title: "About Us", description: "Who we are and how we verify doctors.", url: "/about", type: "website", images: DEFAULT_OG_IMAGES },
};

export default function AboutPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "url": `${SITE_URL}/about`,
    "about": { "@id": `${SITE_URL}/#organization` },
  };

  const h2 = "font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[26px]";
  const link = "inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]";
  return (
    <WikiFrame reading crumbs={[{ name: "Home", path: "/" }, { name: "About", path: "/about" }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <h1 className={WIKI_TITLE}>About Doctor Dekho</h1>
      <p className="mt-3 max-w-[42em] text-lg text-dd-text">
        Doctor Dekho is built by <Link href={BUSINESS_URL} className="font-semibold text-dd-teal underline underline-offset-[3px]">NexEagle</Link> to help patients find and book verified doctors nearby, with no login and no app required.
        We currently partner with <strong className="text-dd-ink">5+ hospitals</strong> across the Seemanchal region.
      </p>

      <section className="mt-10">
        <h2 className={h2}>Who runs it</h2>
        <ul className="mt-3.5 grid gap-x-7 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {FOUNDERS.map((f) => (
            <li key={f.name} className="border-t border-dd-line pt-3">
              <p className="font-bold text-dd-ink">{f.name}</p>
              <p className="text-[15px] font-semibold text-dd-teal">{f.role}</p>
              <p className="text-sm text-dd-dim">{f.credential}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section>
          <h2 id="verification" className={`${h2} scroll-mt-24`}>How we verify doctors</h2>
          <p className="mt-3 text-dd-text">A doctor&apos;s page says &ldquo;Registration checked by Doctor Dekho&rdquo; only after our review:</p>
          <ul className="mt-2">
            <li className="border-t border-dd-line py-3.5 text-dd-text">Our team manually confirms the doctor&apos;s National Medical Commission (NMC) registration. This check is never automatic or assumed.</li>
            <li className="border-t border-dd-line py-3.5 text-dd-text">A doctor who can be booked here sits at one of our partner hospitals, a real place you can call and visit.</li>
          </ul>
          <p className="border-t border-dd-line pt-3.5 text-dd-text">If something looks wrong on a doctor&apos;s page, tell us and we will review it.</p>
        </section>
        <section>
          <h2 className={h2}>Talk to us</h2>
          <p className="mt-3"><a href="tel:+918074906808" className={link}>+91 80749 06808</a></p>
          <p><a href="mailto:info@nexeagle.com" className={link}>info@nexeagle.com</a></p>
          <p><Link href="/join" className={link}>Are you a doctor? Make your page</Link></p>
        </section>
      </div>
    </WikiFrame>
  );
}
