import { ARTICLE_KINDS } from "@/lib/health-wiki/kinds";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_PATH, buildBreadcrumbJsonLd, jsonLdString } from "@/lib/health-wiki/seo";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ArticleCard from "@/components/health-wiki/ArticleCard";
import JoinCallout from "@/components/health-wiki/JoinCallout";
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

  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Health Wiki", path: "/health" },
    { name: "Insights", path: INSIGHTS_PATH },
  ]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <PatientTopBar wide />

      <main className="flex-1 pb-24">
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Link href="/" className="hover:text-brand-teal">Home</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <Link href="/health" className="hover:text-brand-teal">Health Wiki</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-slate-800" aria-current="page">Insights</span>
            </nav>
          </div>
        </div>

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mb-3">Insights</h1>
          <p className="text-lg text-slate-600 mb-8 max-w-3xl leading-relaxed">
            Writing on health technology, hospital operations, research and policy, from the people who build and run healthcare.
            These articles are not medical advice.
          </p>

          {/* Articles at the left; on a large screen the invitation to write sits in a column at the right and stays in view while scrolling.
              On a phone or tablet the same card follows the articles. */}
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8 xl:gap-10 lg:items-start">
            <div className="min-w-0">
              <WikiSearchBox />
              <p className="text-xs text-slate-500 -mt-3 mb-6">Follow new articles in a feed reader: <a href={INSIGHTS_FEED_PATH} className="font-semibold text-brand-teal-ink hover:underline">RSS feed</a></p>
              <TypeFilter value="insights" />
              {kinds.length > 0 && (
                <nav aria-label="Kind of article" className="flex flex-wrap gap-2 mb-6 -mt-3">
                  {[{ param: "", label: "All" }, ...kinds].map((k) => {
                    const on = (chosen?.param ?? "") === k.param;
                    return (
                      <Link key={k.param} href={k.param ? `${INSIGHTS_PATH}?kind=${k.param}` : INSIGHTS_PATH} aria-current={on ? "page" : undefined}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal ${on ? "bg-violet-50 text-violet-700 border-violet-200" : "bg-white text-slate-600 border-slate-200 hover:border-violet-200"}`}>
                        {k.label}
                      </Link>
                    );
                  })}
                </nav>
              )}
              {topics.length > 0 && <div className="mb-8 -mt-3"><TopicChips slugs={topics} label="Browse by topic" /></div>}

              {articles.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <p className="font-display text-lg font-bold text-slate-900 mb-1">No articles here yet</p>
                  <p className="text-sm text-slate-500">Be the first to write one.</p>
                </div>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6 list-none p-0">
                  {articles.map((article, i) => (
                    <li key={article.slug} className="flex">
                      <div className="flex w-full"><ArticleCard article={article} priority={i < 3} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <aside aria-label="Contribute" className="mt-10 lg:mt-0 lg:sticky lg:top-28">
              <JoinCallout variant="sidebar" />
            </aside>
          </div>
        </div>
      </main>

      <PatientFooter />
    </div>
  );
}
