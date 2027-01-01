import { describe, expect, it } from "vitest";
import type { Doctor } from "@/data/patient";
import { doctorForPerson, pageGaps } from "./myPage";

const doctor = (over: Partial<Doctor>) => ({ id: "d1", name: "Dr. Sample Anand", about: "", qualifications: "MBBS", focusAreas: [], languages: [], verified: true, ...over }) as Doctor;
const me = { id: "p1", fullName: "Dr Sample  Anand" };

describe("the doctor behind a sign-in", () => {
  it("goes by the id on their articles first", () => {
    const all = [doctor({}), doctor({ id: "D2", name: "Dr. Other" })];
    expect(doctorForPerson(me, all, { p1: "d2" })?.id).toBe("D2");
  });
  it("else by a name only one doctor has, and never guesses between two", () => {
    expect(doctorForPerson(me, [doctor({}), doctor({ id: "d2", name: "Dr. Sample Bina" })], {})?.id).toBe("d1");
    expect(doctorForPerson(me, [doctor({}), doctor({ id: "d2" })], {})).toBeNull();
    expect(doctorForPerson({ id: "x", fullName: "" }, [doctor({ name: "Dr." })], {})).toBeNull();
  });
});

describe("what is missing on a page", () => {
  it("lists the photo and fee first", () => {
    expect(pageGaps(doctor({})).map((g) => g.key)).toEqual(["photo", "fee", "map", "about", "treats", "languages"]);
  });
  it("is empty for a full page", () => {
    expect(pageGaps(doctor({ photo: "x", fee: 0, latitude: 1, longitude: 1, about: "x", focusAreas: ["Fever"], languages: ["Hindi"] }))).toEqual([]);
  });
});
