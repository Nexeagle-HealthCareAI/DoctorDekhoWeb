import { describe, expect, it } from "vitest";
import { ARTICLE_KINDS, PROFESSIONS, kindByParam, kindInfo, knownProfession, professionLabel } from "./kinds";
import { mapArticle } from "./mappers";

describe("article kinds and professions", () => {
  it("finds a kind by its value in any case, and by its address word", () => {
    expect(kindInfo("research")?.label).toBe("Research explained");
    expect(kindInfo("GOSSIP")).toBeNull();
    expect(kindInfo(null)).toBeNull();
    expect(kindByParam("case-study")?.value).toBe("CASE_STUDY");
    expect(new Set(ARTICLE_KINDS.map((k) => k.param)).size).toBe(ARTICLE_KINDS.length);
  });

  it("keeps only a profession of the list, and has no short word for 'something else'", () => {
    expect(knownProfession("researcher")).toBe("RESEARCHER");
    expect(knownProfession("WIZARD")).toBeNull();
    expect(professionLabel("ENGINEER")).toBe("Engineer");
    expect(professionLabel("OTHER")).toBeNull();
    expect(PROFESSIONS.every((p) => knownProfession(p.value) === p.value)).toBe(true);
  });

  it("gives a kind only to a sector update, and drops one it does not know", () => {
    const base = { id: "a-b", title: "T", content: "Text.", publishedAt: "2026-10-01T00:00:00Z" };
    expect(mapArticle({ ...base, type: "SECTOR_UPDATE", kind: "OPINION" })?.kind).toBe("OPINION");
    expect(mapArticle({ ...base, type: "SECTOR_UPDATE", kind: "GOSSIP" })?.kind).toBeNull();
    expect(mapArticle({ ...base, type: "MEDICAL", kind: "OPINION" })?.kind).toBeNull();
    expect(mapArticle({ ...base, type: "SECTOR_UPDATE", author: { id: "1", fullName: "Neha Verma", type: "WRITER", profession: "RESEARCHER" } })?.author?.profession).toBe("RESEARCHER");
  });
});

describe("co-authors on an article", () => {
  it("are read from the API and counted as writers on their own page", async () => {
    const { collectWriters } = await import("./writers");
    const { buildArticleJsonLd } = await import("./seo");
    const a = mapArticle({
      id: "off-paper", type: "SECTOR_UPDATE", title: "Off paper", content: "Text.", publishedAt: "2026-10-01T00:00:00Z",
      author: { id: "11111111-aaaa", fullName: "Asha Rao", type: "WRITER", isVerified: true },
      coAuthors: [{ id: "22222222-bbbb", fullName: "Rohan Mehta", type: "WRITER", isVerified: true }, { id: "", fullName: "" }],
    })!;
    expect(a.coAuthors?.map((p) => p.name)).toEqual(["Rohan Mehta"]);
    const rohan = collectWriters([a]).find((w) => w.person.name === "Rohan Mehta");
    expect(rohan?.written.map((x) => x.slug)).toEqual(["off-paper"]);
    expect((buildArticleJsonLd(a) as { author: { name: string }[] }).author.map((p) => p.name)).toEqual(["Asha Rao", "Rohan Mehta"]);
    // One writer is still given as a single person, as before.
    expect((buildArticleJsonLd({ ...a, coAuthors: [] }) as { author: { name: string } }).author.name).toBe("Asha Rao");
  });
});

