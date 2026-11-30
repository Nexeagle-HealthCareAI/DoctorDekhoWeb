import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  disableGoogleTag,
  enableGoogleTag,
  fetchSiteTag,
  googleEventFor,
  pageLocationFor,
  parseSiteTag,
  resetGoogleTagForTests,
  sanitizePagePath,
  sendGoogleEvent,
  sendGooglePageView,
  GOOGLE_TAG_ENABLED,
  type SiteTag,
} from "./googleTag";

type W = Window & { dataLayer?: unknown[]; gtag?: unknown };

/** dataLayer entries as plain arrays (gtag pushes `arguments` objects). */
const calls = () => ((window as W).dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));

const TAG: SiteTag = { measurementId: "G-L1HR9B1250", adsConversionId: null, eventLabels: {} };

beforeEach(() => {
  resetGoogleTagForTests();
  delete (window as W).dataLayer;
  delete (window as W).gtag;
  document.head.querySelectorAll("script[src*='googletagmanager']").forEach((s) => s.remove());
});

afterEach(() => vi.restoreAllMocks());

describe("parseSiteTag", () => {
  it("accepts the CMS answer", () => {
    expect(parseSiteTag({ measurementId: "G-L1HR9B1250", adsConversionId: null, eventLabels: {} })).toEqual(TAG);
  });

  it("rejects a missing or malformed measurement ID", () => {
    expect(parseSiteTag(null)).toBeNull();
    expect(parseSiteTag({ measurementId: "" })).toBeNull();
    expect(parseSiteTag({ measurementId: "G-1\"><script>" })).toBeNull();
    expect(parseSiteTag({ measurementId: "UA-12345-1" })).toBeNull();
  });

  it("keeps only valid Ads IDs and labels for known events", () => {
    const t = parseSiteTag({
      measurementId: "G-ABCD1234",
      adsConversionId: "AW-123456789",
      eventLabels: { appointment_booked: "abcDEF_12", search: "bad label!", something_else: "x" },
    });
    expect(t).toEqual({ measurementId: "G-ABCD1234", adsConversionId: "AW-123456789", eventLabels: { appointment_booked: "abcDEF_12" } });
    expect(parseSiteTag({ measurementId: "G-ABCD1234", adsConversionId: "nope" })?.adsConversionId).toBeNull();
  });
});

describe("fetchSiteTag", () => {
  it("reads the Doctor Dekho tag from the CMS", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ measurementId: "G-L1HR9B1250", eventLabels: {} }) });
    expect(await fetchSiteTag(f as unknown as typeof fetch)).toEqual(TAG);
    expect(f.mock.calls[0][0]).toBe("https://cms-api.nexeagle.com/api/v1/google/site-tag/doctordekho");
  });

  it("gives null when the CMS has no tag or cannot be reached", async () => {
    expect(await fetchSiteTag(vi.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch)).toBeNull();
    expect(await fetchSiteTag(vi.fn().mockRejectedValue(new Error("down")) as unknown as typeof fetch)).toBeNull();
  });
});

describe("googleEventFor", () => {
  it("maps our funnel events to the CMS's Google events", () => {
    expect(googleEventFor("search_performed")).toBe("search");
    expect(googleEventFor("doctor_profile_viewed")).toBe("view_doctor");
    expect(googleEventFor("chat_whatsapp_handoff")).toBe("whatsapp_click");
    expect(googleEventFor("booking_step_reached", { step: "details" })).toBe("begin_booking");
    expect(googleEventFor("booking_step_reached", { step: "done" })).toBe("appointment_booked");
  });

  it("ignores everything else, including the booking panel merely being on screen", () => {
    expect(googleEventFor("booking_step_reached", { step: "visit" })).toBeNull();
    expect(googleEventFor("otp_verified")).toBeNull();
    expect(googleEventFor("chat_widget_opened")).toBeNull();
  });
});

describe("enable / send / disable", () => {
  it("sends nothing before the tag is enabled", () => {
    sendGoogleEvent("search");
    expect(calls()).toEqual([]);
  });

  it("sets consent before config, loads gtag.js once, keeps ads personalisation off, and turns Google's own page_view off", () => {
    expect(enableGoogleTag(TAG)).toBe(true);
    expect(enableGoogleTag(TAG)).toBe(false);
    const c = calls();
    expect(c[0]).toEqual(["consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }]);
    expect(c[1][0]).toBe("js");
    expect(c[2]).toEqual([
      "config",
      "G-L1HR9B1250",
      {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: "https://doctordekho.nexeagle.com/",
        page_path: "/",
      },
    ]);
    expect(c[3][0]).toBe("consent");
    expect(c[3][1]).toBe("update");
    const scripts = document.head.querySelectorAll("script[src*='googletagmanager']");
    expect(scripts).toHaveLength(1);
    expect((scripts[0] as HTMLScriptElement).src).toBe("https://www.googletagmanager.com/gtag/js?id=G-L1HR9B1250");
  });

  it("sends events with no parameters, plus the Ads conversion when labelled", () => {
    enableGoogleTag({ measurementId: "G-ABCD1234", adsConversionId: "AW-111", eventLabels: { appointment_booked: "lbl" } });
    const before = calls().length;
    sendGoogleEvent("search");
    sendGoogleEvent("appointment_booked");
    expect(calls().slice(before)).toEqual([
      ["event", "search"],
      ["event", "appointment_booked"],
      ["event", "conversion", { send_to: "AW-111/lbl" }],
    ]);
  });

  it("stops storage and events after the visitor declines", () => {
    enableGoogleTag(TAG);
    disableGoogleTag();
    const before = calls().length;
    sendGoogleEvent("view_doctor");
    expect(calls().slice(before)).toEqual([]);
    expect(calls()[before - 1]).toEqual(["consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }]);
  });
});

describe("GOOGLE_TAG_ENABLED", () => {
  it("is on for the production origin (the default when NEXT_PUBLIC_SITE_URL is unset)", () => {
    expect(GOOGLE_TAG_ENABLED).toBe(!process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "").toLowerCase() === "https://doctordekho.nexeagle.com");
  });
});

describe("page addresses Google may see", () => {
  it("keeps the path and drops the query string and hash", () => {
    expect(sanitizePagePath("/doctors/dr-noori")).toBe("/doctors/dr-noori");
    expect(sanitizePagePath("/?q=chest%20pain")).toBe("/");
    expect(sanitizePagePath("/specialties/urology/purnea-bihar#faq")).toBe("/specialties/urology/purnea-bihar");
    expect(sanitizePagePath("/doctors/")).toBe("/doctors");
    expect(sanitizePagePath("")).toBe("/");
  });

  it("replaces pages whose address holds a token or an id", () => {
    for (const path of [
      "/appointments/visit/0f8c2a1e-1111-2222-3333-444455556666",
      "/contribute/invite/abc123token",
      "/contribute/sso?token=secret",
      "/contribute",
      "/login",
      "/admin/health-wiki/42",
    ]) {
      expect(sanitizePagePath(path)).toBe("/private");
    }
  });

  it("does not mistake a similar public page for a private one", () => {
    expect(sanitizePagePath("/appointments")).toBe("/appointments");
    expect(sanitizePagePath("/contributors-list")).toBe("/contributors-list");
    expect(sanitizePagePath("/loginhelp")).toBe("/loginhelp");
  });

  it("builds the address from this site's origin", () => {
    expect(pageLocationFor("/doctors/dr-noori?x=1")).toBe("https://doctordekho.nexeagle.com/doctors/dr-noori");
    expect(pageLocationFor("/contribute/invite/tok")).toBe("https://doctordekho.nexeagle.com/private");
  });
});

describe("sendGooglePageView", () => {
  it("does nothing before the tag is on", () => {
    sendGooglePageView("/doctors/dr-noori");
    expect(calls()).toEqual([]);
  });

  it("sets the address for the page's other events, then counts the page view, path only", () => {
    enableGoogleTag(TAG);
    const before = calls().length;
    sendGooglePageView("/?q=chest%20pain");
    const fields = { page_location: "https://doctordekho.nexeagle.com/", page_path: "/" };
    expect(calls().slice(before)).toEqual([["set", fields], ["event", "page_view", fields]]);
  });

  it("never sends a token or an id", () => {
    enableGoogleTag(TAG);
    sendGooglePageView("/appointments/visit/0f8c2a1e-1111-2222-3333-444455556666");
    sendGooglePageView("/contribute/sso?token=secret");
    const sent = JSON.stringify(calls());
    expect(sent).not.toContain("0f8c2a1e");
    expect(sent).not.toContain("secret");
    expect(sent).toContain("/private");
  });

  it("reduces the referrer to its origin", () => {
    Object.defineProperty(document, "referrer", { value: "https://www.google.com/search?q=urologist+purnia", configurable: true });
    try {
      enableGoogleTag(TAG);
      const before = calls().length;
      sendGooglePageView("/");
      const event = calls().slice(before)[1];
      expect(event[2]).toMatchObject({ page_referrer: "https://www.google.com" });
    } finally {
      Object.defineProperty(document, "referrer", { value: "", configurable: true });
    }
  });
});
