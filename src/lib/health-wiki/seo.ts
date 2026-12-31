import { SITE_URL } from "@/lib/site";
import { DESCRIPTION_MAX } from "@/lib/seo/titles";
import type { ArticlePerson, HealthArticle } from "./types";

/** Where writing about the health sector lives: its own section, apart from the medical guides under /health. */
export const INSIGHTS_PATH = "/insights";

/**
 * An article's address. A medical guide is at /health/conditions/{slug}; writing about the health sector (a SECTOR_UPDATE) is at
 * /insights/{slug}. Each kind answers only at its own address; the other one redirects there for good.
 */
export const articlePath = (a: Pick<HealthArticle, "slug" | "type">) =>
  a.type === "SECTOR_UPDATE" ? `${INSIGHTS_PATH}/${a.slug}` : `/health/conditions/${a.slug}`;

/**
 * The picture shown when an article with no cover is shared: the site's card with the article's own title and writer on it
 * (drawn by /api/og), in place of the same card for every article.
 */
export function articleShareImage(a: Pick<HealthArticle, "title" | "author" | "type">): string {
  const title = a.title.length > 90 ? `${a.title.slice(0, 87).trimEnd()}…` : a.title;
  const section = a.type === "SECTOR_UPDATE" ? "Doctor Dekho Insights" : "Doctor Dekho Health Wiki";
  const subtitle = a.author ? `By ${a.author.name} · ${section}` : section;
  return `${SITE_URL}/api/og?${new URLSearchParams({ title, subtitle }).toString()}`;
}

/** A doctor writing a medical article is a Physician in the page's structured data; anyone else is a Person. */
const physician = (a: Pick<HealthArticle, "type">, p: ArticlePerson) => a.type === "MEDICAL" && p.kind !== "WRITER" && p.kind !== "HEALTH_WORKER" && p.kind !== "STAFF";

const absolute = (url: string) => (url.startsWith("/") ? `${SITE_URL}${url}` : url);

const person = (p: ArticlePerson, physician: boolean) => ({
  "@type": physician ? "Physician" : "Person",
  name: p.name,
  ...(p.photoUrl ? { image: absolute(p.photoUrl) } : {}),
  ...(p.organisation ? { affiliation: { "@type": "Organization", name: p.organisation } } : {}),
});

/** Markdown to plain words: no images, link addresses, heading marks, list markers or emphasis. */
const plain = (md: string) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * What a search result and a shared link say about the article. The author's own description when there is
 * one; otherwise the opening of the text (skipping headings and pictures), cut at a word, so the page never
 * goes out with an empty description.
 */
export function articleDescription(a: Pick<HealthArticle, "description" | "content">): string {
  const own = a.description.trim();
  if (own) return own;
  const body = a.content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block && !block.startsWith("#") && !block.startsWith("!["))
    .map(plain)
    .filter(Boolean)
    .join(" ");
  if (body.length <= DESCRIPTION_MAX) return body;
  const cut = body.slice(0, DESCRIPTION_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** One reference line as a cited work: the words, and the first web address when the line has one. */
function citation(line: string) {
  const link = line.match(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
  if (link) return { "@type": "CreativeWork", name: link[1], url: link[2] };
  const bare = line.match(/https?:\/\/[^\s<>"]+/);
  return bare
    ? { "@type": "CreativeWork", name: line.replace(bare[0], "").replace(/[\s,;:.\-–—]+$/, "").trim() || bare[0], url: bare[0] }
    : { "@type": "CreativeWork", name: line };
}

/**
 * JSON-LD for an article page.
 * A MEDICAL article is a MedicalWebPage and names its reviewer. A SECTOR_UPDATE is a plain
 * NewsArticle: it is not medical content, so it must not claim medical types or a reviewer.
 */
export function buildArticleJsonLd(a: HealthArticle) {
  const base = {
    "@context": "https://schema.org",
    headline: a.title,
    description: articleDescription(a),
    datePublished: a.publishedAt,
    dateModified: a.updatedAt,
    mainEntityOfPage: `${SITE_URL}${articlePath(a)}`,
    ...(a.coverImageUrl ? { image: absolute(a.coverImageUrl) } : {}),
    ...(a.references.length ? { citation: a.references.map(citation) } : {}),
    ...(a.author
      // One writer is given as before; with co-authors, all of them in order.
      ? { author: a.coAuthors?.length ? [a.author, ...a.coAuthors].map((p) => person(p, physician(a, p))) : person(a.author, physician(a, a.author)) }
      : {}),
  };

  if (a.type === "SECTOR_UPDATE") return { ...base, "@type": "NewsArticle" };

  return {
    ...base,
    "@type": ["MedicalWebPage", "Article"],
    ...(a.reviewer ? { reviewedBy: person(a.reviewer, true), lastReviewed: a.updatedAt } : {}),
    ...(a.relatedConditionSlug ? { about: { "@type": "MedicalCondition", name: a.relatedConditionSlug.replace(/-/g, " ") } } : {}),
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path}`,
    })),
  };
}

/** JSON for a <script type="application/ld+json">. "<" is escaped so article text cannot close the tag. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
