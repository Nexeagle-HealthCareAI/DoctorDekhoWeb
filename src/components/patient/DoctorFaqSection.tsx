import type { FaqItem } from "@/lib/seo/doctorFaq";

// The visible half of the doctor page's FAQ markup: every question and answer in the FAQPage data is shown here
// in full (Google only accepts FAQ markup for content the page itself shows). English, like the markup.
export default function DoctorFaqSection({ doctorName, faqs }: { doctorName: string; faqs: FaqItem[] }) {
  if (faqs.length === 0) return null;
  return (
    <section aria-labelledby="doctor-faq-title" className="px-4 py-5 md:px-0">
      <h2 id="doctor-faq-title" className="mb-3 font-display text-xl font-semibold leading-tight tracking-normal text-dd-ink">
        Common questions about {doctorName}
      </h2>
      <dl className="divide-y divide-dd-line border-y border-dd-line">
        {faqs.map((f) => (
          <div key={f.q} className="py-3">
            <dt className="font-bold text-dd-ink">{f.q}</dt>
            <dd className="mt-1 text-dd-text">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
