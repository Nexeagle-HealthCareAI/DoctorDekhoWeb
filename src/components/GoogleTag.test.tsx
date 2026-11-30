import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const g = vi.hoisted(() => ({
  enabled: true,
  fetchSiteTag: vi.fn(),
  enableGoogleTag: vi.fn(),
  disableGoogleTag: vi.fn(),
}));

vi.mock("@/lib/googleTag", () => ({
  get GOOGLE_TAG_ENABLED() {
    return g.enabled;
  },
  fetchSiteTag: g.fetchSiteTag,
  enableGoogleTag: g.enableGoogleTag,
  disableGoogleTag: g.disableGoogleTag,
  googleEventFor: () => null,
  sendGoogleEvent: () => {},
}));

import GoogleTag from "./GoogleTag";
import { setConsentChoice } from "@/lib/analytics";

const TAG = { measurementId: "G-L1HR9B1250", adsConversionId: null, eventLabels: {} };

beforeEach(() => {
  g.enabled = true;
  g.fetchSiteTag.mockReset().mockResolvedValue(TAG);
  g.enableGoogleTag.mockReset();
  g.disableGoogleTag.mockReset();
  localStorage.clear();
});

describe("GoogleTag", () => {
  it("does not load Google before the visitor chooses", async () => {
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });

  it("loads Google for a visitor who accepted earlier", async () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    render(<GoogleTag />);
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalledWith(TAG));
  });

  it("loads on Accept and switches off on a later Decline", async () => {
    render(<GoogleTag />);
    act(() => setConsentChoice("accepted"));
    await waitFor(() => expect(g.enableGoogleTag).toHaveBeenCalledTimes(1));
    act(() => setConsentChoice("declined"));
    expect(g.disableGoogleTag).toHaveBeenCalled();
  });

  it("never loads for a visitor who declined", async () => {
    localStorage.setItem("neg_analytics_consent", "declined");
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
  });

  it("does nothing outside production", async () => {
    g.enabled = false;
    localStorage.setItem("neg_analytics_consent", "accepted");
    render(<GoogleTag />);
    await Promise.resolve();
    expect(g.fetchSiteTag).not.toHaveBeenCalled();
  });

  it("does nothing when the CMS has no tag", async () => {
    g.fetchSiteTag.mockResolvedValue(null);
    localStorage.setItem("neg_analytics_consent", "accepted");
    render(<GoogleTag />);
    await waitFor(() => expect(g.fetchSiteTag).toHaveBeenCalled());
    expect(g.enableGoogleTag).not.toHaveBeenCalled();
  });
});
