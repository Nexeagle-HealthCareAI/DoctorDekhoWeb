import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/server", () => ({
  getAllDoctors: async () => ({
    doctors: [{ id: "d1", name: "Dr A", specialty: "Urology", specialtyId: "urology", city: "Purnea", state: "Bihar", qualifications: "MBBS, MCh Urology", focusAreas: [], languages: [], hospitalName: "Example Hospital" }],
  }),
}));
vi.mock("@/lib/api/unclaimed", () => ({
  getAllUnclaimedDoctors: async () => [
    { id: "u1", slug: "dr-b-ent-purnea", name: "Dr B", specialty: "ENT", qualifications: "MBBS, MS (ENT)", chambers: [{ days: [], clinic: { name: "Example Clinic", city: "Purnea", address: "Line Bazar" } }] },
  ],
}));

import { GET } from "./route";

describe("/api/seo/doctors", () => {
  it("gives each doctor's degrees for the CMS's Doctor records sheet", async () => {
    const body = await (await GET()).json();
    const byName = Object.fromEntries(body.data.map((d: { name: string; qualifications: string | null }) => [d.name, d.qualifications]));
    expect(byName["Dr A"]).toBe("MBBS, MCh Urology");
    expect(byName["Dr B"]).toBe("MBBS, MS (ENT)");
  });
});
