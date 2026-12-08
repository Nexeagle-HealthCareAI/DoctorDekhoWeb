// No "use client" here on purpose: the server layout needs these real values for the pre-paint script
// (consentPrepaint.ts), and a "use client" module would hand it client references instead.

export const CONSENT_KEY = "neg_analytics_consent";     // "accepted" | "declined"
export const GOOGLE_CONSENT_KEY = "neg_google_consent"; // GOOGLE_CONSENT_VERSION the visitor accepted under
/**
 * Google Analytics (src/lib/googleTag.ts) loads only for a visitor who accepted while the banner already said
 * Google Analytics counts visits too. Visitors who accepted before that wording existed said yes to something
 * else, so they are asked once more. Bump this when the banner's wording about Google changes.
 */
export const GOOGLE_CONSENT_VERSION = "1";
