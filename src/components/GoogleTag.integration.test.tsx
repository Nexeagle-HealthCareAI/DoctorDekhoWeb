import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real GoogleTag + googleTag.ts + analytics.ts together (only the router and the network are faked).
const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import GoogleTag from "./GoogleTag";
import { setConsentChoice, trackEvent } from "@/lib/analytics";
import { resetGoogleTagForTests } from "@/lib/googleTag";

type W = Window & { dataLayer?: unknown[]; gtag?: unknown };
const calls = () => ((window as W).dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
const pageViews = () => calls().filter((c) => c[0] === "event" && c[1] === "page_view");

beforeEach(() => {
  resetGoogleTagForTests();
  delete (window as W).dataLayer;
  delete (window as W).gtag;
  document.head.querySelectorAll("script[src*='googletagmanager']").forEach((s) => s.remove());
  localStorage.clear();
  nav.pathname = "/";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      String(url).includes("/google/site-tag/")
        ? new Response(JSON.stringify({ measurementId: "G-L1HR9B1250", adsConversionId: null, eventLabels: {} }), { status: 200 })
        : new Response("{}", { status: 200 }),
    ),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("Google Analytics, end to end", () => {
  it("sends nothing for a visitor who has not accepted", async () => {
    render(<GoogleTag />);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls()).toEqual([]);
  });

  it("starts after Accept, counts one sanitised page view, then our funnel events as Google events", async () => {
    nav.pathname = "/doctors/dr-noori";
    const { rerender } = render(<GoogleTag />);
    setConsentChoice("accepted");
    await waitFor(() => expect(pageViews()).toHaveLength(1));
    expect(pageViews()[0][2]).toMatchObject({ page_location: "https://doctordekho.nexeagle.com/doctors/dr-noori", page_path: "/doctors/dr-noori" });

    trackEvent("search_performed", { metadata: { query: "chest pain near me" } });
    trackEvent("booking_step_reached", { doctorId: "doc-1", metadata: { step: "visit" } }); // not a Google event
    trackEvent("booking_step_reached", { doctorId: "doc-1", metadata: { step: "done" } });
    const sent = JSON.stringify(calls());
    expect(calls().filter((c) => c[0] === "event" && c[1] === "search")).toEqual([["event", "search"]]);
    expect(calls().filter((c) => c[0] === "event" && c[1] === "appointment_booked")).toEqual([["event", "appointment_booked"]]);
    expect(calls().filter((c) => c[0] === "event" && c[1] === "begin_booking")).toEqual([]);
    expect(sent).not.toContain("chest pain");
    expect(sent).not.toContain("doc-1");

    nav.pathname = "/appointments/visit/0f8c2a1e-1111-2222-3333-444455556666";
    rerender(<GoogleTag />);
    expect(pageViews()).toHaveLength(2);
    expect(pageViews()[1][2]).toMatchObject({ page_location: "https://doctordekho.nexeagle.com/private", page_path: "/private" });
    expect(JSON.stringify(calls())).not.toContain("0f8c2a1e");
  });

  it("stops everything after a later Decline", async () => {
    render(<GoogleTag />);
    setConsentChoice("accepted");
    await waitFor(() => expect(pageViews()).toHaveLength(1));
    setConsentChoice("declined");
    const before = calls().length;
    trackEvent("search_performed");
    expect(calls().slice(before)).toEqual([]);
    expect(calls()[before - 1]).toEqual(["consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }]);
  });

  it("does not start for a visitor who accepted before the banner mentioned Google", async () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    render(<GoogleTag />);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls()).toEqual([]);
    // Our own tracking is untouched by this: it still runs for that visitor.
  });
});
