import Link from "next/link";
import type { RelatedLink } from "@/lib/seo/specialtyListing";

// Plain links under a doctor list: the same speciality in other towns or other specialities in this town, the hospitals
// the doctors work at, related searches in the same town and Health Wiki guides, and the page in the other language.
// Plain <a> links, so search engines follow them. Renders nothing when there is nothing to link to.
export default function RelatedLinksSection({ hospitals = [], conditions = [], guides = [], groups: lead = [], language }: {
  hospitals?: RelatedLink[]; conditions?: RelatedLink[]; guides?: RelatedLink[];
  /** Groups shown first, with their own titles (for example the towns of a speciality). */
  groups?: { title: string; links: RelatedLink[] }[];
  /** The same page in the other language, when it has one. */
  language?: RelatedLink & { lang: string };
}) {
  const groups = [
    ...lead,
    { title: "Hospitals", links: hospitals },
    { title: "Related searches", links: conditions },
    { title: "Health guides", links: guides },
  ].filter((g) => g.links.length > 0);
  if (groups.length === 0 && !language) return null;
  return (
    <nav aria-label="Related pages" className="max-w-[1360px] mx-auto px-4 md:px-6 min-[1200px]:px-8 py-10 border-t border-dd-line">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title}>
            <h2 className="font-display text-xl font-semibold tracking-normal text-dd-ink mb-3">{g.title}</h2>
            <ul className="space-y-2 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-semibold text-dd-teal underline">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {language && (
        <p className="mt-8 text-sm">
          <a href={language.href} hrefLang={language.lang} lang={language.lang} className="font-semibold text-dd-teal underline">{language.label}</a>
        </p>
      )}
    </nav>
  );
}
