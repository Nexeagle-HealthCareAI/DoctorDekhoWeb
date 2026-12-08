import { CONSENT_KEY, GOOGLE_CONSENT_KEY, GOOGLE_CONSENT_VERSION } from "@/lib/consentKeys";

/**
 * The consent banner is in the server HTML, which cannot know what this browser already chose. This script runs
 * in <head>, before the first paint, and marks <html> when there is nothing to ask, so a returning visitor never
 * sees the banner flash. The CSS rule for [data-consent-pending] is in src/index.css.
 *
 * It must agree with the check in ConsentBanner (no choice yet, or accepted before Google was mentioned where
 * Google is used); consentPrepaint.test.ts holds the two together.
 */
export function consentPrepaintScript(googleEnabled: boolean): string {
  const [key, googleKey, version] = [CONSENT_KEY, GOOGLE_CONSENT_KEY, GOOGLE_CONSENT_VERSION].map((v) => JSON.stringify(v));
  return `try{var c=localStorage.getItem(${key});if(c==="declined"||(c==="accepted"&&(!${googleEnabled}||localStorage.getItem(${googleKey})===${version})))document.documentElement.setAttribute("data-consent-settled","")}catch(e){}`;
}
