import { describe, expect, it } from "vitest";
import { EMPTY_JOIN, doctorName, joinMessage, joinProblems } from "./join";

const full = { ...EMPTY_JOIN, name: "dr Sample  Bina", registration: "BCMR 48213", council: "Bihar", kind: "Child doctor", degrees: "MBBS, DCH", place: "Sample Clinic", town: "Line Bazaar, Purnea", hours: "Monday to Saturday, 9 to 3" };

describe("a doctor asking for a page", () => {
  it("writes Dr. once", () => {
    expect(["Sample Bina", "Dr Sample Bina", "dr. Sample  Bina"].map(doctorName)).toEqual(Array(3).fill("Dr. Sample Bina"));
    expect(doctorName("Drishti Sample")).toBe("Dr. Drishti Sample");
  });
  it("asks for a real registration number and lets fee and years be empty", () => {
    expect(Object.keys(joinProblems(1, EMPTY_JOIN))).toEqual(["name", "registration", "council", "kind", "degrees"]);
    expect(joinProblems(1, { ...full, registration: "pending" }).registration).toBeTruthy();
    expect(joinProblems(1, full)).toEqual({});
    expect(joinProblems(2, full)).toEqual({});
    expect(Object.keys(joinProblems(2, { ...full, fee: "five hundred" }))).toEqual(["fee"]);
  });
  it("puts only what was filled in into the message", () => {
    const m = joinMessage(full, true);
    expect(m).toContain("Name: Dr. Sample Bina\nRegistration: BCMR 48213, Bihar");
    expect(m).toContain("I sit at: Sample Clinic, Line Bazaar, Purnea");
    expect(m).not.toContain("Fee");
    expect(m).toContain("sending my photo");
  });
});
