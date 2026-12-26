import sitemap from "@/app/sitemap";
import { getPageText, getPlaces } from "@/lib/cms/site";
import { specialties } from "@/data/patient";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articlePath } from "@/lib/health-wiki/seo";
import { llmsTxt } from "@/lib/seo/llms";
import { placeLabel } from "@/lib/seo/placeAliases";
import { SITE_URL, IS_PRODUCTION_SITE } from "@/lib/site";

// GET /llms.txt: a plain guide to the site for AI assistants (see src/lib/seo/llms.ts), rebuilt at most once an hour.
export const revalidate = 3600;

export async function GET() {
  if (!IS_PRODUCTION_SITE) return new Response("# Doctor Dekho (test site)\n\n> This is a test copy of Doctor Dekho. Use the live site.\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const [entries, places, articles, cms] = await Promise.all([
    sitemap(),
    getPlaces(),
    getPublishedArticles().catch(() => []),
    getPageText("/llms.txt").catch(() => null),
  ]);
  const text = llmsTxt({
    siteUrl: SITE_URL,
    urls: entries.map((e) => e.url),
    towns: Object.fromEntries(places.cities.map((c) => [c.id, placeLabel(c.name)])),
    specialties: Object.fromEntries(specialties.map((s) => [s.id, s.name])),
    articles: articles.map((a) => ({ title: a.title, description: a.description, path: articlePath(a.slug) })),
    notes: cms?.intro,
  });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
