"use client";

import { BUSINESS_URL } from "@/lib/site";
import { openConsentChoices } from "@/lib/analytics";
import Link from "next/link";
import { Phone, Mail, Building2 } from "lucide-react";
import AskVita from "./AskVita";
import BrandMark from "./BrandMark";
import { useTranslation } from "@/lib/i18n/I18nContext";

const LINK = "text-sm text-dd-text hover:text-dd-teal";
const HEAD = "text-sm font-bold text-dd-ink mb-3";

/**
 * Site footer on the wide page width (the same as the top bar): the brand at the left, the link columns lined up beside it, and the
 * legal line along the bottom. Left aligned throughout, so the columns share an edge with the page content above.
 */
export default function PatientFooter() {
  const { t } = useTranslation();

  return (
    <footer className="pb-6 md:pb-0 bg-white border-t border-dd-line">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] lg:gap-12">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <BrandMark />
            <p className="mt-4 text-sm text-dd-dim leading-relaxed max-w-sm">{t("footer.brandBlurb")}</p>
            <AskVita className="mt-2" />
          </div>

          <nav aria-label="Explore">
            <p className={HEAD}>Explore</p>
            <ul className="space-y-2.5">
              <li><Link href="/" className={LINK}>Find Doctors</Link></li>
              <li><Link href="/hospitals" className={LINK}>Hospitals</Link></li>
              <li><Link href="/labs" className={LINK}>Pathology Labs</Link></li>
              <li><Link href="/health" className={LINK}>Health Wiki</Link></li>
              <li><Link href="/insights" className={LINK}>Insights</Link></li>
            </ul>
          </nav>

          <nav aria-label="Company">
            <p className={HEAD}>Company</p>
            <ul className="space-y-2.5">
              <li><Link href="/about" className={LINK}>About &amp; Verification</Link></li>
              <li><Link href="/join" className={LINK}>{t("own.makeYours")}</Link></li>
              <li><Link href="/my-page" rel="nofollow" className={LINK}>{t("own.signIn")}</Link></li>
            </ul>
          </nav>

          <div>
            <p className={HEAD}>Contact</p>
            <ul className="space-y-2.5">
              <li>
                <a href="tel:+918074906808" className={`${LINK} inline-flex items-center gap-2`}>
                  <Phone className="w-4 h-4 text-dd-dim" aria-hidden="true" /> Support: +91 80749 06808
                </a>
              </li>
              <li>
                <a href="mailto:info@nexeagle.com" className={`${LINK} inline-flex items-center gap-2`}>
                  <Mail className="w-4 h-4 text-dd-dim" aria-hidden="true" /> info@nexeagle.com
                </a>
              </li>
              <li>
                <Link href={BUSINESS_URL} className={`${LINK} inline-flex items-center gap-2`}>
                  <Building2 className="w-4 h-4" aria-hidden="true" /> For Hospitals
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-dd-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs font-medium text-dd-dim">
          <span>© {new Date().getFullYear()} NexEagle. All rights reserved.</span>
          <span className="flex items-center gap-4">
            <Link href={`${BUSINESS_URL}/privacy`} className="hover:text-dd-ink transition-colors">{t("footer.privacy")}</Link>
            <Link href={`${BUSINESS_URL}/terms`} className="hover:text-dd-ink transition-colors">{t("footer.terms")}</Link>
            <button type="button" onClick={openConsentChoices} className="hover:text-dd-ink transition-colors">{t("footer.trackingChoices")}</button>
          </span>
        </div>
      </div>
    </footer>
  );
}
