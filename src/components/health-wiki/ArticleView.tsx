import type { Metadata } from "next";
import Link from "next/link";
import { CITIES } from "@/data/patient";
import { getAllDoctors } from "@/lib/api/server";
import { doctorsForArticle } from "@/lib/health-wiki/articleDoctors";
import { getPublishedArticles } from "@/lib/health-wiki/server";
import { INSIGHTS_PATH, articleDescription, articlePath, articleShareImage, buildArticleJsonLd, jsonLdString } from "@/lib/health-wiki/seo";
import type { HealthArticle } from "@/lib/health-wiki/types";
import { writerLine, writerPath } from "@/lib/health-wiki/writers";
import PersonAvatar from "@/components/health-wiki/PersonAvatar";
import ArticleBody from "@/components/health-wiki/ArticleBody";
import { ArticleLanguages, InLanguage } from "@/components/health-wiki/ArticleLanguage";
import BackToEasyHms from "@/components/health-wiki/BackToEasyHms";
import ArticleByline from "@/components/health-wiki/ArticleByline";
import ArticleDoctorCards from "@/components/health-wiki/ArticleDoctorCards";
import ArticleCover from "@/components/health-wiki/ArticleCover";
import { Disclosure, ReferencesList, SectorNotice } from "@/components/health-wiki/ArticleNotices";
import ArticleReactions from "@/components/health-wiki/ArticleReactions";
import ReaderComments from "@/components/health-wiki/ReaderComments";
import ArticleShare from "@/components/health-wiki/ArticleShare";
import TopicChips from "@/components/health-wiki/TopicChips";
import CiteArticle from "@/components/health-wiki/CiteArticle";
import { citationBibtex, citationText } from "@/lib/health-wiki/feed";
import RelatedArticles from "@/components/health-wiki/RelatedArticles";
import JoinCallout from "@/components/health-wiki/JoinCallout";
import TypeBadge from "@/components/health-wiki/TypeBadge";
import WikiFrame from "@/components/health-wiki/WikiFrame";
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
  const { doctors } = await getAllDoctors();
  const seeDoctor = doctorsForArticle(article, doctors, primaryCity);

  // Other articles: first those about the same condition, then the same type, then the rest, so each page leads on to related reading.
  const others = (await getPublishedArticles()).filter((a) => a.slug !== article.slug);
  const sameCondition = (a: (typeof others)[number]) => !!article.relatedConditionSlug && a.relatedConditionSlug === article.relatedConditionSlug;
  const related = [
    ...others.filter(sameCondition),
    ...others.filter((a) => !sameCondition(a) && a.type === article.type),
    ...others.filter((a) => !sameCondition(a) && a.type !== article.type),
  ].slice(0, 4);
  // Writing about the health sector is read by people who build and run healthcare, so it gets the invitation to write, not doctors.
  const medical = article.type === "MEDICAL";
  const hindi = article.hindi ?? null;
  const authorPath = writerPath(article.author);
  const section = medical ? { name: "Health Wiki", path: "/health" } : { name: "Insights", path: INSIGHTS_PATH };

  const title = "font-display text-[28px] font-bold tracking-[-0.02em] text-dd-ink break-words md:text-[38px]";
  const lead = "mt-3 text-lg text-dd-text";

  return (
    <WikiFrame reading top={<BackToEasyHms />} crumbs={[{ name: "Home", path: "/" }, section, { name: article.title, path: articlePath(article) }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(buildArticleJsonLd(article)) }} />
      <div className="mt-2 grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,720px)_minmax(0,1fr)] lg:items-start">
        <article className="min-w-0">
          <ArticleLanguages hindi={!!hindi}>
            <TypeBadge type={article.type} kind={article.kind} />
            <InLanguage lang="en">
              <h1 className={`${title} mt-1.5 leading-[1.2]`}>{article.title}</h1>
              {article.description && <p className={lead}>{article.description}</p>}
            </InLanguage>
            {hindi && (
              <InLanguage lang="hi">
                <p className={`${title} mt-1.5 leading-[1.35]`} role="heading" aria-level={1}>{hindi.title}</p>
                {hindi.description && <p className={lead}>{hindi.description}</p>}
                {hindi.outOfDate && (
                  <p className="mt-4 rounded-[10px] bg-[#fdf0ec] px-3.5 py-2.5 text-[15px] text-[#7a2413]">
                    अंग्रेज़ी लेख में इसके बाद बदलाव किए गए हैं। हिन्दी संस्करण अभी पुराना है; ताज़ा जानकारी के लिए अंग्रेज़ी संस्करण देखें।
                    <span lang="en-IN" className="mt-1 block text-sm text-inherit">The English article has changed since this Hindi version was checked.</span>
                  </p>
                )}
              </InLanguage>
            )}

            <ArticleByline article={article} book={!!seeDoctor && seeDoctor.doctors.length > 0} />
            {article.coverImageUrl && <ArticleCover src={article.coverImageUrl} alt={article.coverImageAlt || article.title} priority className="mb-6 rounded-[14px]" />}

            {article.type === "SECTOR_UPDATE" && <SectorNotice kind={article.kind} />}
            {article.disclosure && <Disclosure text={article.disclosure} />}
            <InLanguage lang="en"><ArticleBody markdown={article.content} referenceCount={article.references.length} /></InLanguage>
            {hindi && <InLanguage lang="hi"><ArticleBody markdown={hindi.content} referenceCount={article.references.length} /></InLanguage>}
          </ArticleLanguages>

          {seeDoctor && <ArticleDoctorCards {...seeDoctor} />}
          <ReferencesList items={article.references} />
          <ArticleReactions slug={article.slug} />
          <div className="mt-5"><ArticleShare path={articlePath(article)} title={article.title} /></div>
          {(article.topics?.length ?? 0) > 0 && <div className="mt-5"><TopicChips slugs={article.topics} /></div>}
          <div className="mt-5"><CiteArticle text={citationText(article)} bibtex={citationBibtex(article)} /></div>
          <ReaderComments slug={article.slug} medical={medical} />
        </article>

        <aside className="flex min-w-0 flex-col gap-8 lg:pt-7">
          {article.author && authorPath && (
            <section aria-labelledby="about-writer-heading">
              <h2 id="about-writer-heading" className="mb-3 font-sans text-[17px] font-bold leading-snug tracking-normal text-dd-ink">About the writer</h2>
              <div className="flex items-center gap-3">
                <PersonAvatar person={article.author} size={48} />
                <div className="min-w-0">
                  <Link href={authorPath} className="font-bold text-dd-ink hover:text-dd-teal">{article.author.name}</Link>
                  {writerLine(article.author) && <p className="text-sm text-dd-dim">{writerLine(article.author)}</p>}
                </div>
              </div>
              {article.author.bio && <p className="mt-3 line-clamp-4 text-[15px] text-dd-text">{article.author.bio}</p>}
              <Link href={authorPath} className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-dd-teal underline underline-offset-[3px]">All articles by {article.author.name}</Link>
            </section>
          )}
          <RelatedArticles articles={related} />
          {!medical && <JoinCallout />}
        </aside>
      </div>
    </WikiFrame>
  );
}
