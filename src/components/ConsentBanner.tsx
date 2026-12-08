"use client";

import { useEffect, useState } from "react";
import { getConsentChoice, needsGoogleConsent, setConsentChoice, OPEN_CONSENT_EVENT, type ConsentChoice } from "@/lib/analytics";
import { GOOGLE_TAG_ENABLED } from "@/lib/googleTag";
import { useTranslation } from "@/lib/i18n/I18nContext";
import { BUSINESS_URL } from "@/lib/site";

// Notice + opt-out (decided 2026-10-19): tracking runs unless the visitor declines. Shown until the
// visitor makes a choice, and again from the footer's "Tracking choices" link. Both buttons are
// equally prominent on purpose.
//
// It is part of the server HTML so it paints with the page: rendered only after hydration, its text was the
// largest paint on a first visit and held LCP back by seconds. Until the stored choice has been read
// (open === null) it carries data-consent-pending, which the pre-paint script hides for visitors who have
// already chosen (src/lib/consentPrepaint.ts).
export default function ConsentBanner() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    // Also once more for visitors who accepted before the banner mentioned Google Analytics, but only where
    // Google is actually used (production): dev and preview never ask again.
    setOpen(getConsentChoice() === null || (GOOGLE_TAG_ENABLED && needsGoogleConsent()));
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  if (open === false) return null;

  const choose = (choice: ConsentChoice) => {
    setConsentChoice(choice);
    setOpen(false);
  };

  return (
    <div
      role="region"
      data-consent-pending={open === null ? "" : undefined}
      // Keeps the notice out of search result snippets now that crawlers see it in the HTML.
      data-nosnippet=""
      aria-label={t("footer.trackingChoices")}
      className="fixed inset-x-3 bottom-20 z-[60] rounded-2xl border border-slate-200 bg-white p-4 text-[13px] leading-relaxed text-slate-700 shadow-lg sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md"
    >
      <p>{t("consent.text")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose("accepted")}
          className="rounded-full border border-slate-900 bg-slate-900 px-4 py-1.5 font-semibold text-white"
        >
          {t("consent.accept")}
        </button>
        <button
          type="button"
          onClick={() => choose("declined")}
          className="rounded-full border border-slate-900 bg-white px-4 py-1.5 font-semibold text-slate-900"
        >
          {t("consent.decline")}
        </button>
        <a href={`${BUSINESS_URL}/privacy#website-analytics`} className="ml-auto text-slate-500 underline">
          {t("consent.learnMore")}
        </a>
      </div>
    </div>
  );
}
