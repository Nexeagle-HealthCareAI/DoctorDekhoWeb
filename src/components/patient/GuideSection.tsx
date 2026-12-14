import type { CmsPageText } from "@/lib/cms/site";
import { faqSchema, type HiGuide } from "@/lib/seo/hindi";

/**
 * A page's own short text and questions, under the doctor list, with FAQPage data for the same visible questions. Text
 * written in the CMS for the page replaces the generated text. Used by the English condition pages; the Hindi pages use
 * HindiGuideSection. Plain text only.
 */
export default function GuideSection({ guide, cms }: { guide: HiGuide; cms?: CmsPageText | null }) {
  const intro = cms?.intro ? cms.intro.split(/\n{2,}/) : guide.intro;
  const faqs = cms?.faq.length ? cms.faq : guide.faqs;
  return (
    <section className="border-t border-slate-200 bg-white py-10" data-testid="page-guide">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-slate-700">
        {intro.map((para, i) => <p key={i} className="mt-3 leading-relaxed first:mt-0">{para}</p>)}
        {faqs.length > 0 && (
          <>
            <h2 className="mt-6 text-base font-semibold text-slate-900">Common questions</h2>
            <dl className="mt-2 space-y-3">
              {faqs.map((f) => (
                <div key={f.q}>
                  <dt className="font-medium text-slate-900">{f.q}</dt>
                  <dd className="mt-1 leading-relaxed">{f.a}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
      {faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faqs, "en-IN")).replace(/</g, "\\u003c") }} />
      )}
    </section>
  );
}
