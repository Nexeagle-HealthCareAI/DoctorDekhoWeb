import { describe, expect, it } from "vitest";
import type { CityOption, Doctor } from "@/data/patient";
import { hasDoctors, specialtiesInTown, townsForSpecialty, type HubData } from "./hubLinks";

const purnea: CityOption = { id: "purnea-bihar", name: "Purnea", state: "Bihar" };
const kishanganj: CityOption = { id: "kishanganj-bihar", name: "Kishanganj", state: "Bihar" };
const katihar: CityOption = { id: "katihar-bihar", name: "Katihar", state: "Bihar" };
const doc = (specialtyId: string, city: string) => ({ id: `${specialtyId}-${city}`, specialtyId, city, state: "Bihar" }) as Doctor;

const data = (unclaimed: HubData["unclaimed"] = []): HubData => ({
  doctors: [doc("urology", "Purnea"), doc("pediatrics", "Purnea"), doc("urology", "Kishanganj")],
  cities: [purnea, kishanganj, katihar],
  unclaimed,
});

describe("hub links", () => {
  it("links a speciality only to the towns where it has a doctor", () => {
    expect(townsForSpecialty(data(), "urology").map((c) => c.id)).toEqual(["purnea-bihar", "kishanganj-bihar"]);
    expect(townsForSpecialty(data(), "cardiology")).toEqual([]);
  });

  it("lists the other specialities of a town, never the page's own", () => {
    expect(specialtiesInTown(data(), purnea, "urology").map((s) => s.id)).toEqual(["pediatrics"]);
    expect(specialtiesInTown(data(), katihar)).toEqual([]);
  });

  it("counts an unclaimed doctor's chamber, as the sitemap does", () => {
    const unclaimed = [{ specialtyCategory: "General Physician", chambers: [{ clinic: { city: "katihar" } }] }] as unknown as HubData["unclaimed"];
    expect(hasDoctors(data(), "general", katihar)).toBe(false);
    expect(hasDoctors(data(unclaimed), "general", katihar)).toBe(true);
    expect(specialtiesInTown(data(unclaimed), katihar).map((s) => s.id)).toEqual(["general"]);
  });
});
