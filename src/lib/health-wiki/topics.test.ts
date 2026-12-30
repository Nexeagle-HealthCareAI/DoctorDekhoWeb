import { describe, expect, it } from "vitest";
import type { HealthArticle } from "./types";
import { TOPICS, articlesOfTopic, knownTopics, searchArticles, searchWords, topicsFor, topicsInUse } from "./topics";
import { ARTICLE_SLUG_PATTERN } from "./types";

const article = (a: Partial<HealthArticle> & Pick<HealthArticle, "slug" | "title">): HealthArticle => ({
  type: "MEDICAL", description: "", content: "", coverImageUrl: null, coverImageAlt: null, relatedConditionSlug: null, disclosure: null,
  references: [], author: null, reviewer: null, publishedAt: "2026-10-01T00:00:00Z", updatedAt: "2026-10-01T00:00:00Z", ...a,
});

describe("topics", () => {
  it("every topic has an address-safe slug of at most 40 characters, and no slug repeats", () => {
    for (const t of TOPICS) {
      expect(t.slug).toMatch(ARTICLE_SLUG_PATTERN);
      expect(t.slug.length).toBeLessThanOrEqual(40);
    }
    expect(new Set(TOPICS.map((t) => t.slug)).size).toBe(TOPICS.length);
  });

  it("keeps only topics of the list, once each, at most three", () => {
    expect(knownTopics(["abdm", "made-up", "abdm", 7, "diabetes", "cancer", "heart-health"])).toEqual(["abdm", "diabetes", "cancer"]);
    expect(knownTopics(null)).toEqual([]);
  });

  it("offers an article's own kind of topic first", () => {
    expect(topicsFor("SECTOR_UPDATE")[0].group).toBe("sector");
    expect(topicsFor("MEDICAL")[0].group).toBe("health");
    expect(topicsFor("MEDICAL")).toHaveLength(TOPICS.length);
  });

  it("lists the topics that have articles, most articles first", () => {
    const all = [article({ slug: "a", title: "A", topics: ["abdm", "digital-health"] }), article({ slug: "b", title: "B", topics: ["digital-health"] }), article({ slug: "c", title: "C" })];
    expect(topicsInUse(all).map((t) => [t.topic.slug, t.count])).toEqual([["digital-health", 2], ["abdm", 1]]);
    expect(articlesOfTopic(all, "abdm").map((a) => a.slug)).toEqual(["a"]);
  });
});

describe("searchArticles", () => {
  const all = [
    article({ slug: "sugar", title: "Managing blood sugar", content: "Check your pressure too.", publishedAt: "2026-09-01T00:00:00Z" }),
    article({ slug: "bp", title: "Living with high blood pressure", description: "What the numbers mean.", publishedAt: "2026-10-01T00:00:00Z" }),
    article({ slug: "records", type: "SECTOR_UPDATE", title: "Hospital records are changing", topics: ["abdm"], author: { id: "1", name: "Rohan Mehta", kind: "WRITER", speciality: null, qualification: null, roleTitle: null, organisation: "Northfield", photoUrl: null, registrationNumber: null, registrationCouncil: null, verified: false } }),
  ];

  it("finds articles that hold every word, with a title match ahead of a text match", () => {
    expect(searchArticles(all, "pressure").map((a) => a.slug)).toEqual(["bp", "sugar"]);
    expect(searchArticles(all, "blood pressure").map((a) => a.slug)).toEqual(["bp", "sugar"]);
    expect(searchArticles(all, "blood numbers").map((a) => a.slug)).toEqual(["bp"]);
  });

  it("matches a topic's name and the writer's name or organisation", () => {
    expect(searchArticles(all, "ABDM").map((a) => a.slug)).toEqual(["records"]);
    expect(searchArticles(all, "rohan").map((a) => a.slug)).toEqual(["records"]);
    expect(searchArticles(all, "northfield records").map((a) => a.slug)).toEqual(["records"]);
  });

  it("returns nothing for an empty search or one with no match", () => {
    expect(searchArticles(all, "  ?! ")).toEqual([]);
    expect(searchArticles(all, "blood zebra")).toEqual([]);
  });

  it("reads the words of a search in any script and ignores punctuation", () => {
    expect(searchWords("Blood-pressure, (high)!")).toEqual(["blood", "pressure", "high"]);
    expect(searchWords("मधुमेह क्या है?")).toEqual(["मधुमेह", "क्या", "है"]);
  });
});
