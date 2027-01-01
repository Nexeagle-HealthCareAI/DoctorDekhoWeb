import { ARTICLE_KINDS } from "@/lib/health-wiki/kinds";
import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_PATH } from "@/lib/health-wiki/seo";
import ArticleListPage from "@/components/health-wiki/ArticleListPage";
import TypeFilter from "@/components/health-wiki/TypeFilter";
import TopicChips from "@/components/health-wiki/TopicChips";
import WikiSearchBox from "@/components/health-wiki/WikiSearchBox";
import { topicsInUse } from "@/lib/health-wiki/topics";
import { INSIGHTS_FEED_PATH } from "@/lib/health-wiki/feed";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

// The root layout's title template appends "| Doctor Dekho"; do not repeat the brand here.
export const metadata: Metadata = {
  title: "Insights: health technology, hospitals and policy",
  description:
    "Writing on health technology, hospital operations, research and policy from the people who build and run healthcare, on Doctor Dekho.",
  alternates: { canonical: INSIGHTS_PATH, types: { "application/rss+xml": INSIGHTS_FEED_PATH } },
  openGraph: { title: "Insights", description: "Health technology, hospital operations, research and policy, from the people who build and run healthcare.", url: INSIGHTS_PATH, type: "website", images: DEFAULT_OG_IMAGES },
};

export const revalidate = 300;

export default async function InsightsIndexPage({ searchParams }: { searchParams?: { kind?: string | string[] } }) {
  const every = (await getPublishedArticles()).filter((a) => a.type === "SECTOR_UPDATE");
  // The kinds that have at least one article, and the one being looked at (/insights?kind=research). The page's own address stays /insights.
  const kinds = ARTICLE_KINDS.filter((k) => every.some((a) => a.kind === k.value));
  const chosen = kinds.find((k) => k.param === searchParams?.kind) ?? null;
  const articles = chosen ? every.filter((a) => a.kind === chosen.value) : every;

  const topics = topicsInUse(every).map((t) => t.topic.slug);

  return (
    <ArticleListPage
      crumb={{ name: "Insights", path: INSIGHTS_PATH }}
      title="Insights"
      intro="Writing on health technology, hospital operations, research and policy, from the people who build and run healthcare. These articles are not medical advice."
      tools={<>
        <WikiSearchBox />
        <TypeFilter value="insights" />
        {kinds.length > 0 && (
          <nav aria-label="Kind of article" className="flex flex-wrap gap-2">
            {[{ param: "", label: "All" }, ...kinds].map((k) => {
              const on = (chosen?.param ?? "") === k.param;
              return (
                <Link key={k.param} href={k.param ? `${INSIGHTS_PATH}?kind=${k.param}` : INSIGHTS_PATH} aria-current={on ? "page" : undefined}
                  className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 text-sm font-semibold ${on ? "border-dd-teal bg-dd-teal text-white" : "border-dd-line bg-white text-dd-text hover:border-dd-teal"}`}>
                  {k.label}
                </Link>
              );
            })}
          </nav>
        )}
        <TopicChips slugs={topics} label="Browse by topic" />
      </>}
      articles={articles}
      empty={{ title: "No articles here yet", text: "Be the first to write one." }}
      after={<p className="mt-4 text-sm text-dd-dim">Follow new articles in a feed reader: <a href={INSIGHTS_FEED_PATH} className="font-semibold text-dd-teal underline underline-offset-[3px]">RSS feed</a></p>}
    />
  );
}
