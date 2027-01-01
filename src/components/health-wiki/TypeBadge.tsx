import { kindInfo } from "@/lib/health-wiki/kinds";
import { ARTICLE_TYPE_LABEL, type ArticleType } from "@/lib/health-wiki/types";

/** The article's type, or for a sector update with a kind, that kind ("Research explained", "Opinion"). */
export default function TypeBadge({ type, kind }: { type: ArticleType; kind?: string | null }) {
  const label = (type === "SECTOR_UPDATE" && kindInfo(kind)?.label) || ARTICLE_TYPE_LABEL[type];
  return <span className="block w-fit text-[13px] font-semibold text-dd-teal">{label}</span>;
}
