import { describe, expect, it } from "vitest";
import { QueryClient, dehydrate } from "@tanstack/react-query";
import { forgetPersonal, maySaveOnPhone } from "./personalCache";

function filled() {
  const c = new QueryClient();
  for (const k of [["public", "doctors"], ["patient-auth", "mine"], ["patient-auth", "profile"], ["family-members"], ["health-locker", "documents", "self"]]) c.setQueryData(k, { x: 1 });
  return c;
}
const kept = [["public", "doctors"], ["patient-auth", "mine"]];

describe("personal answers on a shared phone", () => {
  it("are forgotten on login and logout", () => {
    const c = filled();
    forgetPersonal(c);
    expect(c.getQueryCache().getAll().map((q) => q.queryKey)).toEqual(kept);
  });
  it("are never saved on the phone", () => {
    expect(dehydrate(filled(), { shouldDehydrateQuery: maySaveOnPhone }).queries.map((q) => q.queryKey)).toEqual(kept);
  });
});
