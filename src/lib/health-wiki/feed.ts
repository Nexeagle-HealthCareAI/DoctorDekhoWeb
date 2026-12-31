// RSS feeds of the Health Wiki, and the words for "Cite this article".
import { SITE_URL } from "@/lib/site";
import { articleDescription, articlePath } from "./seo";
import type { HealthArticle } from "./types";

export const FEED_LIMIT = 30;
export const HEALTH_FEED_PATH = "/health/feed.xml";
export const INSIGHTS_FEED_PATH = "/insights/feed.xml";

/** Text made safe for XML, with the control characters XML 1.0 forbids removed. */
export const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const rfc822 = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
};

interface FeedInfo { title: string; description: string; /** The page the feed belongs to, e.g. /insights. */ pagePath: string; feedPath: string }

/** An RSS 2.0 feed of the newest articles: title, link, summary, writer and date. The full text stays on the site. */
export function buildFeed(articles: HealthArticle[], info: FeedInfo): string {
  const newest = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, FEED_LIMIT);
  const built = rfc822(newest[0]?.updatedAt ?? "") ?? rfc822(newest[0]?.publishedAt ?? "");
  const items = newest.map((a) => {
    const url = `${SITE_URL}${articlePath(a)}`;
    const date = rfc822(a.publishedAt);
    return [
      "    <item>",
      `      <title>${xml(a.title)}</title>`,
      `      <link>${xml(url)}</link>`,
      `      <guid isPermaLink="true">${xml(url)}</guid>`,
      `      <description>${xml(articleDescription(a))}</description>`,
      ...(a.author ? [`      <dc:creator>${xml(a.author.name)}</dc:creator>`] : []),
      ...(date ? [`      <pubDate>${date}</pubDate>`] : []),
      "    </item>",
    ].join("\n");
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${xml(info.title)}</title>`,
    `    <link>${xml(`${SITE_URL}${info.pagePath}`)}</link>`,
    `    <description>${xml(info.description)}</description>`,
    "    <language>en-IN</language>",
    `    <atom:link href="${xml(`${SITE_URL}${info.feedPath}`)}" rel="self" type="application/rss+xml" />`,
    ...(built ? [`    <lastBuildDate>${built}</lastBuildDate>`] : []),
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

export const feedResponse = (body: string) =>
  new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" } });

const longDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
};

/** How to cite the article in running text: Writer. "Title." Doctor Dekho Health Wiki, 12 October 2026. Address */
export function citationText(a: Pick<HealthArticle, "title" | "author" | "publishedAt" | "slug" | "type">): string {
  const date = longDate(a.publishedAt);
  const title = a.title.replace(/[.\s]+$/, "");
  return `${a.author ? `${a.author.name}. ` : ""}"${title}." Doctor Dekho Health Wiki${date ? `, ${date}` : ""}. ${SITE_URL}${articlePath(a)}`;
}

/** The same as a BibTeX entry, for people who keep their references in a file. */
export function citationBibtex(a: Pick<HealthArticle, "title" | "author" | "publishedAt" | "slug" | "type">): string {
  const year = new Date(a.publishedAt).getUTCFullYear();
  const safe = (s: string) => s.replace(/[{}\\]/g, "");
  const key = `doctordekho-${a.slug}`.slice(0, 60);
  return [
    `@misc{${key},`,
    ...(a.author ? [`  author = {${safe(a.author.name)}},`] : []),
    `  title = {${safe(a.title)}},`,
    "  howpublished = {Doctor Dekho Health Wiki},",
    ...(Number.isNaN(year) ? [] : [`  year = {${year}},`]),
    `  url = {${SITE_URL}${articlePath(a)}}`,
    "}",
  ].join("\n");
}
