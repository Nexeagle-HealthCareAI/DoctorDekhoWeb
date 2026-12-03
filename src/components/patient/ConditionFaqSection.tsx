import Link from "next/link";
import type { FaqItem } from "@/lib/seo/doctorFaq";

// Shown under the doctor list of a condition + town page. Every question and answer in the page's FAQPage markup
// is shown here in full (Google only accepts FAQ markup for content the page itself shows). English, like the markup.
export default function ConditionFaqSection({ title, faqs, article }: { title: string; faqs: FaqItem[]; article?: { href: string; title: string } | null }) {
  if (faqs.length === 0 && !article) return null;
  return (
    <section aria-labelledby="condition-faq-title" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200">
      {faqs.length > 0 && (
        <>
          <h2 id="condition-faq-title" className="font-display text-2xl font-extrabold text-slate-900 mb-6">{title}</h2>
          <dl className="max-w-3xl space-y-5">
            {faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-bold text-slate-900">{f.q}</dt>
                <dd className="mt-1 text-sm text-slate-600 leading-relaxed">{f.a}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {article && (
        <p className="mt-8 text-sm text-slate-600">
          Read more: <Link href={article.href} className="font-bold text-brand-teal underline">{article.title}</Link>
        </p>
      )}
    </section>
  );
}
