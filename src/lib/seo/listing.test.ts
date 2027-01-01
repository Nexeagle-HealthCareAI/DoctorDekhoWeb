import { describe, expect, it } from "vitest";
import { doctors, type Doctor } from "@/data/patient";
import { areaIsWorthAPage, inArea } from "@/lib/filters/doctorLocation";
import { midSentence, nearestDoctors, summaryEn, summaryHi } from "./listing";

const d = (o: Partial<Doctor>): Doctor => ({ ...doctors[0], discountedFee: undefined, fee: undefined, area: "", address: undefined, ...o });
const words = { one: "urologist", many: "urologists", where: "Purnea (Purnia)" };

describe("the line under the heading", () => {
  it("says how many doctors and what they charge, from their records", () => {
    expect(summaryEn({ ...words, doctors: [d({ fee: 300 }), d({ fee: 500 })] })).toBe("2 urologists see patients in Purnea (Purnia). Fees are ₹300 to ₹500, paid at the hospital.");
    expect(summaryEn({ ...words, doctors: [d({ fee: 300 })] })).toBe("1 urologist sees patients in Purnea (Purnia). The fee is ₹300, paid at the hospital.");
  });
  it("does not pass off some doctors' fees as everyone's, and says nothing of fees when none is known", () => {
    expect(summaryEn({ ...words, doctors: [d({ fee: 300 }), d({})] })).toContain("The listed fee is ₹300");
    expect(summaryEn({ ...words, doctors: [d({})] })).toBe("1 urologist sees patients in Purnea (Purnia).");
    expect(summaryHi("पूर्णिया", [d({})])).not.toContain("फीस");
  });
  it("says so when no doctor is listed", () => {
    expect(summaryEn({ ...words, doctors: [] })).toBe("No urologists are listed in Purnea (Purnia) yet.");
  });
  it("keeps ENT in capitals inside a sentence", () => expect(midSentence("ENT Specialists")).toBe("ENT specialists"));
});

describe("parts of a town", () => {
  it("finds the area in the hospital's address, however it is spelt", () => {
    expect(inArea(d({ address: "Opp- Shiv Mandir, Dharamshala Road, Line Bazaar" }), "Line Bazar")).toBe(true);
    expect(inArea(d({ address: "Marwari College Road,\nLehra Chowk" }), "Lahra Chowk")).toBe(true);
    expect(inArea(d({ address: "Airline Bazaar Road" }), "Line Bazar")).toBe(false);
    expect(inArea(d({}), "Line Bazar")).toBe(false);
  });
  it("earns a page in search only when it lists something the town's page does not", () => {
    const [a, b] = [d({ id: "a" }), d({ id: "b" })];
    expect(areaIsWorthAPage([a, b], [a, b])).toBe(false);
    expect(areaIsWorthAPage([], [a, b])).toBe(false);
    expect(areaIsWorthAPage([a], [a, b])).toBe(true);
  });
});

it("offers the nearest doctors first for a town with none", () => {
  const near = d({ id: "near", city: "Araria", state: "Bihar", latitude: undefined, longitude: undefined });
  const far = d({ id: "far", city: "Kishanganj", state: "Bihar", latitude: 26.1, longitude: 87.95 });
  const tooFar = d({ id: "delhi", city: "Delhi NCR", state: "Delhi", latitude: 28.6, longitude: 77.2 });
  expect(nearestDoctors([far, tooFar, near], { id: "katihar-bihar", name: "Katihar", state: "Bihar" }).map((x) => x.id).sort()).toEqual(["far", "near"]);
});
