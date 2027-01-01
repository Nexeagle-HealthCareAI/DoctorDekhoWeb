import Link from "next/link";
import { pageSlots, type CmsPageText } from "@/lib/cms/site";
import { SITE_URL } from "@/lib/site";

/**
 * The text set for a page in the NexEagle CMS (Marketing → Manage Website → Pages), shown under the doctor list: the
 * intro, up to four sections, the questions, a short Hindi intro and links to related pages, with FAQPage structured data
 * for the questions and the page's topics and other names (about, alternateName) for search engines and AI assistants.
 * Plain text only: nothing from the CMS is rendered as HTML, and links go only to pages of this site.
 */
export default function CmsPageTextSection({ text, wide = false }: { text: CmsPageText | null; /** Lines up with a page of the full width, such as a doctor's own page. */ wide?: boolean }) {
  if (!text) return null;
  const { sections, links, introHi, about, alternateNames } = pageSlots(text);
  const faq = text.faq ?? [];
  if (!text.intro && faq.length === 0 && sections.length === 0 && links.length === 0 && !introHi && about.length === 0 && alternateNames.length === 0) return null;

  const json = (o: object) => JSON.stringify(o).replace(/</g, "\\u003c");
  const faqSchema = faq.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  } : null;
  const pageSchema = about.length > 0 || alternateNames.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url: `${SITE_URL}${text.path}`,
    ...(about.length > 0 ? { about: about.map((name) => ({ "@type": "Thing", name })) } : {}),
    ...(alternateNames.length > 0 ? { alternateName: alternateNames } : {}),
  } : null;
  const paras = (s: string) => s.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const shows = Boolean(text.intro) || sections.length > 0 || faq.length > 0 || Boolean(introHi) || links.length > 0;

  return (
    <section className={shows ? "border-t border-dd-line bg-white py-10" : "hidden"} data-testid="cms-page-text">
      <div className={`mx-auto text-dd-text ${wide ? "w-full max-w-[1160px] px-4 md:px-10 [&>*]:max-w-[46em]" : "max-w-4xl px-4 sm:px-6 lg:px-8"}`}>
        {text.intro && paras(text.intro).map((para, i) => <p key={i} className="mt-3 leading-relaxed first:mt-0">{para}</p>)}
        {sections.map((s) => (
          <div key={s.heading} className="mt-6 first:mt-0">
            <h2 className="text-base font-semibold text-dd-ink">{s.heading}</h2>
            {paras(s.body).map((para, i) => <p key={i} className="mt-2 leading-relaxed">{para}</p>)}
          </div>
        ))}
        {faq.length > 0 && (
          <>
            <h2 className="mt-6 text-base font-semibold text-dd-ink">Common questions</h2>
            <dl className="mt-2 space-y-3">
              {faq.map((f) => (
                <div key={f.q}>
                  <dt className="font-medium text-dd-ink">{f.q}</dt>
                  <dd className="mt-1 leading-relaxed">{f.a}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {introHi && (
          <div lang="hi" className="mt-6 rounded-lg bg-dd-ground p-4">
            {paras(introHi).map((para, i) => <p key={i} className="mt-2 leading-relaxed first:mt-0">{para}</p>)}
          </div>
        )}
        {links.length > 0 && (
          <nav aria-label="Related pages" className="mt-6">
            <h2 className="text-base font-semibold text-dd-ink">Related pages</h2>
            <ul className="mt-2 flex flex-wrap gap-x-5">
              {links.map((l) => <li key={l.path}><Link href={l.path} className="inline-flex min-h-[44px] items-center text-dd-teal underline underline-offset-[3px]">{l.text}</Link></li>)}
            </ul>
          </nav>
        )}
      </div>
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(faqSchema) }} />}
      {pageSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(pageSchema) }} />}
    </section>
  );
}
