import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Doctor } from "@/data/patient";

const state = vi.hoisted(() => ({ doctors: [] as Doctor[] }));
vi.mock("@/lib/api/server", () => ({
  getAllDoctors: async () => ({ doctors: state.doctors, notConfigured: false }),
  getDoctorById: async (id: string) => ({ doctor: state.doctors.find((x) => x.id === id) ?? null, notConfigured: false }),
}));

import { canonicalSlugFor, lookupDoctorSlug } from "./doctorSlugs";

const doc = (id: string, name: string, city = "Purnea") => ({ id, name, specialty: "Urology", city }) as Doctor;
const NOORI = "f7445125-df8b-45d9-9441-fc2a47208caa";

beforeEach(() => {
  state.doctors = [doc(NOORI, "Dr. Md Taquedis Noori"), doc("a2", "Dr. Other")];
});

describe("lookupDoctorSlug", () => {
  it("finds a doctor by the clean slug", async () => {
    const r = await lookupDoctorSlug("dr-md-taquedis-noori-urology-purnea");
    expect(r).toMatchObject({ kind: "doctor", canonical: "dr-md-taquedis-noori-urology-purnea" });
    expect(r && r.kind === "doctor" && r.doctor.id).toBe(NOORI);
  });

  it("finds a doctor by the old address and names the clean slug to move to", async () => {
    const r = await lookupDoctorSlug(`dr-md-taquedis-noori-urology-purnea--${NOORI}`);
    expect(r).toMatchObject({ kind: "doctor", canonical: "dr-md-taquedis-noori-urology-purnea" });
  });

  it("finds a doctor by the old address even when its words are out of date", async () => {
    const r = await lookupDoctorSlug(`dr-old-name-cardiology-delhi--${NOORI}`);
    expect(r && r.kind === "doctor" && r.canonical).toBe("dr-md-taquedis-noori-urology-purnea");
  });

  it("finds a doctor by the bare id alone (the MCP profile link) and moves to the clean slug", async () => {
    const r = await lookupDoctorSlug(NOORI);
    expect(r).toMatchObject({ kind: "doctor", canonical: "dr-md-taquedis-noori-urology-purnea" });
  });

  it("treats capital letters as the same address", async () => {
    const r = await lookupDoctorSlug("Dr-Md-Taquedis-Noori-Urology-Purnea");
    expect(r).toMatchObject({ kind: "doctor", canonical: "dr-md-taquedis-noori-urology-purnea" });
  });

  it("finds nobody for an unknown slug or an unknown id", async () => {
    expect(await lookupDoctorSlug("dr-nobody-urology-purnea")).toBeNull();
    expect(await lookupDoctorSlug("dr-x--no-such-id")).toBeNull();
  });

  it("never picks a doctor when two share the plain slug; each has an address of their own", async () => {
    state.doctors = [doc("11111111-a", "Dr. Kumar"), doc("22222222-b", "Dr. Kumar")];
    const plain = await lookupDoctorSlug("dr-kumar-urology-purnea");
    expect(plain?.kind).toBe("ambiguous");
    const first = await lookupDoctorSlug("dr-kumar-urology-purnea-11111111");
    expect(first && first.kind === "doctor" && first.doctor.id).toBe("11111111-a");
    const second = await lookupDoctorSlug("dr-kumar-urology-purnea-22222222");
    expect(second && second.kind === "doctor" && second.doctor.id).toBe("22222222-b");
  });
});

describe("canonicalSlugFor", () => {
  it("is the clean slug", async () => {
    expect(await canonicalSlugFor(state.doctors[0])).toBe("dr-md-taquedis-noori-urology-purnea");
  });

  describe("an address from before the speciality was corrected", () => {
    const SAURABH = "5b9d1c1e-0000-4000-8000-000000000001";
    beforeEach(() => {
      state.doctors = [
        { id: SAURABH, name: "Dr Saurabh Kumar", specialty: "General Surgeon", city: "Kishanganj" } as Doctor,
        doc("a2", "Dr. Other", "Kishanganj"),
      ];
    });

    it("moves to the current address when only the words between name and town differ", async () => {
      const r = await lookupDoctorSlug("dr-saurabh-kumar-general-physician-kishanganj");
      expect(r).toMatchObject({ kind: "doctor", canonical: "dr-saurabh-kumar-general-surgeon-kishanganj" });
      expect(r && r.kind === "doctor" && r.doctor.id).toBe(SAURABH);
    });

    it("does not move an address in another town", async () => {
      expect(await lookupDoctorSlug("dr-saurabh-kumar-general-physician-purnea")).toBeNull();
    });

    it("does not move when two doctors fit equally", async () => {
      state.doctors.push({ id: "b3", name: "Dr Saurabh Kumar", specialty: "Urology", city: "Kishanganj" } as Doctor);
      expect(await lookupDoctorSlug("dr-saurabh-kumar-dermatology-kishanganj")).toBeNull();
    });

    it("prefers the doctor with the longer name", async () => {
      state.doctors = [
        { id: "c1", name: "Dr Anil", specialty: "Urology", city: "Purnea" } as Doctor,
        { id: "c2", name: "Dr Anil Kapoor", specialty: "Urology", city: "Purnea" } as Doctor,
      ];
      const r = await lookupDoctorSlug("dr-anil-kapoor-neurology-purnea");
      expect(r && r.kind === "doctor" && r.doctor.id).toBe("c2");
    });

    it("still finds nobody for a name that is not listed", async () => {
      expect(await lookupDoctorSlug("dr-nobody-general-physician-kishanganj")).toBeNull();
    });
  });
});
