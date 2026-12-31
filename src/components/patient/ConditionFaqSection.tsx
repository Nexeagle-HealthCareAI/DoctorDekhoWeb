import Link from "next/link";
import type { FaqItem } from "@/lib/seo/doctorFaq";

// Shown under the doctor list of a condition + town page. Every question and answer in the page's FAQPage markup
// is shown here in full (Google only accepts FAQ markup for content the page itself shows). English, like the markup.
export default function ConditionFaqSection({ title, faqs, article }: { title: string; faqs: FaqItem[]; article?: { href: string; title: string } | null }) {
  if (faqs.length === 0 && !article) return null;
  return (
    <section aria-labelledby="condition-faq-title" className="max-w-[1360px] mx-auto px-4 md:px-6 min-[1200px]:px-8 py-10 border-t border-dd-line">
      {faqs.length > 0 && (
        <>
          <h2 id="condition-faq-title" className="font-display text-xl font-semibold tracking-normal text-dd-ink mb-6">{title}</h2>
          <dl className="max-w-3xl space-y-5">
            {faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-bold text-dd-ink">{f.q}</dt>
                <dd className="mt-1 text-sm text-dd-text leading-relaxed">{f.a}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {article && (
        <p className="mt-8 text-sm text-dd-text">
          Read more: <Link href={article.href} className="font-bold text-dd-teal underline">{article.title}</Link>
        </p>
      )}
    </section>
  );
}
