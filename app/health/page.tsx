import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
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

  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Health Wiki", path: "/health" },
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
              <span className="text-slate-800" aria-current="page">Health Wiki</span>
            </nav>
          </div>
        </div>

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mb-3">Health Wiki</h1>
          <p className="text-lg text-slate-600 mb-8 max-w-3xl leading-relaxed">
            Health guides on common conditions and symptoms, written or reviewed by verified doctors.
          </p>

          {/* Articles at the left; on a large screen the invitation to write sits in a column at the right and stays in view while scrolling.
              On a phone or tablet the same card follows the articles. */}
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8 xl:gap-10 lg:items-start">
            <div className="min-w-0">
              <WikiSearchBox />
              <p className="text-xs text-slate-500 -mt-3 mb-6">Follow new articles in a feed reader: <a href={HEALTH_FEED_PATH} className="font-semibold text-brand-teal-ink hover:underline">RSS feed</a></p>
              {hasSectorUpdates && <TypeFilter value="medical" />}
              {topics.length > 0 && <div className="mb-8 -mt-3"><TopicChips slugs={topics} label="Browse by topic" /></div>}

              {articles.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <p className="font-display text-lg font-bold text-slate-900 mb-1">No articles here yet</p>
                  <p className="text-sm text-slate-500">New guides are added regularly.</p>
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
