import type { Doctor } from "@/data/patient";

// The doctor's own view of their page (/my-page). It is put together from what the site already has: the public directory, the
// patients' reviews and the doctor's Health Wiki work. How many people opened the page, found it on Google or booked is not known
// here yet: see docs/doctor-view-api-contract.md for what 1HMS has to add.

const plain = (name: string) => name.toLowerCase().replace(/^\s*dr\b\.?/, "").replace(/[\s.,()'\-]+/g, " ").trim();

/**
 * The directory doctor behind a signed-in person: by the id on their articles, else by a name only one listed doctor has.
 * Null when it is not certain. The view then asks; it never guesses between two doctors.
 */
export function doctorForPerson(person: { id: string; fullName: string }, doctors: Doctor[], known: Record<string, string>): Doctor | null {
  const id = known[person.id]?.toLowerCase();
  const byId = id ? doctors.find((d) => d.id.toLowerCase() === id) : undefined;
  if (byId) return byId;
  const name = plain(person.fullName);
  const same = name ? doctors.filter((d) => plain(d.name) === name) : [];
  return same.length === 1 ? same[0] : null;
}

export interface Gap { key: string; title: string; why: string; ask: string }

/** What is missing on the doctor's page, the thing patients miss most first. */
export function pageGaps(d: Doctor): Gap[] {
  const gap = (missing: boolean, key: string, title: string, why: string, ask: string): Gap[] => (missing ? [{ key, title, why, ask }] : []);
  return [
    ...gap(!d.photo, "photo", "Add your photo", "It is the first thing patients look for", "I am sending my photo for my page."),
    ...gap((d.discountedFee ?? d.fee) === undefined, "fee", "Say your fee", "Patients ask this before they come", "My fee is: ₹"),
    ...gap(!d.verified, "registration", "Get your registration checked", "Your page then says it was checked", "Please check my registration. My number and council are: "),
    ...gap(d.latitude == null || d.longitude == null, "map", "Put your hospital on the map", "Patients then see how far you are", "Please add my hospital to the map. The address is: "),
    ...gap(!d.about.trim(), "about", "Write a few lines about you", "How you work, in your own words", "For my page, please write: "),
    ...gap(!d.qualifications?.trim(), "degrees", "Add your degrees", "They show under your name", "My degrees are: "),
    ...gap(d.focusAreas.filter(Boolean).length === 0, "treats", "Say what patients come to you for", "People search by problem, not by speciality", "Patients come to me for: "),
    ...gap(d.languages.length === 0, "languages", "Say which languages you speak", "Many choose a doctor by this", "I speak: "),
  ];
}
