import { beforeEach, describe, expect, it } from "vitest";
import { consentPrepaintScript } from "./consentPrepaint";
import { getConsentChoice, needsGoogleConsent, GOOGLE_CONSENT_VERSION } from "./analytics";

const settled = (googleEnabled: boolean) => {
  document.documentElement.removeAttribute("data-consent-settled");
  new Function(consentPrepaintScript(googleEnabled))();
  return document.documentElement.hasAttribute("data-consent-settled");
};

beforeEach(() => localStorage.clear());

describe("consentPrepaintScript", () => {
  const choices = [null, "accepted", "declined", "something-else"];
  const googleValues = [null, GOOGLE_CONSENT_VERSION, "0"];

  for (const googleEnabled of [true, false])
    for (const choice of choices)
      for (const google of googleValues)
        it(`hides exactly when the banner would not ask (google=${googleEnabled}, choice=${choice}, version=${google})`, () => {
          if (choice) localStorage.setItem("neg_analytics_consent", choice);
          if (google) localStorage.setItem("neg_google_consent", google);
          const bannerAsks = getConsentChoice() === null || (googleEnabled && needsGoogleConsent());
          expect(settled(googleEnabled)).toBe(!bannerAsks);
        });
});
