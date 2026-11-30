"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { CONSENT_CHANGED_EVENT, getConsentChoice, hasGoogleConsent, type ConsentChoice } from "@/lib/analytics";
import { isAutomatedBrowser } from "@/lib/botUserAgent";
import { GOOGLE_TAG_ENABLED, disableGoogleTag, enableGoogleTag, fetchSiteTag, sendGooglePageView } from "@/lib/googleTag";

// Loads Google Analytics once the visitor has accepted tracking under the banner wording that mentions it
// (hasGoogleConsent), counts a page view on every page change, and switches Google off if they decline later.
// Renders nothing. See src/lib/googleTag.ts for the rules.
export default function GoogleTag() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    if (!GOOGLE_TAG_ENABLED || isAutomatedBrowser()) return;
    let cancelled = false;

    const apply = async (choice: ConsentChoice | null) => {
      if (choice !== "accepted" || !hasGoogleConsent()) {
        disableGoogleTag();
        return;
      }
      const tag = await fetchSiteTag();
      // The visitor may have changed their mind while the CMS was answering.
      if (cancelled || !tag || getConsentChoice() !== "accepted" || !hasGoogleConsent()) return;
      // The page the visitor is on now (the first page view), only when this call actually started Google.
      if (enableGoogleTag(tag)) sendGooglePageView(pathRef.current ?? "/");
    };

    void apply(getConsentChoice());
    const onChange = (e: Event) => void apply((e as CustomEvent<ConsentChoice>).detail ?? getConsentChoice());
    window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    };
  }, []);

  // Every later page change. Does nothing while Google is off, and on the first render Google is not on yet.
  useEffect(() => {
    sendGooglePageView(pathname ?? "/");
  }, [pathname]);

  return null;
}
