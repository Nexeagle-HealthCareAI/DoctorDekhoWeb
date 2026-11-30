import { IS_PRODUCTION_SITE, SITE_URL } from "./site";

// Google Analytics (GA4) for Doctor Dekho, driven from the CMS (Marketing → Google → Setup → Website tag).
//
// Rules:
//  * Production only. Dev and preview deployments never talk to Google, so their traffic cannot mix
//    into the real property.
//  * Opt-in: Google's tag loads only after the visitor pressed "Accept" in the consent banner. This is
//    stricter than our own first-party tracking (analytics.ts, which runs unless the visitor declined),
//    because the data goes to a third party. Declining later switches Google's storage off again.
//  * Counts only. Events carry no parameters: never the search text, the doctor, a name or a mobile
//    number (Google's rules on health data, and the CMS Privacy note).
//  * Page views are sent by us, not by Google: gtag's automatic page_view would send the full URL, and some of
//    our URLs hold an appointment id or an invitation token. We send the path only (no query string, no hash),
//    and pages with such ids or tokens show up as one placeholder page. See pageLocationFor().
//    The GA4 stream's "Enhanced measurement" must stay OFF (Analytics > Admin > Data streams): its outbound-click,
//    site-search and page-change events build their own URLs (for example the wa.me link with its text).
//  * The tag IDs come from the CMS at run time (GET {CMS}/api/v1/google/site-tag/doctordekho), so
//    changing them in the CMS needs no deploy. The CMS caches that answer for 5 minutes.

export const GOOGLE_TAG_ENABLED = IS_PRODUCTION_SITE;

/** The CMS API that serves the tag IDs. Overridable at build time; defaults to production. */
export const CMS_API_URL = (process.env.NEXT_PUBLIC_CMS_API_URL || "https://cms-api.nexeagle.com").replace(/\/+$/, "");

/** This site's key in the CMS (CMSAPI GoogleShared.Sites). */
const CMS_SITE_KEY = "doctordekho";

/** The events the CMS lists under "Action on the site" (Website tag table). */
export type GoogleEventName = "appointment_booked" | "begin_booking" | "view_doctor" | "search" | "whatsapp_click";

export interface SiteTag {
  measurementId: string;
  adsConversionId: string | null;
  /** Google Ads conversion label per event, set in the CMS. */
  eventLabels: Partial<Record<GoogleEventName, string>>;
}

type Gtag = (...args: unknown[]) => void;
type GoogleWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/;
const ADS_ID = /^AW-\d{4,20}$/;
const LABEL = /^[A-Za-z0-9_-]{1,64}$/;
const EVENT_NAMES: readonly GoogleEventName[] = ["appointment_booked", "begin_booking", "view_doctor", "search", "whatsapp_click"];

/** Pages whose address holds a token or an id, or that belong to signed-in areas: Google sees PRIVATE_PATH instead. */
const PRIVATE_PREFIXES = ["/appointments/visit", "/contribute", "/admin", "/login"];
const PRIVATE_PATH = "/private";

let active: SiteTag | null = null;
let scriptAdded = false;

/** Checks the CMS answer; anything unexpected is dropped rather than put into a script URL. */
export function parseSiteTag(body: unknown): SiteTag | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const measurementId = typeof b.measurementId === "string" ? b.measurementId.trim() : "";
  if (!MEASUREMENT_ID.test(measurementId)) return null;
  const ads = typeof b.adsConversionId === "string" ? b.adsConversionId.trim() : "";
  const eventLabels: SiteTag["eventLabels"] = {};
  if (b.eventLabels && typeof b.eventLabels === "object") {
    for (const name of EVENT_NAMES) {
      const label = (b.eventLabels as Record<string, unknown>)[name];
      if (typeof label === "string" && LABEL.test(label.trim())) eventLabels[name] = label.trim();
    }
  }
  return { measurementId, adsConversionId: ADS_ID.test(ads) ? ads : null, eventLabels };
}

/** The site's tag IDs from the CMS, or null when none are set or the CMS cannot be reached. */
export async function fetchSiteTag(fetchImpl: typeof fetch = fetch): Promise<SiteTag | null> {
  try {
    const res = await fetchImpl(`${CMS_API_URL}/api/v1/google/site-tag/${CMS_SITE_KEY}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return parseSiteTag(await res.json());
  } catch {
    return null;
  }
}

function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const w = window as GoogleWindow;
  if (!w.gtag) {
    w.dataLayer = w.dataLayer || [];
    // gtag.js reads the arguments object itself, so this must push `arguments`, not an array copy.
    w.gtag = function gtagStub() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
  }
  return w.gtag;
}

/** The path Google may see for a page: no query string or hash, and a placeholder for pages with ids or tokens. */
export function sanitizePagePath(pathname: string): string {
  const path = (pathname.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  const isPrivate = PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  return isPrivate ? PRIVATE_PATH : path;
}

/** The address of a page as Google sees it: this site's origin plus the sanitised path. */
export function pageLocationFor(pathname: string): string {
  return `${SITE_URL}${sanitizePagePath(pathname)}`;
}

/** Where the visitor came from, reduced to the origin (an earlier page's path could hold a token). */
function referrerOrigin(): string | undefined {
  try {
    return document.referrer ? new URL(document.referrer).origin : undefined;
  } catch {
    return undefined;
  }
}

function pageFields(pathname: string): Record<string, string> {
  const fields: Record<string, string> = { page_location: pageLocationFor(pathname), page_path: sanitizePagePath(pathname) };
  const referrer = referrerOrigin();
  if (referrer) fields.page_referrer = referrer;
  return fields;
}

/**
 * Starts (or resumes) Google's tag after the visitor accepted. Safe to call more than once.
 * Returns true when this call started it, so the caller sends the first page view exactly once.
 */
export function enableGoogleTag(tag: SiteTag): boolean {
  const g = gtag();
  if (!g) return false;
  const started = active === null;
  const consent = {
    analytics_storage: "granted",
    ad_storage: tag.adsConversionId ? "granted" : "denied",
    // Never personalised ads or ad-user data from a health site.
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
  if (!scriptAdded) {
    g("consent", "default", consent);
    g("js", new Date());
    // send_page_view is off: page views are sent by sendGooglePageView() with a sanitised address. The page fields
    // here make anything Google sends on its own before our first page view carry the sanitised address too.
    const here = pageFields(window.location.pathname);
    g("config", tag.measurementId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, ...here });
    if (tag.adsConversionId) g("config", tag.adsConversionId, { send_page_view: false, allow_ad_personalization_signals: false });
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tag.measurementId)}`;
    document.head.appendChild(s);
    scriptAdded = true;
  } else {
    g("consent", "update", consent);
  }
  active = tag;
  return started;
}

/** Counts one page view with the sanitised address (path only). Does nothing unless Google's tag is on. */
export function sendGooglePageView(pathname: string): void {
  if (!active) return;
  const g = gtag();
  if (!g) return;
  try {
    const fields = pageFields(pathname);
    // "set" first, so the other events sent on this page (search, view_doctor ...) carry the same address.
    g("set", fields);
    g("event", "page_view", fields);
  } catch {
    /* best-effort */
  }
}

/** The visitor declined after accepting: Google stops storing anything and no further events go out. */
export function disableGoogleTag(): void {
  if (!active) return;
  gtag()?.("consent", "update", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  active = null;
}

/** Sends one Google event (no parameters), plus its Ads conversion when the CMS gave it a label. */
export function sendGoogleEvent(name: GoogleEventName): void {
  if (!active) return;
  const g = gtag();
  if (!g) return;
  try {
    g("event", name);
    const label = active.eventLabels[name];
    if (label && active.adsConversionId) g("event", "conversion", { send_to: `${active.adsConversionId}/${label}` });
  } catch {
    /* best-effort */
  }
}

/** Which of our own funnel events (analytics.ts) count as a Google event. */
export function googleEventFor(eventType: string, metadata?: Record<string, unknown>): GoogleEventName | null {
  switch (eventType) {
    case "search_performed":
      return "search";
    case "doctor_profile_viewed":
      return "view_doctor";
    case "chat_whatsapp_handoff":
      return "whatsapp_click";
    case "booking_step_reached":
      // "visit" fires as soon as the booking panel is on screen, so the booking really starts at "details".
      if (metadata?.step === "details") return "begin_booking";
      if (metadata?.step === "done") return "appointment_booked";
      return null;
    default:
      return null;
  }
}

/** Test hook: forget what this page has loaded. */
export function resetGoogleTagForTests(): void {
  active = null;
  scriptAdded = false;
}
