"use client";

import { useEffect } from "react";
import { CONSENT_CHANGED_EVENT, getConsentChoice, type ConsentChoice } from "@/lib/analytics";
import { isAutomatedBrowser } from "@/lib/botUserAgent";
import { GOOGLE_TAG_ENABLED, disableGoogleTag, enableGoogleTag, fetchSiteTag } from "@/lib/googleTag";

// Loads Google Analytics once the visitor has accepted tracking, and switches it off if they decline
// later. Renders nothing. See src/lib/googleTag.ts for the rules.
export default function GoogleTag() {
  useEffect(() => {
    if (!GOOGLE_TAG_ENABLED || isAutomatedBrowser()) return;
    let cancelled = false;

    const apply = async (choice: ConsentChoice | null) => {
      if (choice !== "accepted") {
        disableGoogleTag();
        return;
      }
      const tag = await fetchSiteTag();
      // The visitor may have changed their mind while the CMS was answering.
      if (cancelled || !tag || getConsentChoice() !== "accepted") return;
      enableGoogleTag(tag);
    };

    void apply(getConsentChoice());
    const onChange = (e: Event) => void apply((e as CustomEvent<ConsentChoice>).detail ?? getConsentChoice());
    window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    };
  }, []);

  return null;
}
