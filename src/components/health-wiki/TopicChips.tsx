import Link from "next/link";
import { topicBySlug, topicPath } from "@/lib/health-wiki/topics";

/** Links to the pages of the given topics. Renders nothing when there are none. `current` marks the topic whose page this is. */
export default function TopicChips({ slugs, current, label = "Topics", link = true }: { slugs: string[] | undefined; current?: string; label?: string; link?: boolean }) {
  const topics = (slugs ?? []).map(topicBySlug).filter((t): t is NonNullable<typeof t> => t !== null);
  if (topics.length === 0) return null;
  const chip = "inline-flex min-h-[40px] items-center rounded-full border px-3.5 text-sm font-semibold";
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {topics.map((t) =>
        t.slug === current
          ? <span key={t.slug} aria-current="page" className={`${chip} bg-dd-teal text-white border-dd-teal`}>{t.label}</span>
          : link
          ? <Link key={t.slug} href={topicPath(t.slug)} className={`${chip} bg-white text-dd-text border-dd-line hover:border-dd-teal hover:text-dd-teal focus-visible:outline focus-visible:outline-2 focus-visible:outline-dd-teal`}>{t.label}</Link>
          : <span key={t.slug} className={`${chip} bg-white text-dd-text border-dd-line`}>{t.label}</span>)}
    </nav>
  );
}
