import type { FaqItem } from "@/lib/seo/doctorFaq";

// The visible half of the doctor page's FAQ markup: every question and answer in the FAQPage data is shown here
// in full (Google only accepts FAQ markup for content the page itself shows). English, like the markup.
export default function DoctorFaqSection({ doctorName, faqs }: { doctorName: string; faqs: FaqItem[] }) {
  if (faqs.length === 0) return null;
  return (
    <section aria-labelledby="doctor-faq-title" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200 mt-12">
      <h2 id="doctor-faq-title" className="font-display text-2xl font-extrabold text-slate-900 mb-6">
        Common questions about {doctorName}
      </h2>
      <dl className="max-w-3xl space-y-5">
        {faqs.map((f) => (
          <div key={f.q}>
            <dt className="font-bold text-slate-900">{f.q}</dt>
            <dd className="mt-1 text-sm text-slate-600 leading-relaxed">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
