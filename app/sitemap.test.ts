import { describe, expect, it, vi } from "vitest";
import { mapDoctor } from "@/lib/api/mappers";

const dto = (id: string, department: string, city: string, state: string) =>
  ({ doctorId: id, fullName: `Dr ${id}`, departmentName: department, specializations: [], city, state }) as Parameters<typeof mapDoctor>[0];

vi.mock("@/lib/api/server", () => ({
  getAllDoctors: async () => ({ doctors: [mapDoctor(dto("a1", "Urology", "Purnea", "Bihar")), mapDoctor(dto("b2", "Pediatrics", "Kishanganj", "Bihar"))] }),
  getAllLabs: async () => ({ labs: [] }),
}));
vi.mock("@/lib/api/unclaimed", () => ({
  getAllUnclaimedDoctors: async () => [{
    kind: "unclaimed", id: "u1", name: "Dr. N. Alam", slug: "dr-n-alam-cardiologist-purnea--u1", specialtyCategory: "Cardiologist (Heart)",
    registrationChecked: false, acceptsRequests: true, chambers: [{ chamberId: "c1", isPrimary: true, days: [], walkInMode: "both", clinic: { clinicId: "k1", name: "Heart Care", kind: "clinic", city: "Purnea" } }],
  }],
}));
vi.mock("@/lib/cms/site", async () => {
  const real = await vi.importActual<typeof import("@/lib/cms/site")>("@/lib/cms/site");
  // Katihar, added in the CMS with one market; no doctor is there yet, so it gets no pages.
  return { ...real, getPlaces: async () => real.mergePlaces([{ city: "Katihar", state: "Bihar", cityId: "katihar-bihar", areas: ["Mirchaibari"], alsoKnownAs: [] }]) };
});
vi.mock("@/lib/health-wiki/server", () => ({
  getPublishedArticles: async () => [{ slug: "kidney-stones", type: "MEDICAL", updatedAt: "2026-11-17T04:00:02.271Z" }, { slug: "abdm-and-hospital-records", type: "SECTOR_UPDATE", updatedAt: "2026-11-20T04:00:00.000Z" }],
}));

describe("sitemap", () => {
  it("lists a speciality page only where a doctor is, and never a city that has none", async () => {
    const sitemap = (await import("./sitemap")).default;
    const urls = (await sitemap()).map((e) => e.url.replace(/^https?:\/\/[^/]+/, ""));
    expect(urls).toContain("/specialties/urology/purnea-bihar");
    expect(urls).toContain("/specialties/pediatrics/kishanganj-bihar");
    expect(urls).not.toContain("/specialties/cardiology/kishanganj-bihar");
    expect(urls).not.toContain("/specialties/urology/kolkata-west-bengal");
    expect(urls.filter((u) => u.startsWith("/specialties") || u.startsWith("/conditions")).length).toBeLessThan(20);
  });

  it("lists a doctor's page at the clean address, with no id in it", async () => {
    const sitemap = (await import("./sitemap")).default;
    const urls = (await sitemap()).map((e) => e.url.replace(/^https?:\/\/[^/]+/, ""));
    expect(urls).toContain("/doctors/dr-a1-urology-purnea");
    expect(urls.filter((u) => u.startsWith("/doctors/") && !u.includes("--u1"))).toEqual(["/doctors/dr-a1-urology-purnea", "/doctors/dr-b2-pediatrics-kishanganj"]);
  });

  it("lists unclaimed doctors' pages and the town pages only they fill", async () => {
    const sitemap = (await import("./sitemap")).default;
    const urls = (await sitemap()).map((e) => e.url.replace(/^https?:\/\/[^/]+/, ""));
    expect(urls).toContain("/doctors/dr-n-alam-cardiologist-purnea--u1");
    expect(urls).toContain("/specialties/cardiology/purnea-bihar");
    expect(urls.filter((u) => u === "/specialties/cardiology/purnea-bihar")).toHaveLength(1);
  });

  it("lists writing about the health sector under /insights, with the Insights front page, and not under /health", async () => {
    const sitemap = (await import("./sitemap")).default;
    const urls = (await sitemap()).map((e) => e.url.replace(/^https?:\/\/[^/]+/, ""));
    expect(urls).toContain("/insights");
    expect(urls).toContain("/insights/abdm-and-hospital-records");
    expect(urls).not.toContain("/health/conditions/abdm-and-hospital-records");
    expect(urls).toContain("/health/conditions/kidney-stones");
  });

  it("gives a last-modified date only where there is a real one (the articles), not 'now' for everything", async () => {
    const sitemap = (await import("./sitemap")).default;
    const entries = await sitemap();
    const byPath = (p: string) => entries.find((e) => e.url.endsWith(p));
    expect(byPath("/health/conditions/kidney-stones")?.lastModified).toEqual(new Date("2026-11-17T04:00:02.271Z"));
    expect(byPath("/")?.lastModified).toBeUndefined();
    expect(entries.find((e) => e.url.includes("/doctors/"))?.lastModified).toBeUndefined();
    expect(entries.find((e) => e.url.includes("/specialties/urology/purnea-bihar"))?.lastModified).toBeUndefined();
  });

  it("adds the Hindi address of each page in a Hindi-speaking state, each naming the other", async () => {
    const sitemap = (await import("./sitemap")).default;
    const entries = await sitemap();
    const path = (u: string) => u.replace(/^https?:\/\/[^/]+/, "");
    const urls = entries.map((e) => path(e.url));
    expect(urls).toContain("/hi");
    expect(urls).toContain("/hi/specialties/urology");
    expect(urls).toContain("/hi/specialties/urology/purnea-bihar");
    expect(urls).not.toContain("/hi/hospitals");
    const en = entries.find((e) => path(e.url) === "/specialties/urology/purnea-bihar")!;
    const hi = entries.find((e) => path(e.url) === "/hi/specialties/urology/purnea-bihar")!;
    expect(en.alternates?.languages).toEqual(hi.alternates?.languages);
    expect(path(String((en.alternates?.languages as Record<string, string>)["hi-IN"]))).toBe("/hi/specialties/urology/purnea-bihar");
  });
});
