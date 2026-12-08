import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const g = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/lib/googleTag", () => ({
  get GOOGLE_TAG_ENABLED() {
    return g.enabled;
  },
  googleEventFor: () => null,
  sendGoogleEvent: () => {},
}));

import ConsentBanner from "./ConsentBanner";
import { I18nProvider } from "@/lib/i18n/I18nContext";
import { GOOGLE_CONSENT_VERSION, openConsentChoices } from "@/lib/analytics";

const show = () => render(<I18nProvider><ConsentBanner /></I18nProvider>);
const banner = () => screen.queryByRole("region");

beforeEach(() => {
  g.enabled = true;
  localStorage.clear();
});

describe("ConsentBanner", () => {
  it("shows for a visitor who has not chosen", () => {
    show();
    expect(banner()).not.toBeNull();
  });

  it("stays hidden for a visitor who accepted under the current wording", () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    localStorage.setItem("neg_google_consent", GOOGLE_CONSENT_VERSION);
    show();
    expect(banner()).toBeNull();
  });

  it("stays hidden for a visitor who declined", () => {
    localStorage.setItem("neg_analytics_consent", "declined");
    show();
    expect(banner()).toBeNull();
  });

  it("asks once more, on production, a visitor who accepted before it mentioned Google", () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    show();
    expect(banner()).not.toBeNull();
  });

  it("does not ask again outside production, where Google is not used", () => {
    g.enabled = false;
    localStorage.setItem("neg_analytics_consent", "accepted");
    show();
    expect(banner()).toBeNull();
  });

  it("is in the server HTML, marked as pending and kept out of snippets", () => {
    const html = renderToString(<I18nProvider><ConsentBanner /></I18nProvider>);
    expect(html).toContain("data-consent-pending");
    expect(html).toContain("data-nosnippet");
  });

  it("drops the pending mark once the choice has been read, so the pre-paint rule cannot hide it", () => {
    show();
    expect(banner()!.hasAttribute("data-consent-pending")).toBe(false);
  });

  it("can be reopened, unhidden, by a visitor who had declined", () => {
    localStorage.setItem("neg_analytics_consent", "declined");
    show();
    act(() => openConsentChoices());
    expect(banner()!.hasAttribute("data-consent-pending")).toBe(false);
  });

  it("closes when a choice is made", () => {
    show();
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(banner()).toBeNull();
  });
});
