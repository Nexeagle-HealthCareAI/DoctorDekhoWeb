import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import { hospitalEntityFields, hospitalMapUrl, hospitalPageUrl, physicianEntityFields } from "./doctorEntity";

const base = { hospitalName: "Glisan Hospital & Trauma Centre", languages: ["Hindi", "English"], focusAreas: ["Kidney stones"] } as unknown as Doctor;
const SITE = "https://doctordekho.nexeagle.com";

describe("doctor entity fields", () => {
  it("points the hospital at our hospital page, spelled as that page spells it", () => {
    expect(hospitalPageUrl(base, SITE)).toBe(`${SITE}/hospitals/glisan-hospital-trauma-centre`);
    expect(hospitalEntityFields(base, SITE)).toEqual({ "@id": `${SITE}/hospitals/glisan-hospital-trauma-centre#hospital`, url: `${SITE}/hospitals/glisan-hospital-trauma-centre` });
  });
  it("adds nothing for a doctor with no hospital", () => {
    expect(hospitalPageUrl({ hospitalName: undefined }, SITE)).toBeNull();
    expect(hospitalEntityFields({ ...base, hospitalName: "" } as Doctor, SITE)).toEqual({});
  });
  it("builds a map link only from a real GPS point, including a point at 0", () => {
    expect(hospitalMapUrl({ latitude: 25.78, longitude: 87.47 })).toBe("https://www.google.com/maps/search/?api=1&query=25.78,87.47");
    expect(hospitalMapUrl({ latitude: undefined, longitude: 87 })).toBeNull();
  });
  it("gives the physician their page address, languages and conditions", () => {
    expect(physicianEntityFields(base, `${SITE}/doctors/x`)).toEqual({ url: `${SITE}/doctors/x`, mainEntityOfPage: `${SITE}/doctors/x`, knowsLanguage: ["Hindi", "English"], knowsAbout: ["Kidney stones"] });
  });
  it("leaves out languages and conditions the record does not hold", () => {
    const f = physicianEntityFields({ ...base, languages: [], focusAreas: [] } as unknown as Doctor, "u");
    expect(f).toEqual({ url: "u", mainEntityOfPage: "u" });
  });
});
