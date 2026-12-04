import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import { specialties } from "@/data/patient";
import { CONDITION_SPECIALTY, articleForListing, doctorsLinkForCondition, specialtyIdForCondition } from "./conditionSpecialty";
import type { HealthArticle } from "./types";

const ids = specialties.map((s) => s.id);
const city = { id: "purnea-bihar", name: "Purnea", state: "Bihar" };
const doc = (o: Partial<Doctor>) => ({ name: "Dr A", city: "Purnea", state: "Bihar", focusAreas: [], languages: [], ...o }) as unknown as Doctor;
const art = (slug: string, cond: string | null): HealthArticle => ({ slug, title: `T ${slug}`, relatedConditionSlug: cond }) as unknown as HealthArticle;

describe("the draft mapping", () => {
  it("only names specialities that exist", () => {
    for (const [cond, id] of Object.entries(CONDITION_SPECIALTY)) expect(ids, cond).toContain(id);
  });
  it("covers every condition the article editor offers", () => {
    for (const c of ["diabetes", "hypertension", "thyroid", "asthma", "pcos", "heart-disease", "arthritis", "migraine"]) expect(CONDITION_SPECIALTY[c], c).toBeTruthy();
  });
});

describe("specialtyIdForCondition", () => {
  it("maps a condition, accepts a speciality id as is, and gives up otherwise", () => {
    expect(specialtyIdForCondition("diabetes", ids)).toBe("endocrinology");
    expect(specialtyIdForCondition("nephrology", ids)).toBe("nephrology");
    expect(specialtyIdForCondition("knee-pain", ids)).toBeNull();
    expect(specialtyIdForCondition(null, ids)).toBeNull();
  });
});

describe("doctorsLinkForCondition", () => {
  const args = (slug: string, doctors: Doctor[]) => ({ slug, doctors, city, specialtyIds: ids });
  it("goes to the speciality page for the town when doctors are listed there", () => {
    expect(doctorsLinkForCondition(args("urology", [doc({ specialtyId: "urology" })]))).toBe("/specialties/urology/purnea-bihar");
  });
  it("falls back to the speciality across the site when none is in the town", () => {
    expect(doctorsLinkForCondition(args("urology", [doc({ specialtyId: "urology", city: "Kolkata", state: "West Bengal" })]))).toBe("/specialties/urology");
  });
  it("uses a doctor's focus area when the word is one", () => {
    expect(doctorsLinkForCondition(args("andrologist", [doc({ specialtyId: "urology", focusAreas: ["Andrologist"] })]))).toBe("/conditions/andrologist/purnea-bihar");
  });
  it("gives no link rather than a link to an empty page", () => {
    expect(doctorsLinkForCondition(args("urology", []))).toBeNull();
    expect(doctorsLinkForCondition(args("knee-pain", [doc({ specialtyId: "urology" })]))).toBeNull();
    expect(doctorsLinkForCondition(args("", [doc({})]))).toBeNull();
  });
});

describe("articleForListing", () => {
  const articles = [art("a-asthma", "asthma"), art("b-urology", "urology"), art("c-none", null)];
  it("finds an article whose condition maps to a speciality listed on the page", () => {
    expect(articleForListing({ articles, specialtyIds: ["urology"], knownSpecialtyIds: ids })).toEqual({ href: "/health/conditions/b-urology", title: "T b-urology" });
  });
  it("prefers an article for the page's own condition word", () => {
    expect(articleForListing({ articles, specialtyIds: ["urology"], knownSpecialtyIds: ids, conditionSlug: "asthma" })?.href).toBe("/health/conditions/a-asthma");
  });
  it("finds nothing when no article fits", () => {
    expect(articleForListing({ articles, specialtyIds: ["dermatology"], knownSpecialtyIds: ids })).toBeNull();
  });
});
