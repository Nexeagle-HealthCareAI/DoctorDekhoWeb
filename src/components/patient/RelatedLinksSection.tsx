import Link from "next/link";
import type { RelatedLink } from "@/lib/seo/specialtyListing";

// Plain links under a speciality-in-a-town list: the hospitals the doctors work at, related searches in the same town,
// and Health Wiki guides. Renders nothing when there is nothing to link to.
export default function RelatedLinksSection({ hospitals, conditions, guides }: { hospitals: RelatedLink[]; conditions: RelatedLink[]; guides: RelatedLink[] }) {
  const groups = [
    { title: "Hospitals", links: hospitals },
    { title: "Related searches", links: conditions },
    { title: "Health guides", links: guides },
  ].filter((g) => g.links.length > 0);
  if (groups.length === 0) return null;
  return (
    <nav aria-label="Related pages" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title}>
            <h2 className="font-display text-lg font-extrabold text-slate-900 mb-3">{g.title}</h2>
            <ul className="space-y-2 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-semibold text-brand-teal underline">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
