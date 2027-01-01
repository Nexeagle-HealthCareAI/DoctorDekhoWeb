import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_PATH } from "@/lib/health-wiki/seo";
import ArticleListPage from "@/components/health-wiki/ArticleListPage";
import TypeFilter from "@/components/health-wiki/TypeFilter";
import TopicChips from "@/components/health-wiki/TopicChips";
import WikiSearchBox from "@/components/health-wiki/WikiSearchBox";
import { topicsInUse } from "@/lib/health-wiki/topics";
import { HEALTH_FEED_PATH } from "@/lib/health-wiki/feed";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

// The root layout's title template appends "| Doctor Dekho"; do not repeat the brand here.
export const metadata: Metadata = {
  title: "Health Wiki — Medically Reviewed Guides",
  description:
    "Health guides on common conditions, tests and treatment, written or reviewed by verified doctors, on Doctor Dekho.",
  alternates: { canonical: "/health", types: { "application/rss+xml": HEALTH_FEED_PATH } },
  openGraph: { title: "Health Wiki", description: "Health guides written or reviewed by verified doctors.", url: "/health", type: "website", images: DEFAULT_OG_IMAGES },
};

export const revalidate = 300;

export default async function HealthWikiIndexPage({ searchParams }: { searchParams?: { type?: string | string[] } }) {
  // Writing about the health sector has its own section. The old filtered view of this page sends people there for good.
  if (searchParams?.type === "sector-update") permanentRedirect(INSIGHTS_PATH);
  const all = await getPublishedArticles();
  const articles = all.filter((a) => a.type === "MEDICAL");
  const topics = topicsInUse(articles).map((t) => t.topic.slug);
  const hasSectorUpdates = all.some((a) => a.type === "SECTOR_UPDATE");

  return (
    <ArticleListPage
      crumb={{ name: "Health Wiki", path: "/health" }}
      title="Health Wiki"
      intro="Health guides on common conditions and symptoms, written or reviewed by verified doctors."
      tools={<>
        <WikiSearchBox />
        {hasSectorUpdates && <TypeFilter value="medical" />}
        <TopicChips slugs={topics} label="Browse by topic" />
      </>}
      articles={articles}
      empty={{ title: "No articles here yet", text: "New guides are added regularly." }}
      after={<p className="mt-4 text-sm text-dd-dim">Follow new articles in a feed reader: <a href={HEALTH_FEED_PATH} className="font-semibold text-dd-teal underline underline-offset-[3px]">RSS feed</a></p>}
    />
  );
}
