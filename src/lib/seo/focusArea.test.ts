import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import { buildFocusAreaFaq, focusAreaDescription, focusAreaHeading, focusAreaInfo, focusAreaTitleArea, focusAreaTitleCity, fixSpelling, resolveFocusArea } from "./focusArea";

const doc = (focusAreas: string[]) => ({ name: "Dr A", specialty: "Urologist", languages: [], focusAreas }) as unknown as Doctor;

describe("focusAreaInfo", () => {
  it("treats a kind of doctor as a role and pluralises it", () => {
    for (const n of ["Andrologist", "Laser Surgeon", "Intensivist", "Consultant Urologist", "Infertility Specialist"]) {
      const i = focusAreaInfo(n);
      expect(i.isRole, n).toBe(true);
      expect(i.plural).toBe(`${n}s`);
    }
  });
  it("treats a field as a field, left as is", () => {
    for (const n of ["Trauma", "Arthroplasty", "Orthodontics", "Intensive Critical Care"]) {
      const i = focusAreaInfo(n);
      expect(i.isRole, n).toBe(false);
      expect(i.plural).toBe(n);
    }
  });
  it("corrects the misspellings hospitals typed, keeping capitals", () => {
    expect(fixSpelling("Laproscopic and Kidney Transplant Surgeon")).toBe("Laparoscopic and Kidney Transplant Surgeon");
    expect(fixSpelling("New Born and Child Specilist")).toBe("New Born and Child Specialist");
    expect(fixSpelling("arthoscopy")).toBe("arthroscopy");
    expect(fixSpelling("Cardiology")).toBe("Cardiology");
  });
});

describe("resolveFocusArea", () => {
  it("uses the name as a hospital typed it, with spelling fixed", () => {
    const i = resolveFocusArea([doc(["Laproscopic Surgeon"])], "laproscopic-surgeon");
    expect(i.label).toBe("Laparoscopic Surgeon");
    expect(i.plural).toBe("Laparoscopic Surgeons");
  });
  it("falls back to the address words when no doctor carries it", () => {
    expect(resolveFocusArea([doc([])], "kidney-stones").label).toBe("Kidney Stones");
  });
});

describe("wording", () => {
  const role = focusAreaInfo("Andrologist");
  const field = focusAreaInfo("Trauma");
  it("words a role like a speciality page", () => {
    expect(focusAreaHeading(role, "Purnea, Bihar")).toBe("Andrologists in Purnea, Bihar");
    expect(focusAreaTitleCity(role, "Purnea", "Bihar")).toContain("Andrologists in Purnea");
    expect(focusAreaTitleArea(role, "Line Bazar", "Purnea")).toContain("Andrologists in Line Bazar");
    expect(focusAreaDescription(role, "Purnea, Bihar")).toContain("Find Andrologists in Purnea, Bihar");
  });
  it("keeps 'Doctors for' for a field", () => {
    expect(focusAreaHeading(field, "Purnea, Bihar")).toBe("Doctors for Trauma in Purnea, Bihar");
    expect(focusAreaTitleCity(field, "Purnea", "Bihar")).toContain("Doctors for Trauma in Purnea");
  });
  it("asks the questions in the matching wording, with the right article", () => {
    const qs = buildFocusAreaFaq(role, "Purnea, Bihar", [doc([])]).map((f) => f.q);
    expect(qs).toContain("Which Andrologists are listed in Purnea, Bihar?");
    expect(qs).toContain("How do I book an Andrologist in Purnea, Bihar?");
    expect(buildFocusAreaFaq(focusAreaInfo("Urologist"), "Purnea, Bihar", [doc([])]).map((f) => f.q)).toContain("How do I book a Urologist in Purnea, Bihar?");
    expect(buildFocusAreaFaq(field, "Purnea, Bihar", [doc([])])[0].q).toBe("Which doctors treat Trauma in Purnea, Bihar?");
  });
});
