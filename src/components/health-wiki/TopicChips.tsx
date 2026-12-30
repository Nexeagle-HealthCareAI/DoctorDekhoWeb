import Link from "next/link";
import { topicBySlug, topicPath } from "@/lib/health-wiki/topics";

/** Links to the pages of the given topics. Renders nothing when there are none. `current` marks the topic whose page this is. */
export default function TopicChips({ slugs, current, label = "Topics", link = true }: { slugs: string[] | undefined; current?: string; label?: string; link?: boolean }) {
  const topics = (slugs ?? []).map(topicBySlug).filter((t): t is NonNullable<typeof t> => t !== null);
  if (topics.length === 0) return null;
  const chip = "px-3 py-1.5 rounded-full text-xs font-semibold border transition";
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {topics.map((t) =>
        t.slug === current
          ? <span key={t.slug} aria-current="page" className={`${chip} bg-brand-teal-ink text-white border-brand-teal-ink`}>{t.label}</span>
          : link
          ? <Link key={t.slug} href={topicPath(t.slug)} className={`${chip} bg-white text-slate-700 border-slate-200 hover:border-brand-teal/50 hover:text-brand-teal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal`}>{t.label}</Link>
          : <span key={t.slug} className={`${chip} bg-white text-slate-700 border-slate-200`}>{t.label}</span>)}
    </nav>
  );
}
