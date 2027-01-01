import type { ReactNode } from "react";
import Link from "next/link";
import PatientFooter from "@/components/patient/PatientFooter";
import PatientTopBar from "@/components/patient/PatientTopBar";
import { buildBreadcrumbJsonLd, jsonLdString } from "@/lib/health-wiki/seo";

export const WIKI_WRAP = "mx-auto w-full max-w-[1160px] px-4 md:px-10";
export const WIKI_TITLE = "font-display text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-dd-ink break-words md:text-[42px]";
export const WIKI_H2 = "font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-dd-ink md:text-[26px]";

interface Props {
  /** From Home to this page; the last one is this page. */
  crumbs: { name: string; path: string }[];
  /** Above everything, such as the bar back to EasyHMS. */
  top?: ReactNode;
  /** White for reading, the site's light ground for a list of boxes. */
  reading?: boolean;
  children: ReactNode;
}

/** Every Health Wiki page: the site's header and footer, and the way back. */
export default function WikiFrame({ crumbs, top, reading = false, children }: Props) {
  return (
    <div className={`flex min-h-screen flex-col font-sans text-base leading-normal text-dd-ink ${reading ? "bg-white" : "bg-dd-ground"}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(buildBreadcrumbJsonLd(crumbs)) }} />
      <PatientTopBar showBackButton />
      {top}
      <main className={`${WIKI_WRAP} flex-1 pb-12 pt-5 md:pt-6`}>
        <nav aria-label="Breadcrumb">
          <ol className="mb-1 flex items-center gap-x-2 text-sm text-dd-dim">
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return (
                <li key={c.path} className={`flex min-h-[32px] items-center gap-2 ${last ? "min-w-0" : "shrink-0"}`}>
                  {i > 0 && <span aria-hidden="true">›</span>}
                  {last ? <span aria-current="page" className="truncate text-inherit">{c.name}</span> : <Link href={c.path} className="text-inherit hover:underline">{c.name}</Link>}
                </li>
              );
            })}
          </ol>
        </nav>
        {children}
      </main>
      <PatientFooter />
    </div>
  );
}
