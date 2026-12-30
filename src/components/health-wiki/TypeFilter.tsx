import Link from "next/link";
import { INSIGHTS_PATH } from "@/lib/health-wiki/seo";

export type TypeFilterValue = "medical" | "insights";

const OPTIONS: { value: TypeFilterValue; label: string; href: string }[] = [
  { value: "medical", label: "Medical guides", href: "/health" },
  { value: "insights", label: "Insights", href: INSIGHTS_PATH },
];

/** The two shelves of the Health Wiki, each a page of its own: medical guides at /health, writing about the health sector at /insights. */
export default function TypeFilter({ value }: { value: TypeFilterValue }) {
  return (
    <nav aria-label="Health Wiki sections" className="flex flex-wrap gap-2 mb-8">
      {OPTIONS.map((o) => (
        <Link
          key={o.value}
          href={o.href}
          aria-current={o.value === value ? "page" : undefined}
          className={`px-4 py-2 rounded-full text-sm font-semibold border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-teal ${
            o.value === value ? "bg-brand-teal-ink text-white border-brand-teal-ink" : "bg-white text-slate-600 border-slate-200 hover:border-brand-teal/40"
          }`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
