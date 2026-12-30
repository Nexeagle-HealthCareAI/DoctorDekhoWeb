import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articlesOfTopic, topicBySlug, topicPath, topicsInUse } from "@/lib/health-wiki/topics";
import ArticleListPage from "@/components/health-wiki/ArticleListPage";
import TopicChips from "@/components/health-wiki/TopicChips";
import WikiSearchBox from "@/components/health-wiki/WikiSearchBox";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/openGraph";

export const revalidate = 300;

interface Props { params: { topic: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = topicBySlug(params.topic);
  if (!topic) return { title: "Topic not found", robots: { index: false, follow: false } };
  const count = articlesOfTopic(await getPublishedArticles(), topic.slug).length;
  return {
    // The root layout's title template appends "| Doctor Dekho".
    title: `${topic.label}: articles and guides`,
    description: topic.about,
    alternates: { canonical: topicPath(topic.slug) },
    // A topic nobody has written on yet is not offered to search engines.
    ...(count === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title: topic.label, description: topic.about, url: topicPath(topic.slug), type: "website", images: DEFAULT_OG_IMAGES },
  };
}

export default async function TopicPage({ params }: Props) {
  const topic = topicBySlug(params.topic);
  if (!topic) notFound();
  const all = await getPublishedArticles();
  const articles = articlesOfTopic(all, topic.slug);
  const others = topicsInUse(all).map((t) => t.topic.slug);

  return (
    <ArticleListPage
      crumb={{ name: topic.label, path: topicPath(topic.slug) }}
      title={topic.label}
      intro={topic.about}
      tools={<>
        <WikiSearchBox />
        {others.length > 1 && <div className="mb-8"><TopicChips slugs={others} current={topic.slug} label="All topics" /></div>}
      </>}
      articles={articles}
      empty={{ title: "No articles on this topic yet", text: "Be the first to write one." }}
    />
  );
}
