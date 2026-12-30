import Link from "next/link";
import { BookOpen } from "lucide-react";
import { formatDate } from "@/lib/health-wiki/format";
import { articlePath } from "@/lib/health-wiki/seo";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { articlesByDoctor } from "@/lib/health-wiki/writers";

/**
 * On a doctor's own page: the Health Wiki articles this doctor wrote or reviewed, and a link to their writer's page. Shows nothing for a
 * doctor with no article, or when the articles cannot be read (the doctor's page must never fail because of the Health Wiki).
 */
export default async function DoctorArticles({ doctorId, doctorName }: { doctorId: string; doctorName: string }) {
  let found: ReturnType<typeof articlesByDoctor>;
  try {
    found = articlesByDoctor(await getPublishedArticles(), doctorId);
  } catch {
    return null;
  }
  if (found.articles.length === 0) return null;
  const shown = found.articles.slice(0, 4);
  return (
    <section aria-labelledby="doctor-articles-heading" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
        <h2 id="doctor-articles-heading" className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-brand-teal" aria-hidden="true" /> Health guides by {doctorName}
        </h2>
        <ul className="grid sm:grid-cols-2 gap-3 mt-5 list-none p-0">
          {shown.map((a) => (
            <li key={a.slug}>
              <Link href={articlePath(a)} className="block h-full p-4 rounded-2xl border border-slate-100 hover:border-brand-teal/40 hover:bg-slate-50 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal">
                <span className="block font-bold text-slate-900 leading-snug">{a.title}</span>
                {a.description && <span className="block text-sm text-slate-600 mt-1 line-clamp-2">{a.description}</span>}
                <span className="block text-xs text-slate-500 mt-2">{formatDate(a.publishedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {found.path && (
          <Link href={found.path} className="inline-flex items-center min-h-[44px] mt-3 text-sm font-bold text-brand-teal-ink hover:underline">
            {found.articles.length > shown.length ? `See all ${found.articles.length} articles` : `See ${doctorName}'s writer page`}
          </Link>
        )}
      </div>
    </section>
  );
}
