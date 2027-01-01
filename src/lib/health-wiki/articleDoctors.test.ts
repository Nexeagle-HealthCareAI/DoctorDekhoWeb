import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import { doctorsForArticle } from "./articleDoctors";
import type { ArticlePerson, HealthArticle } from "./types";

const city = { name: "Purnea", state: "Bihar" };
const doctor = (id: string, specialtyId: string, town = "Purnea") => ({ id, name: `Dr ${id}`, specialtyId, specialty: specialtyId, city: town, state: "Bihar", focusAreas: [] }) as unknown as Doctor;
const person = (doctorId: string | null) => ({ id: `p-${doctorId}`, name: "x", kind: "HOSPITAL_DOCTOR", doctorId }) as ArticlePerson;
const article = (over: Partial<HealthArticle>) => ({ slug: "a", type: "MEDICAL", relatedConditionSlug: "urology", author: null, reviewer: null, ...over }) as HealthArticle;
const all = [doctor("u1", "urology"), doctor("u2", "urology"), doctor("g1", "general"), doctor("u3", "urology", "Kishanganj")];
const ids = (r: ReturnType<typeof doctorsForArticle>) => r?.doctors.map((d) => d.id);

describe("doctorsForArticle", () => {
  it("offers the doctor who wrote the guide, and nobody beside them", () => {
    const r = doctorsForArticle(article({ author: person("U2"), reviewer: person("g1") }), all, city);
    expect(ids(r)).toEqual(["u2"]);
    expect(r?.heading).toBe("See the doctor who wrote this");
  });
  it("offers the doctor who checked it when the writer cannot be booked", () => {
    const r = doctorsForArticle(article({ author: person(null), reviewer: person("g1") }), all, city);
    expect(ids(r)).toEqual(["g1"]);
    expect(r?.heading).toBe("See the doctor who checked this");
  });
  it("else offers doctors in town who treat it, with a link to a page that lists them", () => {
    const r = doctorsForArticle(article({ reviewer: person("left-the-site") }), all, city);
    expect(ids(r)).toEqual(["u1", "u2"]);
    expect(r?.more).toBe("/specialties/urology/purnea-bihar");
  });
  it("offers nobody in particular when nobody fits, and no doctors under sector writing", () => {
    expect(doctorsForArticle(article({ relatedConditionSlug: "asthma" }), all, city)).toMatchObject({ doctors: [], more: "/" });
    expect(doctorsForArticle(article({ type: "SECTOR_UPDATE", author: person("u1") }), all, city)).toBeNull();
  });
});
