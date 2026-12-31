import { describe, expect, it } from "vitest";
import type { HealthArticle } from "./types";
import { FEED_LIMIT, buildFeed, citationBibtex, citationText, xml } from "./feed";

const article = (a: Partial<HealthArticle> & Pick<HealthArticle, "slug" | "title">): HealthArticle => ({
  type: "MEDICAL", description: "A short summary.", content: "Text.", coverImageUrl: null, coverImageAlt: null, relatedConditionSlug: null, disclosure: null,
  references: [], author: null, reviewer: null, publishedAt: "2026-10-12T06:00:00Z", updatedAt: "2026-10-12T06:00:00Z", ...a,
});
const neha = { id: "1", name: "Neha Verma", kind: "WRITER" as const, speciality: null, qualification: null, roleTitle: null, organisation: null, photoUrl: null, registrationNumber: null, registrationCouncil: null, verified: false };
const info = { title: "Feed & more", description: "About <health>", pagePath: "/health", feedPath: "/health/feed.xml" };

describe("buildFeed", () => {
  it("lists the newest articles first, each at its own address, with text made safe", () => {
    const feed = buildFeed([
      article({ slug: "old", title: "Old", publishedAt: "2026-01-01T00:00:00Z" }),
      article({ slug: "new", type: "SECTOR_UPDATE", title: 'AI & "records" <now>', author: neha, publishedAt: "2026-11-01T00:00:00Z" }),
    ], info);
    expect(feed.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(feed).toContain("<title>Feed &amp; more</title>");
    expect(feed).toContain("<title>AI &amp; &quot;records&quot; &lt;now&gt;</title>");
    expect(feed).toContain("/insights/new</link>");
    expect(feed).toContain("/health/conditions/old</link>");
    expect(feed).toContain("<dc:creator>Neha Verma</dc:creator>");
    expect(feed).toContain("<pubDate>Sun, 01 Nov 2026 00:00:00 GMT</pubDate>");
    expect(feed.indexOf("/insights/new")).toBeLessThan(feed.indexOf("/health/conditions/old"));
    expect(feed).not.toContain("<now>");
  });

  it("keeps to the newest thirty and is still a feed when there is nothing to list", () => {
    const many = Array.from({ length: FEED_LIMIT + 5 }, (_, i) => article({ slug: `a-${i}`, title: `A ${i}`, publishedAt: `2026-01-${String((i % 28) + 1).padStart(2, "0")}T00:00:00Z` }));
    expect(buildFeed(many, info).match(/<item>/g)).toHaveLength(FEED_LIMIT);
    expect(buildFeed([], info)).toContain("</channel>");
  });

  it("drops characters XML does not allow", () => {
    expect(xml("a\u0000b\u000Bc")).toBe("abc");
  });
});

describe("citation", () => {
  const a = article({ slug: "off-paper", type: "SECTOR_UPDATE", title: "Moving a hospital off paper.", author: neha });

  it("gives the writer, title, site, date in India and address", () => {
    expect(citationText(a)).toMatch(/^Neha Verma\. "Moving a hospital off paper\." Doctor Dekho Health Wiki, 12 October 2026\. https?:\/\/.+\/insights\/off-paper$/);
    expect(citationText({ ...a, author: null })).toMatch(/^"Moving a hospital off paper\."/);
  });

  it("gives a BibTeX entry without braces from the title", () => {
    const bib = citationBibtex({ ...a, title: "Records {and} more" });
    expect(bib).toContain("@misc{doctordekho-off-paper,");
    expect(bib).toContain("title = {Records and more},");
    expect(bib).toContain("year = {2026},");
  });
});

describe("articleShareImage", () => {
  it("puts the article's title and writer on the share card", async () => {
    const { articleShareImage } = await import("./seo");
    const url = new URL(articleShareImage({ title: "AI & records", type: "SECTOR_UPDATE", author: neha }));
    expect(url.pathname).toBe("/api/og");
    expect(url.searchParams.get("title")).toBe("AI & records");
    expect(url.searchParams.get("subtitle")).toBe("By Neha Verma · Doctor Dekho Insights");
    expect(new URL(articleShareImage({ title: "x".repeat(200), type: "MEDICAL", author: null })).searchParams.get("title")!.length).toBeLessThanOrEqual(90);
  });
});
