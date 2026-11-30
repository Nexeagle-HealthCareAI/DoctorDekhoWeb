import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const g = vi.hoisted(() => ({
  enabled: true,
  pathname: "/",
  started: true,
  fetchSiteTag: vi.fn(),
  enableGoogleTag: vi.fn(),
  disableGoogleTag: vi.fn(),
  sendGooglePageView: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => g.pathname }));
vi.mock("@/lib/googleTag", () => ({
  get GOOGLE_TAG_ENABLED() {
    return g.enabled;
  },
  fetchSiteTag: g.fetchSiteTag,
  enableGoogleTag: g.enableGoogleTag,
  disableGoogleTag: g.disableGoogleTag,
  sendGooglePageView: g.sendGooglePageView,
  googleEventFor: () => null,
  sendGoogleEvent: () => {},
}));

import GoogleTag from "./GoogleTag";
import { GOOGLE_CONSENT_VERSION, setConsentChoice } from "@/lib/analytics";

const TAG = { measurementId: "G-L1HR9B1250", adsConversionId: null, eventLabels: {} };
const acceptedUnderNewWording = () => {
  localStorage.setItem("neg_analytics_consent", "accepted");
  localStorage.setItem("neg_google_consent", GOOGLE_CONSENT_VERSION);
};

beforeEach(() => {
  g.enabled = true;
  g.pathname = "/";
  g.started = true;
  g.fetchSiteTag.mockReset().mockResolvedValue(TAG);
  g.enableGoogleTag.mockReset().mockImplementation(() => g.started);
  g.disableGoogleTag.mockReset();
  g.sendGooglePageView.mockReset();
  localStorage.clear();
});

describe("GoogleTag", () => {
  it("does not load Google before the visitor chooses", async () => {
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });

  it("loads Google for a visitor who accepted under the new wording, and counts the page they are on", async () => {
    acceptedUnderNewWording();
    g.pathname = "/doctors/dr-noori";
    render(<GoogleTag />);
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalledWith(TAG));
    expect(g.sendGooglePageView).toHaveBeenCalledWith("/doctors/dr-noori");
  });

  it("does NOT load Google for a visitor who accepted before the banner mentioned it", async () => {
    localStorage.setItem("neg_analytics_consent", "accepted"); // old wording: no Google consent stored
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });

  it("does NOT load Google for consent given under a different wording version", async () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    localStorage.setItem("neg_google_consent", "0");
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });

  it("loads on Accept and switches off on a later Decline", async () => {
    render(<GoogleTag />);
    act(() => setConsentChoice("accepted"));
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalledTimes(1));
    act(() => setConsentChoice("declined"));
    expect(g.disableGoogleTag).toHaveBeenCalled();
  });

  it("sends the first page view only when this call actually started Google", async () => {
    acceptedUnderNewWording();
    g.pathname = "/doctors/dr-noori";
    g.started = false; // Google was already running: no second "first" page view
    render(<GoogleTag />);
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalled());
    // The only call is the page-change effect on mount (which does nothing while Google is off).
    expect(g.sendGooglePageView).toHaveBeenCalledTimes(1);
  });

  it("counts a page view on every later page change", async () => {
    acceptedUnderNewWording();
    const { rerender } = render(<GoogleTag />);
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalled());
    g.sendGooglePageView.mockClear();
    g.pathname = "/specialties/urology";
    rerender(<GoogleTag />);
    expect(g.sendGooglePageView).toHaveBeenCalledWith("/specialties/urology");
  });

  it("never loads for a visitor who declined", async () => {
    localStorage.setItem("neg_analytics_consent", "declined");
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
  });

  it("does nothing outside production", async () => {
    g.enabled = false;
    acceptedUnderNewWording();
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
  });

  it("does nothing when the CMS has no tag", async () => {
    g.fetchSiteTag.mockResolvedValue(null);
    acceptedUnderNewWording();
    render(<GoogleTag />);
    await waitFor(() => expect(g.fetchSiteTag).toHaveBeenCalled());
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });
});
