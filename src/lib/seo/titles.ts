// Titles and descriptions for the directory pages. Search results cut a title at about 60 characters and a
// description at about 155, and the root layout adds " | Doctor Dekho" to every title, so each page offers its
// wording from fullest to shortest and the first one that fits is used.

/** Added to every page title by the root layout (title.template). */
export const TITLE_BRAND = " | Doctor Dekho";
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

/** The first wording that fits once the brand is added; the shortest one when none does. */
export function fitTitle(candidates: string[]): string {
  return candidates.find((c) => c.length + TITLE_BRAND.length <= TITLE_MAX) ?? candidates[candidates.length - 1];
}

/** Text cut at a word so it fits `max` characters, with "…" when something was cut. */
export function clipAtWord(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.5 ? cut.slice(0, at) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** The first wording that fits a search result's description; the shortest one when none does. */
export function fitDescription(candidates: string[]): string {
  return candidates.find((c) => c.length <= DESCRIPTION_MAX) ?? candidates[candidates.length - 1];
}

// How a patient names the doctor ("urologist"), which is not the name of the speciality ("Urology"). Adding an
// "s" to the speciality gave "Cardiologys"; these are also the words people type into a search box.
const DOCTOR_LABEL: Record<string, string> = {
  general: "General Physician",
  pediatrics: "Pediatrician",
  cardiology: "Cardiologist",
  dermatology: "Dermatologist",
  orthopedics: "Orthopedic Doctor",
  gynecology: "Gynecologist",
  dentistry: "Dentist",
  ent: "ENT Specialist",
  ophthalmology: "Ophthalmologist",
  neurology: "Neurologist",
  psychiatry: "Psychiatrist",
  urology: "Urologist",
  gastroenterology: "Gastroenterologist",
  endocrinology: "Endocrinologist",
  pulmonology: "Pulmonologist",
  nephrology: "Nephrologist",
  oncology: "Oncologist",
  rheumatology: "Rheumatologist",
  physiotherapy: "Physiotherapist",
  dietetics: "Dietitian",
  generalsurgery: "General Surgeon",
  neurosurgery: "Neurosurgeon",
  plasticsurgery: "Plastic Surgeon",
  vascularsurgery: "Vascular Surgeon",
  cardiothoracicsurgery: "Cardiothoracic Surgeon",
  anesthesiology: "Anesthesiologist",
  radiology: "Radiologist",
  pathology: "Pathologist",
  emergencymedicine: "Emergency Medicine Doctor",
  geriatrics: "Geriatrician",
  sportsmedicine: "Sports Medicine Doctor",
};

/** "Cardiologist", for a speciality id; a speciality with no entry here reads "<name> Doctor". */
export function doctorLabel(specialtyId: string, specialtyName: string): string {
  return DOCTOR_LABEL[specialtyId] ?? `${specialtyName} Doctor`;
}

/** "Cardiologists". Every label above takes a plain "s". */
export function doctorLabelPlural(specialtyId: string, specialtyName: string): string {
  return `${doctorLabel(specialtyId, specialtyName)}s`;
}

// ── The wording of each kind of page ────────────────────────────────────────────────────────────────────────────

// No "best" or "top": the NMC's rules for doctors do not allow claims of being the best, so the pages say what they list
// ("Urologists in Purnea"). The singular label ("Urologist") is passed in and every label takes a plain "s".
export const titles = {
  specialty: (label: string) => fitTitle([`${label}s Near You | Book Appointment`, `${label}s Near You | Book Online`, `${label}s Near You`]),
  specialtyCity: (label: string, city: string, state: string) =>
    fitTitle([
      `${label}s in ${city}, ${state} | Book Appointment`,
      `${label}s in ${city} | Book Appointment`,
      `${label}s in ${city} | Book Online`,
      `${label}s in ${city}`,
      `${label} in ${city}`,
    ]),
  specialtyArea: (label: string, area: string, city: string) =>
    fitTitle([
      `${label}s in ${area}, ${city} | Book Appointment`,
      `${label}s in ${area}, ${city} | Book Online`,
      `${label}s in ${area}, ${city}`,
      `${label}s in ${area}`,
      `${label} in ${area}`,
    ]),
  conditionCity: (condition: string, city: string, state: string) =>
    fitTitle([
      `Doctors for ${condition} in ${city}, ${state} | Book Appointment`,
      `Doctors for ${condition} in ${city} | Book Appointment`,
      `Doctors for ${condition} in ${city} | Book Online`,
      `Doctors for ${condition} in ${city}`,
      `${condition} in ${city}`,
    ]),
  conditionArea: (condition: string, area: string, city: string) =>
    fitTitle([
      `Doctors for ${condition} in ${area}, ${city} | Book Appointment`,
      `Doctors for ${condition} in ${area}, ${city} | Book Online`,
      `Doctors for ${condition} in ${area}, ${city}`,
      `Doctors for ${condition} in ${area}`,
      `${condition} in ${area}`,
    ]),
  /** `city` ("Kishanganj") is added when given, since people search "<hospital> <town>". */
  hospital: (name: string, city?: string) =>
    fitTitle([
      ...(city ? [`Doctors at ${name}, ${city} | Book Online`, `Doctors at ${name}, ${city}`, `${name}, ${city}`] : []),
      `Doctors at ${name} | Book Appointment Online`,
      `Doctors at ${name} | Book Online`,
      `Doctors at ${name}`,
    ]),
};

export const descriptions = {
  /** `place` is "Purnea, Bihar"; left out, the wording is "near you". */
  specialty: (plural: string, place?: string) => {
    const where = place ? `in ${place}` : "near you";
    return fitDescription([
      `Find ${plural} ${where}. Compare experience, fees and reviews, and book appointments online on NexEagle Doctor Dekho.`,
      `Find ${plural} ${where}. Compare experience and fees, then book online.`,
    ]);
  },
  condition: (condition: string, where: string) =>
    fitDescription([
      `Find doctors who treat ${condition} in ${where}. Compare experience, fees and reviews, and book appointments online on NexEagle Doctor Dekho.`,
      `Find doctors for ${condition} in ${where}. Compare experience and ratings, then book online instantly.`,
    ]),
  hospital: (name: string, city?: string) => {
    const at = city ? `${name}, ${city}` : name;
    return fitDescription([
      `Find and book appointments with doctors practicing at ${at}. Compare reviews, experience and fees, and book online on NexEagle Doctor Dekho.`,
      `Book appointments with doctors at ${at}. Compare reviews and experience on NexEagle Doctor Dekho.`,
      `Book doctors at ${at} online on NexEagle Doctor Dekho.`,
    ]);
  },
};

/**
 * A doctor page's description: the fullest wording that fits a search result. A long hospital name is the first thing
 * to go (the town stays), so qualifications and experience are kept; the bare name and speciality come last.
 */
export function doctorDescription(d: {
  name: string;
  qualifications?: string | null;
  specialty: string;
  experienceYears?: number | null;
  /** "Hospital, Town (Alias)", or just the town when there is no hospital. */
  place: string;
  /** The town alone, "Purnea (Purnia)"; used when the hospital name does not fit. */
  town: string;
  city?: string | null;
}): string {
  const lead = (where: string, tail: string) =>
    [
      `Book an appointment with ${d.name}`,
      d.qualifications ? ` (${d.qualifications})` : "",
      `, ${d.specialty}`,
      d.experienceYears ? ` — ${d.experienceYears}+ years experience` : "",
      where ? ` at ${where}` : "",
      tail,
    ].join("");
  return fitDescription([
    lead(d.place, ". Verify by OTP. No login required."),
    lead(d.place, ". No login required."),
    lead(d.place, "."),
    ...(d.town && d.town !== d.place ? [lead(d.town, ". No login required."), lead(d.town, ".")] : []),
    lead("", "."),
    `Book ${d.name}, ${d.specialty}${d.city ? ` in ${d.city}` : ""}.`,
  ]);
}
