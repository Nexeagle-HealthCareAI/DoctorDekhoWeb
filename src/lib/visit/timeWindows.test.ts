import { describe, expect, it } from "vitest";
import { indiaDate, windowsFor } from "./timeWindows";

const at = (utc: string) => new Date(utc);
const ids = (w: { id: string }[]) => w.map((x) => x.id);

describe("booking windows in India time", () => {
  it("uses the date in India, not UTC, in the early morning", () => {
    expect(indiaDate(0, at("2026-12-30T20:00:00Z"))).toBe("2026-12-31"); // 1:30 am on the 31st in India
    expect(indiaDate(1, at("2026-12-31T08:00:00Z"))).toBe("2027-01-01");
  });

  it("drops the windows already over today, and one with under half an hour left", () => {
    expect(ids(windowsFor("2026-12-31", [], at("2026-12-31T07:52:00Z")))).toEqual(["afternoon", "evening", "night"]); // 1:22 pm
    expect(ids(windowsFor("2026-12-31", [], at("2026-12-31T09:10:00Z")))).toEqual(["evening", "night"]); // 2:40 pm
    expect(windowsFor("2026-12-31", [], at("2026-12-31T16:00:00Z"))).toEqual([]); // 9:30 pm
    expect(windowsFor("2026-12-30", [], at("2026-12-31T07:00:00Z"))).toEqual([]);
  });

  it("offers only the windows the doctor sits in", () => {
    const shifts = [{ startTime: "09:00:00", endTime: "13:00:00" }, { startTime: "18:00:00", endTime: "20:00:00" }];
    expect(ids(windowsFor("2027-01-01", shifts, at("2026-12-31T07:00:00Z")))).toEqual(["morning", "afternoon", "night"]);
    // 12:45 pm: the sitting ends at 1 pm, so the 12 to 3 window is no longer offered
    expect(ids(windowsFor("2026-12-31", shifts, at("2026-12-31T07:15:00Z")))).toEqual(["night"]);
  });

  it("offers every window when the hospital gave no usable hours", () => {
    expect(windowsFor("2027-01-01", [{ startTime: "21:30:00", endTime: "23:00:00" }], at("2026-12-31T07:00:00Z"))).toHaveLength(4);
    expect(windowsFor("2027-01-01", [], at("2026-12-31T07:00:00Z"))).toHaveLength(4);
  });
});
