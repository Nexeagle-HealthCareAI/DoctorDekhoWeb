import Link from "next/link";
import { articlePath } from "@/lib/health-wiki/seo";
import type { HealthArticle } from "@/lib/health-wiki/types";

export default function RelatedArticles({ articles }: { articles: HealthArticle[] }) {
  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="more-wiki-heading">
      <h2 id="more-wiki-heading" className="mb-1 font-sans text-[17px] font-bold leading-snug tracking-normal text-dd-ink">More to read</h2>
      <ul>
        {articles.map((a) => (
          <li key={a.slug} className="border-t border-dd-line">
            <Link href={articlePath(a)} className="flex min-h-[44px] items-center py-2 text-dd-teal underline underline-offset-[3px]">{a.title}</Link>
          </li>
        ))}
        <li className="border-t border-dd-line"><Link href="/health" className="flex min-h-[44px] items-center py-2 font-semibold text-dd-ink hover:text-dd-teal">All Health Wiki articles</Link></li>
      </ul>
    </section>
  );
}
