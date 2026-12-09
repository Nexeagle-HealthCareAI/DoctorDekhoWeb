import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import type { Doctor } from "@/data/patient";

const state = vi.hoisted(() => ({ doctors: [] as Doctor[] }));
vi.mock("@/lib/api/server", () => ({ getAllDoctors: async () => ({ doctors: state.doctors, notConfigured: false }) }));
vi.mock("@/app/home-client", () => ({ default: () => null }));

import HospitalPage from "./page";

const doctor = (over: Partial<Doctor>) =>
  ({ id: "d1", name: "Dr A", specialty: "Urology", hospitalName: "Sparsh Hospital", city: "Kishanganj", state: "Bihar", ...over }) as Doctor;

/** The props the page gives its listing component. */
async function listingProps(slug: string) {
  const page = (await HospitalPage({ params: { hospital: slug } })) as ReactElement<{ children: ReactElement[] }>;
  const children = ([] as ReactElement[]).concat(page.props.children);
  const listing = children.find((c) => c && typeof c === "object" && "pageHeading" in (c.props ?? {}));
  return (listing?.props ?? {}) as { pageHeading?: string; initialCityId?: string };
}

describe("hospital page", () => {
  it("names the hospital and its own town in the heading, like its title does", async () => {
    state.doctors = [doctor({})];
    const props = await listingProps("sparsh-hospital");
    expect(props.pageHeading).toBe("Doctors at Sparsh Hospital, Kishanganj");
  });

  it("does not carry a stray space from the hospital's name into the heading", async () => {
    state.doctors = [doctor({ hospitalName: "Sparsh Hospital " })];
    expect((await listingProps("sparsh-hospital")).pageHeading).toBe("Doctors at Sparsh Hospital, Kishanganj");
  });

  it("shows the hospital's own town, not the visitor's", async () => {
    state.doctors = [doctor({})];
    expect((await listingProps("sparsh-hospital")).initialCityId).toBe("kishanganj-bihar");
  });

  it("keeps a plain heading, and no town, when the hospital's town is not known", async () => {
    state.doctors = [doctor({ city: "", state: "" })];
    const props = await listingProps("sparsh-hospital");
    expect(props.pageHeading).toBe("Doctors at Sparsh Hospital");
    expect(props.initialCityId).toBeUndefined();
  });
});
