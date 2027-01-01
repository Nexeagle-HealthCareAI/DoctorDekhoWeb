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
    <nav aria-label="Health Wiki sections" className="flex gap-6 border-b border-dd-line">
      {OPTIONS.map((o) => (
        <Link
          key={o.value}
          href={o.href}
          aria-current={o.value === value ? "page" : undefined}
          className={`-mb-px flex min-h-[44px] items-center border-b-[3px] text-base font-semibold ${
            o.value === value ? "border-dd-teal text-dd-ink" : "border-transparent text-dd-dim hover:text-dd-teal"
          }`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
