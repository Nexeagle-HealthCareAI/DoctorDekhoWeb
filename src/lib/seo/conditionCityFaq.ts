import type { Doctor } from "@/data/patient";
import type { FaqItem } from "@/lib/seo/doctorFaq";

// The questions a patient asks about one condition in one town, answered only from the doctors actually listed
// there. A question with no data behind it is left out. The same list feeds the visible section and the FAQPage
// markup, so the markup never says more than the page shows. With no doctor listed there is no FAQ (the page
// itself is noindex then).

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const unique = (xs: (string | undefined)[]) => Array.from(new Set(xs.filter((x): x is string => !!x && x.trim() !== "")));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildConditionCityFaq(input: { condition: string; where: string; doctors: Doctor[] }): FaqItem[] {
  const { condition, where, doctors } = input;
  if (doctors.length === 0) return [];
  const items: FaqItem[] = [];

  const shown = doctors.slice(0, 5).map((d) => `${d.name} (${d.specialty}${d.hospitalName ? `, ${d.hospitalName}` : ""})`);
  const more = doctors.length > shown.length ? ` and ${doctors.length - shown.length} more` : "";
  items.push({
    q: `Which doctors treat ${condition} in ${where}?`,
    a: `Doctor Dekho lists ${plural(doctors.length, "doctor", "doctors")} for ${condition} in ${where}: ${shown.join("; ")}${more}.`,
  });

  const hospitals = unique(doctors.map((d) => d.hospitalName));
  if (hospitals.length) {
    items.push({
      q: `Where can I consult for ${condition} in ${where}?`,
      a: `You can consult at ${hospitals.slice(0, 5).join(", ")}${hospitals.length > 5 ? ` and ${hospitals.length - 5} more` : ""}.`,
    });
  }

  const fees = doctors.map((d) => d.fee).filter((f): f is number => typeof f === "number" && f > 0);
  if (fees.length) {
    const lo = Math.min(...fees);
    const hi = Math.max(...fees);
    items.push({
      q: `What is the consultation fee for ${condition} in ${where}?`,
      a: lo === hi ? `The listed consultation fee is ${rupees(lo)}.` : `Listed consultation fees range from ${rupees(lo)} to ${rupees(hi)}.`,
    });
  }

  const languages = unique(doctors.flatMap((d) => d.languages ?? []));
  if (languages.length) {
    items.push({ q: `Which languages do these doctors speak?`, a: `They speak ${languages.join(", ")}.` });
  }

  items.push({
    q: `How do I book a doctor for ${condition} in ${where}?`,
    a: `Open a doctor's profile on Doctor Dekho, choose a day and time, and send an appointment request. You verify with an OTP, and no login is needed.`,
  });
  return items;
}
