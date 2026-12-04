import { describe, expect, it } from "vitest";
import { joinAddress } from "./address";

describe("joinAddress", () => {
  it("does not repeat the town when the address already ends with it", () => {
    expect(joinAddress([null, "Line Bazar, Purnea", "Purnea"])).toBe("Line Bazar, Purnea");
    expect(joinAddress(["Near the post office", "Line Bazar, purnea,", "Purnea"])).toBe("Near the post office, Line Bazar, purnea");
  });
  it("keeps the town when the address does not end with it", () => {
    expect(joinAddress([null, "Line Bazar", "Purnea"])).toBe("Line Bazar, Purnea");
    expect(joinAddress([null, "Purnea Road", "Kishanganj"])).toBe("Purnea Road, Kishanganj");
    expect(joinAddress([null, "Old Purnea", "Purnea"])).toBe("Old Purnea, Purnea");
  });
  it("leaves out empty parts", () => {
    expect(joinAddress([undefined, "", "Purnea"])).toBe("Purnea");
  });
});
