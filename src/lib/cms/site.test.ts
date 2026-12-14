import { describe, expect, it } from "vitest";
import { findCity, getGoogleReviewLink, getPageText, mergePlaces, normalizePath, safeReviewUrl, withPageText } from "./site";

const reply = (data: unknown, ok = true) => (async () => ({ ok, json: async () => ({ success: ok, data }) })) as unknown as typeof fetch;

describe("Doctor Dekho reading Manage Website from the CMS", () => {
  it("adds the CMS towns and markets to the curated list without changing it", () => {
    const { cities, areasByCity } = mergePlaces([
      { city: "Purnea", state: "Bihar", cityId: "purnea-bihar", areas: ["Line Bazar", "Madhubani", "Gulabbagh"], alsoKnownAs: ["Purnia"] },
      { city: "Araria", state: "Bihar", cityId: "araria-bihar", areas: [], alsoKnownAs: [] },
    ]);
    expect(cities.filter((c) => c.id === "purnea-bihar")).toHaveLength(1);
    expect(cities.find((c) => c.id === "araria-bihar")).toEqual({ id: "araria-bihar", name: "Araria", state: "Bihar" });
    expect(areasByCity["purnea-bihar"]).toEqual(["Line Bazar", "Bhatta Bazar", "Khazanchi Haat", "Madhubani", "Gulabbagh"]);
    expect(cities.some((c) => c.id === "kolkata-west-bengal")).toBe(true);
  });

  it("finds a town added in the CMS, and falls back to the curated list when the CMS is down", async () => {
    expect(await findCity("katihar-bihar", reply([{ city: "Katihar", state: "Bihar", cityId: "katihar-bihar", areas: [], alsoKnownAs: [] }]))).toMatchObject({ name: "Katihar" });
    const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await findCity("katihar-bihar", down)).toBeNull();
    expect(await findCity("purnea-bihar", down)).toMatchObject({ name: "Purnea" });
  });

  it("uses applied page text for the title and description, exactly as written", async () => {
    const text = await getPageText("/Specialties/urology/purnea-bihar/", reply([
      { path: "/specialties/urology/purnea-bihar", title: "Best Urologist in Purnia: Book a Visit", description: "Find a urologist in Purnia.", intro: null, faq: [] },
    ]));
    const meta = withPageText({ title: "Urologists in Purnea | Book Appointment", description: "template", openGraph: { url: "/x" } }, text);
    expect(meta.title).toEqual({ absolute: "Best Urologist in Purnia: Book a Visit" });
    expect(meta.description).toBe("Find a urologist in Purnia.");
    expect(meta.openGraph).toMatchObject({ url: "/x", title: "Best Urologist in Purnia: Book a Visit" });
    expect(withPageText({ title: "kept" }, null).title).toBe("kept");
    expect(normalizePath("specialties/x/?a=1")).toBe("/specialties/x");
    expect(await getPageText("/anything", reply(null, false))).toBeNull();
  });

  it("uses a Google review link only when it points at Google", async () => {
    expect(safeReviewUrl("https://search.google.com/local/writereview?placeid=ChIJexample")).toBe("https://search.google.com/local/writereview?placeid=ChIJexample");
    expect(safeReviewUrl("https://g.page/r/example/review")).toBe("https://g.page/r/example/review");
    expect(safeReviewUrl("http://search.google.com/local/writereview")).toBeNull();
    expect(safeReviewUrl("https://google.com.evil.example/review")).toBeNull();
    expect(safeReviewUrl(42)).toBeNull();
    const ok = (async () => new Response(JSON.stringify({ data: { url: "https://g.page/r/example/review" } }))) as unknown as typeof fetch;
    expect(await getGoogleReviewLink(ok)).toBe("https://g.page/r/example/review");
    const down = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect(await getGoogleReviewLink(down)).toBeNull();
  });
});
