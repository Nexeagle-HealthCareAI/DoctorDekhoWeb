import type { ReactNode } from "react";
import Link from "next/link";
import type { FaqItem } from "@/lib/seo/doctorFaq";

const BOX = "overflow-hidden rounded-[14px] border border-dd-line bg-white";

/** "Questions people ask", under the doctors. Every question in the page's FAQPage markup is shown here in full: Google accepts only what the page itself shows. */
export function Questions({ title = "Questions people ask", faqs, article }: { title?: string; faqs: FaqItem[]; article?: { href: string; title: string } | null }) {
  if (faqs.length === 0 && !article) return null;
  return (
    <section className={`${BOX} px-4 pb-1.5 pt-5 md:px-5`}>
      <h2 className="mb-3.5 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-dd-ink">{title}</h2>
      <dl>
        {faqs.map((f) => (
          <div key={f.q} className="border-t border-dd-line py-3.5">
            <dt className="font-bold text-dd-ink">{f.q}</dt>
            <dd className="mt-[3px] text-dd-text">{f.a}</dd>
          </div>
        ))}
      </dl>
      {article && (
        <p className="max-w-none border-t border-dd-line py-3.5 text-dd-text">
          Read more: <Link href={article.href} className="font-semibold text-dd-teal underline underline-offset-[3px]">{article.title}</Link>
        </p>
      )}
    </section>
  );
}

/** Puts a section made for the full width of a page (CMS text, a written guide, the Hindi guide) in a box of the list column. */
export function Boxed({ children }: { children: ReactNode }) {
  return <div className={`${BOX} empty:hidden [&>section>div]:max-w-none [&>section>div]:px-4 md:[&>section>div]:px-5 [&>section]:border-t-0 [&>section]:py-5 [&:has(>section.hidden:only-child)]:hidden`}>{children}</div>;
}
