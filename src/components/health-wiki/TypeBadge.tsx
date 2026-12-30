import { kindInfo } from "@/lib/health-wiki/kinds";
import { ARTICLE_TYPE_LABEL, type ArticleType } from "@/lib/health-wiki/types";

const STYLE: Record<ArticleType, string> = {
  MEDICAL: "bg-sky-50 text-sky-700 border-sky-100",
  SECTOR_UPDATE: "bg-violet-50 text-violet-700 border-violet-100",
};

/** The article's type, or for a sector update with a kind, that kind ("Research explained", "Opinion"). */
export default function TypeBadge({ type, kind }: { type: ArticleType; kind?: string | null }) {
  const label = (type === "SECTOR_UPDATE" && kindInfo(kind)?.label) || ARTICLE_TYPE_LABEL[type];
  return (
    <span className={`inline-block w-fit text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${STYLE[type]}`}>
      {label}
    </span>
  );
}
