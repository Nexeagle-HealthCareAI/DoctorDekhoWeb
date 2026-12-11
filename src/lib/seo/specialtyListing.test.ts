import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import RelatedLinksSection from "@/components/patient/RelatedLinksSection";
import { doctorLabel } from "@/lib/seo/titles";
import { buildSpecialtyAreaFaq } from "./conditionCityFaq";
import { doctorListSchema, relatedLinks } from "./specialtyListing";

const d = (o: Partial<Doctor>) => ({ id: "1", name: "Dr A", specialty: "Urologist", languages: [], focusAreas: [], ...o }) as unknown as Doctor;

describe("doctorListSchema", () => {
  it("lists the doctors in order, each with its own page", () => {
    const s = doctorListSchema({ name: "Urologists in Purnea", doctors: [d({ id: "1", name: "Dr A" }), d({ id: "2", name: "Dr B" })], slugs: new Map([["1", "dr-a-urology-purnea"], ["2", "dr-b-urology-purnea"]]), siteUrl: "https://x.test" });
    expect(s?.["@type"]).toBe("ItemList");
    expect(s?.numberOfItems).toBe(2);
    expect(s?.itemListElement[1]).toMatchObject({ position: 2, name: "Dr B", url: "https://x.test/doctors/dr-b-urology-purnea" });
  });
  it("is left out when no doctor is listed", () => {
    expect(doctorListSchema({ name: "n", doctors: [], slugs: new Map(), siteUrl: "https://x.test" })).toBeNull();
  });
});

describe("relatedLinks", () => {
  const doctors = [
    d({ hospitalName: "Glisan Akbari Super Speciality Hospital", focusAreas: ["Consultant Urologist", "Laproscopic Surgeon"] }),
    d({ id: "2", hospitalName: "Glisan Akbari Super Speciality Hospital", focusAreas: ["Consultant Urologist", "Trauma"] }),
  ];
  it("links each hospital once, to the address its page uses", () => {
    expect(relatedLinks({ doctors, cityId: "purnea-bihar", cityLabel: "Purnea (Purnia)" }).hospitals).toEqual([
      { label: "Glisan Akbari Super Speciality Hospital", href: "/hospitals/glisan-akbari-super-speciality-hospital" },
    ]);
  });
  it("links each focus area once, worded like its own page, with spelling corrected", () => {
    const c = relatedLinks({ doctors, cityId: "purnea-bihar", cityLabel: "Purnea (Purnia)" }).conditions;
    expect(c.map((x) => x.href)).toEqual(["/conditions/consultant-urologist/purnea-bihar", "/conditions/laproscopic-surgeon/purnea-bihar", "/conditions/trauma/purnea-bihar"]);
    expect(c[0].label).toBe("Consultant Urologists in Purnea (Purnia)");
    expect(c[1].label).toBe("Laparoscopic Surgeons in Purnea (Purnia)");
    expect(c[2].label).toBe("Doctors for Trauma in Purnea (Purnia)");
  });
  it("gives nothing for a doctor with no hospital or focus area", () => {
    expect(relatedLinks({ doctors: [d({})], cityId: "c", cityLabel: "C" })).toEqual({ hospitals: [], conditions: [] });
  });
});

describe("speciality FAQ wording", () => {
  it("says 'a Urologist', never 'a Urology', when given the doctor label", () => {
    const faqs = buildSpecialtyAreaFaq({ specialty: doctorLabel("urology", "Urology"), plural: "Urologists", where: "Purnea, Bihar", doctors: [d({ hospitalName: "Glisan", fee: 500 })] });
    const text = faqs.map((f) => f.q).join("|");
    expect(text).toContain("Where can I consult a Urologist in Purnea, Bihar?");
    expect(text).not.toMatch(/a Urology\b/);
  });
});

describe("RelatedLinksSection", () => {
  it("shows each group as links", () => {
    render(RelatedLinksSection({ hospitals: [{ label: "H", href: "/hospitals/h" }], conditions: [], guides: [{ label: "G", href: "/health/conditions/g" }] }));
    expect(screen.getByText("H").getAttribute("href")).toBe("/hospitals/h");
    expect(screen.getByText("G").getAttribute("href")).toBe("/health/conditions/g");
    expect(screen.queryByText("Related searches")).toBeNull();
  });
  it("renders nothing without links", () => {
    expect(RelatedLinksSection({ hospitals: [], conditions: [], guides: [] })).toBeNull();
  });
});
