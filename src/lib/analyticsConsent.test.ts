import { beforeEach, describe, expect, it } from "vitest";
import {
  GOOGLE_CONSENT_VERSION,
  getConsentChoice,
  hasGoogleConsent,
  isTrackingAllowed,
  needsGoogleConsent,
  setConsentChoice,
} from "./analytics";

beforeEach(() => localStorage.clear());

describe("Google consent", () => {
  it("is not given before the visitor chooses", () => {
    expect(hasGoogleConsent()).toBe(false);
    expect(needsGoogleConsent()).toBe(false);
  });

  it("is given by Accept, under the current wording version", () => {
    setConsentChoice("accepted");
    expect(hasGoogleConsent()).toBe(true);
    expect(needsGoogleConsent()).toBe(false);
    expect(localStorage.getItem("neg_google_consent")).toBe(GOOGLE_CONSENT_VERSION);
  });

  it("is taken away by Decline", () => {
    setConsentChoice("accepted");
    setConsentChoice("declined");
    expect(hasGoogleConsent()).toBe(false);
    expect(needsGoogleConsent()).toBe(false);
    expect(localStorage.getItem("neg_google_consent")).toBeNull();
  });

  it("is not given by an Accept from before the banner mentioned Google, but that visitor is asked again", () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    expect(hasGoogleConsent()).toBe(false);
    expect(needsGoogleConsent()).toBe(true);
    // Our own tracking carries on for them, exactly as before.
    expect(getConsentChoice()).toBe("accepted");
    expect(isTrackingAllowed()).toBe(true);
  });

  it("is not given by consent recorded under another wording version", () => {
    localStorage.setItem("neg_analytics_consent", "accepted");
    localStorage.setItem("neg_google_consent", "0");
    expect(hasGoogleConsent()).toBe(false);
    expect(needsGoogleConsent()).toBe(true);
  });
});
