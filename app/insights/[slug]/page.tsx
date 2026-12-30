import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ArticleView, { articleMetadata } from "@/components/health-wiki/ArticleView";
import { articlePath } from "@/lib/health-wiki/seo";
import { getPublishedArticle, getPublishedArticles } from "@/lib/health-wiki/server";

interface PageProps {
  params: { slug: string };
}

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    return (await getPublishedArticles()).filter((a) => a.type === "SECTOR_UPDATE").map((a) => ({ slug: a.slug }));
  } catch {
    // Build without a reachable API: pages are then rendered on first request instead.
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const article = await getPublishedArticle(params.slug);
  if (!article) return { title: "Not Found", robots: { index: false } };
  return articleMetadata(article);
}

export default async function InsightArticlePage({ params }: PageProps) {
  const article = await getPublishedArticle(params.slug);
  if (!article) notFound();
  // A medical guide lives under /health: someone who types its name here is sent to its real address.
  if (article.type !== "SECTOR_UPDATE") permanentRedirect(articlePath(article));
  return <ArticleView article={article} />;
}
