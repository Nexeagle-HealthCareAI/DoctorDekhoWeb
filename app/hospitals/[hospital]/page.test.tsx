import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import type { Doctor } from "@/data/patient";

const state = vi.hoisted(() => ({ doctors: [] as Doctor[] }));
vi.mock("@/lib/api/server", () => ({ getAllDoctors: async () => ({ doctors: state.doctors, notConfigured: false }) }));
vi.mock("./HospitalClient", () => ({ default: () => null }));

import HospitalPage from "./page";

const doctor = (over: Partial<Doctor>) =>
  ({ id: "d1", name: "Dr A", specialty: "Urology", hospitalName: "Sparsh Hospital", city: "Kishanganj", state: "Bihar", ...over }) as Doctor;

/** The props the page gives its screen. */
async function screenProps(slug: string) {
  const page = (await HospitalPage({ params: { hospital: slug } })) as ReactElement<{ children: ReactElement[] }>;
  const children = ([] as ReactElement[]).concat(page.props.children);
  return (children.find((c) => c && typeof c === "object" && "hospital" in (c.props ?? {}))?.props ?? {}) as { hospital: { name: string; city?: string }; doctors: Doctor[] };
}

describe("hospital page", () => {
  it("shows the hospital, its own town and its doctors only", async () => {
    state.doctors = [doctor({}), doctor({ id: "d2", hospitalName: "Other Hospital" })];
    const props = await screenProps("sparsh-hospital");
    expect(props.hospital).toMatchObject({ name: "Sparsh Hospital", city: "Kishanganj" });
    expect(props.doctors.map((d) => d.id)).toEqual(["d1"]);
  });

  it("does not carry a stray space from the hospital's name", async () => {
    state.doctors = [doctor({ hospitalName: "Sparsh Hospital " })];
    expect((await screenProps("sparsh-hospital")).hospital.name).toBe("Sparsh Hospital");
  });

  it("gives no town when the hospital's town is not known", async () => {
    state.doctors = [doctor({ city: "", state: "" })];
    expect((await screenProps("sparsh-hospital")).hospital.city).toBeFalsy();
  });
});
