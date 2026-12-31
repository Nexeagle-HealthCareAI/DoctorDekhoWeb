import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import ArticleCard from "@/components/health-wiki/ArticleCard";

/** The newest Health Wiki articles, for the home page. Renders nothing when there are none, or when they cannot be loaded. */
export default async function LatestArticles({ count = 3 }: { count?: number }) {
  const articles = await getPublishedArticles().catch(() => []);
  const newest = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, count);
  if (newest.length === 0) return null;
  return (
    <section aria-labelledby="latest-articles" className="border-t border-slate-200 bg-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 id="latest-articles" className="font-display text-2xl font-extrabold text-slate-900">From the Health Wiki</h2>
            <p className="text-sm text-slate-600 mt-1">Health guides by verified doctors, and writing from the people who build and run healthcare.</p>
          </div>
          <Link href="/health" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-teal-ink hover:underline">All articles <ArrowRight className="w-4 h-4" aria-hidden="true" /></Link>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 list-none p-0">
          {newest.map((a) => <li key={a.slug} className="flex"><div className="flex w-full"><ArticleCard article={a} /></div></li>)}
        </ul>
      </div>
    </section>
  );
}
