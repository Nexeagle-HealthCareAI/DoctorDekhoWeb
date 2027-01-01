import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, PenLine, ShieldCheck, Stethoscope } from "lucide-react";
import { SITE_URL } from "@/lib/site";
import { CITIES, cityId, specialties } from "@/data/patient";
import { getAllDoctors } from "@/lib/api/server";
import { doctorsLinkForCondition } from "@/lib/health-wiki/conditionSpecialty";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_PATH, articleDescription, articlePath, articleShareImage, buildArticleJsonLd, buildBreadcrumbJsonLd, jsonLdString } from "@/lib/health-wiki/seo";
import type { HealthArticle } from "@/lib/health-wiki/types";
import { writerLine, writerPath } from "@/lib/health-wiki/writers";
import PersonAvatar from "@/components/health-wiki/PersonAvatar";
import PatientTopBar from "@/components/patient/PatientTopBar";
import PatientFooter from "@/components/patient/PatientFooter";
import ArticleBody from "@/components/health-wiki/ArticleBody";
import { ArticleLanguages, InLanguage } from "@/components/health-wiki/ArticleLanguage";
import BackToEasyHms from "@/components/health-wiki/BackToEasyHms";
import ArticleByline from "@/components/health-wiki/ArticleByline";
import ArticleCover from "@/components/health-wiki/ArticleCover";
import { Disclosure, ReferencesList, SectorNotice } from "@/components/health-wiki/ArticleNotices";
import ArticleReactions from "@/components/health-wiki/ArticleReactions";
import ReaderComments from "@/components/health-wiki/ReaderComments";
import ArticleShare from "@/components/health-wiki/ArticleShare";
import TopicChips from "@/components/health-wiki/TopicChips";
import CiteArticle from "@/components/health-wiki/CiteArticle";
import { citationBibtex, citationText } from "@/lib/health-wiki/feed";
import { CONTRIBUTOR_ENABLED } from "@/lib/contributor/session";
import RelatedArticles from "@/components/health-wiki/RelatedArticles";
import TypeBadge from "@/components/health-wiki/TypeBadge";
import { clipAtWord, DESCRIPTION_MAX, TITLE_BRAND, TITLE_MAX } from "@/lib/seo/titles";

// One published article as readers see it, with its search-engine data. A medical guide is served at /health/conditions/{slug} and
// writing about the health sector at /insights/{slug}; both addresses draw this same page.

/** The title, description, address and share picture a search result or a shared link shows for the article. */
export function articleMetadata(article: HealthArticle): Metadata {
  const url = articlePath(article);
  // A search result shows about 60 characters of title (the layout adds " | Doctor Dekho") and 155 of description;
  // the page's own headline stays in full.
  const room = TITLE_MAX - TITLE_BRAND.length;
  const withLabel = `${article.title} | ${article.type === "SECTOR_UPDATE" ? "Insights" : "Health Wiki"}`;
  const metaTitle = withLabel.length <= room ? withLabel : clipAtWord(article.title, room);
  const metaDescription = clipAtWord(articleDescription(article), DESCRIPTION_MAX);
  return {
    title: metaTitle,
    description: metaDescription,
    alternates: { canonical: url },
    openGraph: {
      title: article.title,
      description: metaDescription,
      url,
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      images: article.coverImageUrl
        ? [{ url: article.coverImageUrl, alt: article.coverImageAlt || article.title }]
        : [{ url: articleShareImage(article), width: 1200, height: 630, alt: article.title }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function ArticleView({ article }: { article: HealthArticle }) {
  // Links into the site's real, currently served coverage area (see CITIES in data/patient.ts)
  // until location-based city detection replaces this.
  const primaryCity = CITIES.find((c) => c.name === "Purnea") ?? CITIES[0];
  // Only to a page that really lists doctors for this condition (see conditionSpecialty.ts); else the home page.
  const { doctors } = await getAllDoctors();
  const conditionLink = doctorsLinkForCondition({
      slug: article.relatedConditionSlug,
      doctors,
      city: { id: cityId(primaryCity.name, primaryCity.state), name: primaryCity.name, state: primaryCity.state },
      specialtyIds: specialties.map((s) => s.id),
    });
  const specialistHref = conditionLink ?? "/";

  // Other articles: first those about the same condition, then the same type, then the rest, so each page leads on to related reading.
  const others = (await getPublishedArticles()).filter((a) => a.slug !== article.slug);
  const sameCondition = (a: (typeof others)[number]) => !!article.relatedConditionSlug && a.relatedConditionSlug === article.relatedConditionSlug;
  const related = [
    ...others.filter(sameCondition),
    ...others.filter((a) => !sameCondition(a) && a.type === article.type),
    ...others.filter((a) => !sameCondition(a) && a.type !== article.type),
  ].slice(0, 4);
  // The "find a doctor" card belongs beside a medical guide. Writing about the health sector is read by people who build and run
  // healthcare, so it gets the invitation to write instead.
  const medical = article.type === "MEDICAL";
  const hindi = article.hindi ?? null;
  const authorPath = writerPath(article.author);
  const section = medical ? { name: "Health Wiki", path: "/health" } : { name: "Insights", path: INSIGHTS_PATH };

  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    section,
    { name: article.title, path: articlePath(article) },
  ]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(buildArticleJsonLd(article)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <PatientTopBar wide />

      <main className="flex-1 pb-24">
        <BackToEasyHms />
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Link href="/" className="hover:text-brand-teal shrink-0">Home</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <Link href={section.path} className="hover:text-brand-teal whitespace-nowrap shrink-0">{section.name}</Link>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-slate-800 truncate min-w-0" aria-current="page">{article.title}</span>
            </nav>
          </div>
        </div>

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_22rem] gap-8 lg:gap-12">
          <article className="min-w-0 bg-white rounded-3xl p-5 sm:p-10 border border-slate-200/80 shadow-sm">
            <div className="mb-4"><TypeBadge type={article.type} kind={article.kind} /></div>
            <ArticleLanguages hindi={!!hindi}>
              <InLanguage lang="en">
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-5 break-words">{article.title}</h1>
                {article.description && <p className="text-lg text-slate-600 mb-8 leading-relaxed max-w-3xl">{article.description}</p>}
              </InLanguage>
              {hindi && (
                <InLanguage lang="hi">
                  <p className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-snug mb-5 break-words" role="heading" aria-level={1}>{hindi.title}</p>
                  {hindi.description && <p className="text-lg text-slate-600 mb-6 leading-relaxed max-w-3xl">{hindi.description}</p>}
                  {hindi.outOfDate && (
                    <p className="mb-6 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      अंग्रेज़ी लेख में इसके बाद बदलाव किए गए हैं। हिन्दी संस्करण अभी पुराना है; ताज़ा जानकारी के लिए अंग्रेज़ी संस्करण देखें।
                      <span lang="en-IN" className="block text-xs text-amber-800 mt-1">The English article has changed since this Hindi version was checked.</span>
                    </p>
                  )}
                </InLanguage>
              )}

            {article.coverImageUrl && (
              <ArticleCover src={article.coverImageUrl} alt={article.coverImageAlt || article.title} priority className="rounded-2xl border border-slate-100 mb-8" />
            )}

            <ArticleByline article={article} />
            <div className="mb-4"><ArticleShare path={articlePath(article)} title={article.title} /></div>
            <div className="mb-8"><CiteArticle text={citationText(article)} bibtex={citationBibtex(article)} /></div>
            {/* The page is wide, but running text stays at a comfortable line length. */}
            <div className="max-w-3xl">
              {article.type === "SECTOR_UPDATE" && <SectorNotice kind={article.kind} />}
              {article.disclosure && <Disclosure text={article.disclosure} />}

              <InLanguage lang="en"><ArticleBody markdown={article.content} referenceCount={article.references.length} /></InLanguage>
              {hindi && <InLanguage lang="hi"><ArticleBody markdown={hindi.content} referenceCount={article.references.length} /></InLanguage>}
              <ReferencesList items={article.references} />
              {(article.topics?.length ?? 0) > 0 && <div className="mt-8"><TopicChips slugs={article.topics} /></div>}
              <ArticleReactions slug={article.slug} />
              <ReaderComments slug={article.slug} medical={article.type === "MEDICAL"} />
            </div>
            </ArticleLanguages>
          </article>

          <aside className="space-y-6 min-w-0">
            {!medical && CONTRIBUTOR_ENABLED && (
              <section aria-labelledby="write-wiki-heading" className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mb-4">
                  <PenLine className="w-6 h-6 text-brand-teal" aria-hidden="true" />
                </div>
                <h2 id="write-wiki-heading" className="font-display text-xl font-extrabold text-slate-900 mb-2">Write for the Health Wiki</h2>
                <p className="text-sm text-slate-600 mb-5 leading-relaxed">Doctors, health workers and people who build and run healthcare share what they know here.</p>
                <Link href="/contribute/join" className="block w-full bg-brand-teal-ink text-white text-center py-3.5 rounded-xl font-bold text-sm hover:opacity-90 transition">Join as a contributor</Link>
              </section>
            )}
            {medical && (
            <div className="bg-gradient-to-br from-brand-teal to-emerald-600 rounded-3xl p-6 text-white shadow-xl lg:sticky lg:top-24">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md mb-5 border border-white/20">
                <Stethoscope className="w-6 h-6 text-white" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-extrabold mb-2">{conditionLink ? "Need a Specialist?" : "Looking for a doctor?"}</h2>
              <p className="text-teal-50 text-sm mb-6 leading-relaxed">
                {conditionLink && article.relatedConditionSlug
                  ? <>Don&apos;t wait if you are experiencing symptoms of {article.relatedConditionSlug.replace(/-/g, " ")}. Find a doctor near you.</>
                  : <>Find verified doctors near you and book a visit in under a minute.</>}
              </p>
              <Link href={specialistHref} className="block w-full bg-white text-brand-teal text-center py-3.5 rounded-xl font-bold text-sm hover:bg-slate-50 transition shadow-lg active:scale-[0.98]">
                Find Doctors Near Me
              </Link>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-teal-100">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" /> 100% Verified Experts
              </div>
            </div>
            )}

            {article.author && authorPath && (
              <section aria-labelledby="about-writer-heading" className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6">
                <h2 id="about-writer-heading" className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">About the writer</h2>
                <div className="flex items-center gap-3">
                  <PersonAvatar person={article.author} size={48} />
                  <div className="min-w-0">
                    <Link href={authorPath} className="font-bold text-slate-900 hover:text-brand-teal-ink">{article.author.name}</Link>
                    {writerLine(article.author) && <p className="text-xs text-slate-600">{writerLine(article.author)}</p>}
                  </div>
                </div>
                {article.author.bio && <p className="text-sm text-slate-600 leading-relaxed mt-4 line-clamp-4">{article.author.bio}</p>}
                <Link href={authorPath} className="inline-flex items-center min-h-[44px] mt-2 text-sm font-bold text-brand-teal-ink hover:underline">See all articles by {article.author.name}</Link>
              </section>
            )}

            <RelatedArticles articles={related} />
          </aside>
        </div>
      </main>

      <PatientFooter />
    </div>
  );
}
