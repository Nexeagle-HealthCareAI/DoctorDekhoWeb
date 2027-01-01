import type { Doctor } from "@/data/patient";
import type { FaqItem } from "@/lib/seo/doctorFaq";

// The questions a patient asks about one condition in one town, answered only from the doctors actually listed
// there. A question with no data behind it is left out. The same list feeds the visible section and the FAQPage
// markup, so the markup never says more than the page shows. With no doctor listed there is no FAQ (the page
// itself is noindex then).

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const unique = (xs: (string | undefined)[]) => Array.from(new Set(xs.filter((x): x is string => !!x && x.trim() !== "")));
// "an Andrologist", but "a Urologist": a word starting "u" is said "yoo".
const article = (word: string) => (/^[aeio]/i.test(word) ? "an" : "a");
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface Wording {
  /** Question that lists the doctors. */
  doctorsQ: string;
  /** Question about where to consult. */
  hospitalsQ: string;
  /** Question about the fee. */
  feeQ: string;
  /** Question about booking. */
  bookQ: string;
  /** Where the doctors are, for the answer text. */
  where: string;
  /** What the doctors are listed for, e.g. "Kidney Stones" or "Urologist". */
  subject: string;
  /** "2 General Physicians"; "2 doctors for Kidney Stones" when left out. */
  count?: (n: number) => string;
}

function buildListingFaq(w: Wording, doctors: Doctor[]): FaqItem[] {
  if (doctors.length === 0) return [];
  const items: FaqItem[] = [];

  const shown = doctors.slice(0, 5).map((d) => `${d.name} (${d.specialty}${d.hospitalName ? `, ${d.hospitalName}` : ""})`);
  const more = doctors.length > shown.length ? ` and ${doctors.length - shown.length} more` : "";
  items.push({
    q: w.doctorsQ,
    a: `Doctor Dekho lists ${w.count?.(doctors.length) ?? `${plural(doctors.length, "doctor", "doctors")} for ${w.subject}`} in ${w.where}: ${shown.join("; ")}${more}.`,
  });

  const hospitals = unique(doctors.map((d) => d.hospitalName));
  if (hospitals.length) {
    items.push({
      q: w.hospitalsQ,
      a: `You can consult at ${hospitals.slice(0, 5).join(", ")}${hospitals.length > 5 ? ` and ${hospitals.length - 5} more` : ""}.`,
    });
  }

  const fees = doctors.map((d) => d.fee).filter((f): f is number => typeof f === "number" && f > 0);
  if (fees.length) {
    const lo = Math.min(...fees);
    const hi = Math.max(...fees);
    items.push({
      q: w.feeQ,
      a: lo === hi ? `The listed consultation fee is ${rupees(lo)}.` : `Listed consultation fees range from ${rupees(lo)} to ${rupees(hi)}.`,
    });
  }

  const languages = unique(doctors.flatMap((d) => d.languages ?? []));
  if (languages.length) {
    items.push({ q: `Which languages do these doctors speak?`, a: `They speak ${languages.join(", ")}.` });
  }

  items.push({
    q: w.bookQ,
    a: `Open a doctor's profile on Doctor Dekho, choose a day and time, and send an appointment request. The hospital confirms your time, and no login is needed.`,
  });
  return items;
}

/** A condition in a town or a part of a town. `where` reads like "Purnea, Bihar" or "Line Bazaar, Purnea". */
export function buildConditionCityFaq(input: { condition: string; where: string; doctors: Doctor[] }): FaqItem[] {
  const { condition, where, doctors } = input;
  return buildListingFaq(
    {
      subject: condition,
      where,
      doctorsQ: `Which doctors treat ${condition} in ${where}?`,
      hospitalsQ: `Where can I consult for ${condition} in ${where}?`,
      feeQ: `What is the consultation fee for ${condition} in ${where}?`,
      bookQ: `How do I book a doctor for ${condition} in ${where}?`,
    },
    doctors
  );
}

/** A speciality in a town or a part of a town. `specialty` is the singular name ("Urologist"), `plural` the listing label. */
export function buildSpecialtyAreaFaq(input: { specialty: string; plural: string; where: string; doctors: Doctor[] }): FaqItem[] {
  const { specialty, plural, where, doctors } = input;
  return buildListingFaq(
    {
      subject: specialty,
      count: (n) => `${n} ${n === 1 ? specialty : plural}`,
      where,
      doctorsQ: `Which ${plural} are listed in ${where}?`,
      hospitalsQ: `Where can I consult ${article(specialty)} ${specialty} in ${where}?`,
      feeQ: `What is the consultation fee for ${article(specialty)} ${specialty} in ${where}?`,
      bookQ: `How do I book ${article(specialty)} ${specialty} in ${where}?`,
    },
    doctors
  );
}
