import type { Doctor } from "@/data/patient";
import { focusAreaInfo } from "@/lib/seo/focusArea";

// The questions a patient asks about one doctor, answered only from what the doctor's record actually holds.
// A question whose data is missing is left out, never answered with filler. The same list feeds the visible
// FAQ section and the FAQPage markup, so the markup can never say more than the page does.

export interface FaqItem {
  q: string;
  a: string;
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function buildDoctorFaq(d: Doctor): FaqItem[] {
  const items: FaqItem[] = [];
  const name = d.name;

  const about = [
    // "General Physician" is what the doctor is; "Urology" is what the doctor specialises in.
    focusAreaInfo(d.specialty).isRole ? `${name} is ${/^[aeiou]/i.test(d.specialty) ? "an" : "a"} ${d.specialty}` : `${name} specialises in ${d.specialty}`,
    d.qualifications ? ` (${d.qualifications})` : "",
    d.experienceYears ? ` with ${d.experienceYears}+ years of experience` : "",
    d.hospitalName ? `, and consults at ${d.hospitalName}${d.city ? `, ${d.city}` : ""}` : d.city ? `, based in ${d.city}` : "",
    ".",
  ].join("");
  items.push({ q: `Who is ${name}?`, a: about });

  const where = [d.hospitalName, d.address, d.city].filter(Boolean).join(", ");
  if (d.hospitalName || d.address) items.push({ q: `Where does ${name} consult?`, a: `${name} consults at ${where}.` });

  if (d.fee) {
    const discount = d.discountedFee && d.discountPercent ? ` It is currently ${rupees(d.discountedFee)} after a ${d.discountPercent}% discount.` : "";
    items.push({ q: `What is ${name}'s consultation fee?`, a: `${name}'s consultation fee is ${rupees(d.fee)}.${discount}` });
  }

  // A focus area is either a kind of doctor ("Andrologist") or a field or condition ("Kidney stones"); each gets its own wording.
  const areas = (d.focusAreas ?? []).filter(Boolean).slice(0, 8).map(focusAreaInfo);
  const roles = areas.filter((x) => x.isRole).map((x) => x.label);
  const treats = areas.filter((x) => !x.isRole).map((x) => x.label);
  if (roles.length) items.push({ q: `What else does ${name} work as?`, a: `${name} also works as ${roles.join(", ")}.` });
  if (treats.length) items.push({ q: `Which conditions does ${name} treat?`, a: `${name} commonly treats ${treats.join(", ")}.` });

  const languages = (d.languages ?? []).filter(Boolean);
  if (languages.length) items.push({ q: `Which languages does ${name} speak?`, a: `${name} speaks ${languages.join(", ")}.` });

  items.push({
    q: `How do I book an appointment with ${name}?`,
    a: `You can book an appointment with ${name} on Doctor Dekho: choose a day and time, enter the patient's details and send the request. The hospital confirms your time. No app or login is needed.`,
  });

  return items;
}

export function doctorFaqSchema(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** The page itself, about the doctor's own entity (Physician), so the markup on one page reads as one graph. */
export function doctorWebPageSchema(opts: { url: string; name: string; physicianId: string; siteUrl: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    "@id": `${opts.url}#webpage`,
    url: opts.url,
    name: opts.name,
    inLanguage: "en-IN",
    about: { "@id": opts.physicianId },
    isPartOf: { "@type": "WebSite", name: "Doctor Dekho", url: opts.siteUrl },
  };
}
