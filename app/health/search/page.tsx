import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { MAX_QUERY_LENGTH, SEARCH_PATH, searchArticles, topicsInUse } from "@/lib/health-wiki/topics";
import ArticleListPage from "@/components/health-wiki/ArticleListPage";
import TopicChips from "@/components/health-wiki/TopicChips";
import WikiSearchBox from "@/components/health-wiki/WikiSearchBox";

// Search results are for the person searching, not for search engines.
export const metadata: Metadata = {
  title: "Search the Health Wiki",
  description: "Search health guides and writing on the health sector on Doctor Dekho.",
  robots: { index: false, follow: true },
};

export default async function HealthWikiSearchPage({ searchParams }: { searchParams?: { q?: string | string[] } }) {
  const raw = Array.isArray(searchParams?.q) ? searchParams?.q[0] : searchParams?.q;
  const query = (raw ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const all = await getPublishedArticles();
  const results = query ? searchArticles(all, query) : [];
  const topics = topicsInUse(all).map((t) => t.topic.slug);

  return (
    <ArticleListPage
      crumb={{ name: "Search", path: SEARCH_PATH }}
      title={query ? `Results for “${query}”` : "Search the Health Wiki"}
      intro={query
        ? `${results.length === 0 ? "No articles" : results.length === 1 ? "1 article" : `${results.length} articles`} found in medical guides and Insights.`
        : "Search medical guides and writing on the health sector by subject, topic or writer."}
      tools={<>
        <WikiSearchBox query={query} autoFocus={!query} />
        {topics.length > 0 && <div className="mb-8"><TopicChips slugs={topics} label="Browse by topic" /></div>}
      </>}
      articles={results}
      empty={query
        ? { title: "Nothing matched your search", text: <>Try fewer or different words, or browse <Link href="/health" className="font-semibold text-brand-teal-ink hover:underline">medical guides</Link> and <Link href="/insights" className="font-semibold text-brand-teal-ink hover:underline">Insights</Link>.</> }
        : { title: "Type a word or two above", text: "For example: diabetes, ABDM, hospital billing." }}
    />
  );
}
