import type { ReactNode } from "react";
import type { HealthArticle } from "@/lib/health-wiki/types";
import ArticleCard from "./ArticleCard";
import JoinCallout from "./JoinCallout";
import WikiFrame, { WIKI_TITLE } from "./WikiFrame";

interface Props {
  /** The page's own name and address, after Home and, except on /health itself, Health Wiki. */
  crumb: { name: string; path: string };
  title: string;
  intro: ReactNode;
  /** Shown between the intro and the articles: a search box, the sections, topic links. */
  tools?: ReactNode;
  articles: HealthArticle[];
  empty: { title: string; text: ReactNode };
  /** Under the articles, such as the link to the RSS feed. */
  after?: ReactNode;
}

/** A page that lists articles: /health, /insights, the topic pages and the search results. */
export default function ArticleListPage({ crumb, title, intro, tools, articles, empty, after }: Props) {
  const home = { name: "Home", path: "/" }, wiki = { name: "Health Wiki", path: "/health" };
  return (
    <WikiFrame crumbs={crumb.path === wiki.path ? [home, crumb] : [home, wiki, crumb]}>
      <h1 className={WIKI_TITLE}>{title}</h1>
      <div className="mt-2.5 max-w-[42em] text-lg text-dd-text">{intro}</div>
      {tools && <div className="mt-5 flex flex-col gap-4">{tools}</div>}
      <div className="mt-6 flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
        <div className="min-w-0">
          {articles.length === 0 ? (
            <div className="rounded-[14px] border border-dd-line bg-white px-4 py-6 md:px-5">
              <p className="font-bold text-dd-ink">{empty.title}</p>
              <div className="mt-1 text-dd-text">{empty.text}</div>
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {articles.map((article, i) => <li key={article.slug} className="flex min-w-0"><ArticleCard article={article} priority={i < 4} /></li>)}
            </ul>
          )}
          {after}
        </div>
        <aside aria-label="Contribute"><JoinCallout /></aside>
      </div>
    </WikiFrame>
  );
}
