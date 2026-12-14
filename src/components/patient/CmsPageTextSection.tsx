import type { CmsPageText } from "@/lib/cms/site";

/**
 * The intro and questions set for a page in the NexEagle CMS (Marketing → Manage Website → Page text), shown under the
 * doctor list, with FAQPage structured data for the questions. Plain text only: nothing from the CMS is rendered as HTML.
 */
export default function CmsPageTextSection({ text }: { text: CmsPageText | null }) {
  if (!text || (!text.intro && text.faq.length === 0)) return null;
  const faqSchema = text.faq.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: text.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  } : null;

  return (
    <section className="border-t border-slate-200 bg-white py-10" data-testid="cms-page-text">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-slate-700">
        {text.intro && text.intro.split(/\n{2,}/).map((para, i) => <p key={i} className="mt-3 leading-relaxed first:mt-0">{para}</p>)}
        {text.faq.length > 0 && (
          <>
            <h2 className="mt-6 text-base font-semibold text-slate-900">Common questions</h2>
            <dl className="mt-2 space-y-3">
              {text.faq.map((f) => (
                <div key={f.q}>
                  <dt className="font-medium text-slate-900">{f.q}</dt>
                  <dd className="mt-1 leading-relaxed">{f.a}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
      {faqSchema && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
      )}
    </section>
  );
}
