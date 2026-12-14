import { describe, expect, it } from "vitest";
import { badgeHtml, badgeImageUrl, googleListingUrl, partnerGaps, unclaimedGaps, validSlug } from "./doctorLinks";
import { doctors } from "@/data/patient";
import type { UnclaimedDoctor } from "@/lib/api/unclaimedShared";

describe("doctor links", () => {
  it("tag the Google listing and badge links so visits can be counted", () => {
    expect(googleListingUrl("dr-a--1")).toMatch(/\/doctors\/dr-a--1\?utm_source=google&utm_medium=business_profile&utm_campaign=doctor-listing$/);
    expect(badgeImageUrl("dr-a--1", "hi")).toMatch(/\/api\/badge\?d=dr-a--1&lang=hi$/);
    const html = badgeHtml("dr-a--1", 'Dr "A" <script>');
    expect(html).toContain("utm_campaign=doctor-badge");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&quot;A&quot;");
    expect(validSlug("dr-a-urology-purnea--3f2a")).toBe(true);
    expect(validSlug("../etc")).toBe(false);
  });

  it("say what a profile still lacks", () => {
    const d = { ...doctors[0], photo: undefined, about: "", fee: undefined, latitude: undefined, longitude: undefined };
    expect(partnerGaps(d)).toEqual(expect.arrayContaining(["photo", "about", "fee", "map"]));
    const u: UnclaimedDoctor = {
      kind: "unclaimed", id: "u1", name: "Dr N (example)", slug: "dr-n--u1", registrationChecked: false, acceptsRequests: true,
      chambers: [{ chamberId: "c", isPrimary: true, days: [], walkInMode: "both", clinic: { clinicId: "k", name: "Clinic (example)", kind: "clinic", city: "Purnea" } }],
    } as UnclaimedDoctor;
    expect(unclaimedGaps(u)).toEqual(expect.arrayContaining(["timings", "fee", "registration", "address", "map"]));
  });
});
