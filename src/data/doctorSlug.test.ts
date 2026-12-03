import { describe, expect, it } from "vitest";
import { doctorSlug, isLegacyDoctorSlug, legacyDoctorSlug, parseDoctorIdFromSlug, uniqueDoctorSlugs } from "./patient";

const d = (id: string, name: string, specialty = "Urology", city = "Purnea") => ({ id, name, specialty, city });
const ID = "f7445125-df8b-45d9-9441-fc2a47208caa";

describe("doctor slug", () => {
  it("is the name, speciality and city, with no id", () => {
    expect(doctorSlug({ name: "Dr. Md Taquedis Noori", specialty: "Urology" }, "Purnea")).toBe("dr-md-taquedis-noori-urology-purnea");
    expect(doctorSlug({ name: "Dr. A", specialty: "" })).toBe("dr-a");
  });

  it("keeps the old address form, whose id still finds the doctor", () => {
    const old = legacyDoctorSlug(d(ID, "Dr. Md Taquedis Noori"), "Purnea");
    expect(old).toBe(`dr-md-taquedis-noori-urology-purnea--${ID}`);
    expect(isLegacyDoctorSlug(old)).toBe(true);
    expect(parseDoctorIdFromSlug(old)).toBe(ID);
    expect(isLegacyDoctorSlug("dr-md-taquedis-noori-urology-purnea")).toBe(false);
    // The MCP profile link is just /doctors/{id}.
    expect(isLegacyDoctorSlug(ID)).toBe(true);
    expect(parseDoctorIdFromSlug(ID)).toBe(ID);
  });
});

describe("uniqueDoctorSlugs", () => {
  it("gives each doctor the plain slug when nobody else shares it", () => {
    const m = uniqueDoctorSlugs([d("a1", "Dr. A"), d("b2", "Dr. B")]);
    expect(m.get("a1")).toBe("dr-a-urology-purnea");
    expect(m.get("b2")).toBe("dr-b-urology-purnea");
  });

  it("gives doctors who share name, speciality and city each their own slug, never the plain one", () => {
    const m = uniqueDoctorSlugs([d("11111111-aaaa", "Dr. Kumar"), d("22222222-bbbb", "Dr. Kumar"), d("c3", "Dr. Kumar", "Urology", "Katihar")]);
    expect(m.get("11111111-aaaa")).toBe("dr-kumar-urology-purnea-11111111");
    expect(m.get("22222222-bbbb")).toBe("dr-kumar-urology-purnea-22222222");
    expect(m.get("c3")).toBe("dr-kumar-urology-katihar");
  });

  it("never gives two doctors the same slug, even when their ids start alike", () => {
    const m = uniqueDoctorSlugs([d("abcdef12-1", "Dr. K"), d("abcdef12-2", "Dr. K")]);
    expect(new Set(m.values()).size).toBe(2);
  });
});
