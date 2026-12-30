import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ArticleView, { articleMetadata } from "@/components/health-wiki/ArticleView";
import { articlePath } from "@/lib/health-wiki/seo";
import { getPublishedArticle, getPublishedArticles } from "@/lib/health-wiki/server";

interface PageProps {
  params: { condition: string };
}

// Articles change when the content team publishes, not on every visit. The data call underneath
// is cached too (see getPublishedArticles), so this is cheap.
export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    return (await getPublishedArticles()).filter((a) => a.type === "MEDICAL").map((a) => ({ condition: a.slug }));
  } catch {
    // Build without a reachable API: pages are then rendered on first request instead.
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const article = await getPublishedArticle(params.condition);
  if (!article) return { title: "Not Found", robots: { index: false } };
  return articleMetadata(article);
}

export default async function HealthArticlePage({ params }: PageProps) {
  const article = await getPublishedArticle(params.condition);
  if (!article) notFound();
  // Writing about the health sector moved to /insights. Its old address here sends readers and search engines there for good.
  if (article.type !== "MEDICAL") permanentRedirect(articlePath(article));
  return <ArticleView article={article} />;
}
