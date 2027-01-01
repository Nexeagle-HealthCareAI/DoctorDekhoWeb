import Link from "next/link";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import ArticleCard from "@/components/health-wiki/ArticleCard";
import { WIKI_H2 } from "@/components/health-wiki/WikiFrame";

/** The newest Health Wiki articles, for the home page. Renders nothing when there are none, or when they cannot be loaded. */
export default async function LatestArticles({ count = 3 }: { count?: number }) {
  const articles = await getPublishedArticles().catch(() => []);
  const newest = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, count);
  if (newest.length === 0) return null;
  return (
    <section aria-labelledby="latest-articles" className="border-t border-dd-line bg-white py-9">
      <div className="mx-auto max-w-[1360px] px-4 md:px-6 min-[1200px]:px-8">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="latest-articles" className={WIKI_H2}>From the Health Wiki</h2>
          <Link href="/health" className="flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">All articles</Link>
        </div>
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {newest.map((a) => <li key={a.slug} className="flex min-w-0"><ArticleCard article={a} /></li>)}
        </ul>
      </div>
    </section>
  );
}
