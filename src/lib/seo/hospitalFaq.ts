import type { Doctor } from "@/data/patient";
import type { FaqItem } from "@/lib/seo/doctorFaq";
import { plural, rupees, unique } from "@/lib/seo/conditionCityFaq";

// The questions a patient asks about one hospital, answered only from the doctors listed there and the address the
// hospital entered on its own profile. A question with no data behind it is left out. The same list feeds the visible
// section and the FAQPage markup. No doctor listed, no FAQ.

export function buildHospitalFaq(input: { name: string; doctors: Doctor[] }): FaqItem[] {
  const { name, doctors } = input;
  if (doctors.length === 0) return [];
  const items: FaqItem[] = [];

  const shown = doctors.slice(0, 5).map((d) => `${d.name} (${d.specialty})`);
  const more = doctors.length > shown.length ? ` and ${doctors.length - shown.length} more` : "";
  items.push({
    q: `Which doctors are available at ${name}?`,
    a: `Doctor Dekho lists ${plural(doctors.length, "doctor", "doctors")} at ${name}: ${shown.join("; ")}${more}.`,
  });

  const counts = new Map<string, number>();
  for (const d of doctors) if (d.specialty) counts.set(d.specialty, (counts.get(d.specialty) ?? 0) + 1);
  if (counts.size) {
    const list = Array.from(counts, ([sp, n]) => `${sp} (${n})`).slice(0, 10);
    items.push({
      q: `Which specialities can I consult at ${name}?`,
      a: `You can consult ${list.join(", ")}${counts.size > list.length ? ` and ${counts.size - list.length} more` : ""}.`,
    });
  }

  const place = doctors.find((d) => d.address || d.city);
  if (place) {
    const where = [place.address, place.city, [place.state, place.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const phone = unique(doctors.map((d) => d.hospitalPhone))[0];
    items.push({
      q: `Where is ${name} located?`,
      a: `${name} is at ${where}.${phone ? ` Its phone number is ${phone}.` : ""}`,
    });
  }

  const fees = doctors.map((d) => d.fee).filter((f): f is number => typeof f === "number" && f > 0);
  if (fees.length) {
    const lo = Math.min(...fees);
    const hi = Math.max(...fees);
    items.push({
      q: `What are the consultation fees at ${name}?`,
      a: lo === hi ? `The listed consultation fee is ${rupees(lo)}.` : `Listed consultation fees range from ${rupees(lo)} to ${rupees(hi)}.`,
    });
  }

  const languages = unique(doctors.flatMap((d) => d.languages ?? []));
  if (languages.length) items.push({ q: `Which languages do the doctors at ${name} speak?`, a: `They speak ${languages.join(", ")}.` });

  items.push({
    q: `How do I book an appointment at ${name}?`,
    a: `Open a doctor's profile on Doctor Dekho, choose a day and time, and send an appointment request. The hospital confirms your time, and no login is needed.`,
  });
  return items;
}
