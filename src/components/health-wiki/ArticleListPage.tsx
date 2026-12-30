import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { HealthArticle } from "@/lib/health-wiki/types";
import { buildBreadcrumbJsonLd, jsonLdString } from "@/lib/health-wiki/seo";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ArticleCard from "@/components/health-wiki/ArticleCard";
import JoinCallout from "@/components/health-wiki/JoinCallout";

interface Props {
  /** The page's own name and address, after Home and Health Wiki in the breadcrumb. */
  crumb: { name: string; path: string };
  title: string;
  intro: ReactNode;
  /** Shown between the intro and the articles: a search box, topic links. */
  tools?: ReactNode;
  articles: HealthArticle[];
  empty: { title: string; text: ReactNode };
}

/** A page that lists articles the way /health and /insights do: used by the topic pages and the search results. */
export default function ArticleListPage({ crumb, title, intro, tools, articles, empty }: Props) {
  const breadcrumbs = buildBreadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Health Wiki", path: "/health" }, crumb]);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <PatientTopBar wide />
      <main className="flex-1 pb-24">
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Link href="/" className="hover:text-brand-teal">Home</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <Link href="/health" className="hover:text-brand-teal">Health Wiki</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-slate-800" aria-current="page">{crumb.name}</span>
            </nav>
          </div>
        </div>

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mb-3 break-words">{title}</h1>
          <div className="text-lg text-slate-600 mb-8 max-w-3xl leading-relaxed">{intro}</div>

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8 xl:gap-10 lg:items-start">
            <div className="min-w-0">
              {tools}
              {articles.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <p className="font-display text-lg font-bold text-slate-900 mb-1">{empty.title}</p>
                  <div className="text-sm text-slate-500">{empty.text}</div>
                </div>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6 list-none p-0">
                  {articles.map((article, i) => (
                    <li key={article.slug} className="flex">
                      <div className="flex w-full"><ArticleCard article={article} priority={i < 3} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <aside aria-label="Contribute" className="mt-10 lg:mt-0 lg:sticky lg:top-28">
              <JoinCallout variant="sidebar" />
            </aside>
          </div>
        </div>
      </main>
      <PatientFooter />
    </div>
  );
}
