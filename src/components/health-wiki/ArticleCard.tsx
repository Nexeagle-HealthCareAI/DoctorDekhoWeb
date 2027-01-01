import Link from "next/link";
import { formatDate } from "@/lib/health-wiki/format";
import { readingLabel } from "@/lib/health-wiki/reading";
import { articlePath } from "@/lib/health-wiki/seo";
import type { HealthArticle } from "@/lib/health-wiki/types";
import TypeBadge from "./TypeBadge";

/** One article in a list: what it is about, which doctor stands behind it, and how long it takes to read. */
export default function ArticleCard({ article, priority = false }: { article: HealthArticle; priority?: boolean }) {
  const { reviewer, author } = article;
  return (
    <Link href={articlePath(article)} className="group flex w-full min-w-0 flex-col rounded-[14px] border border-dd-line bg-white p-4 hover:border-dd-teal">
      <span className="flex items-start justify-between gap-3.5">
        <span className="min-w-0">
          <TypeBadge type={article.type} kind={article.kind} />
          <h2 className="mt-1 break-words font-sans text-[17px] font-bold leading-[1.35] tracking-normal text-dd-ink group-hover:text-dd-teal">{article.title}</h2>
        </span>
        {article.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={article.coverImageUrl} alt="" width={96} height={72} loading={priority ? "eager" : "lazy"} decoding="async" className="h-[72px] w-24 shrink-0 rounded-[10px] bg-dd-tint object-cover object-right" />
        )}
      </span>
      {article.description && <span className="mt-2 line-clamp-2 text-[15px] leading-normal text-dd-text">{article.description}</span>}
      <span className="mt-auto block pt-3 text-sm text-dd-dim">
        {reviewer ? <span className="block font-semibold text-dd-ink">Checked by {reviewer.name}</span> : author ? <span className="block font-semibold text-dd-ink">By {author.name}</span> : null}
        <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time>{readingLabel(article.content) ? ` · ${readingLabel(article.content)}` : ""}
      </span>
    </Link>
  );
}
