import type { Doctor } from "@/data/patient";
import { filterDoctorsByCondition, filterDoctorsByLocation } from "@/lib/filters/doctorLocation";
import { articlePath } from "./seo";
import type { HealthArticle } from "./types";

// An article names the condition it is about ("diabetes", "urology"). Our doctor pages are grouped by speciality, so
// this maps the condition an article names to the speciality whose doctors treat it, and uses that in both
// directions: the article's "Find doctors" button, and the "Read more" link on a speciality or condition page.
//
// DRAFT, to be reviewed by someone medical: a condition belongs here only when its speciality is not in doubt.
// A condition that is not listed and is not itself a speciality gets no link (better than a link to an empty page).
// Ids are the ones in `specialties` (src/data/patient.ts).
export const CONDITION_SPECIALTY: Record<string, string> = {
  // The conditions the article editor offers
  diabetes: "endocrinology",
  thyroid: "endocrinology",
  hypertension: "cardiology",
  "heart-disease": "cardiology",
  asthma: "pulmonology",
  pcos: "gynecology",
  arthritis: "rheumatology",
  migraine: "neurology",
  // Conditions writers typed in themselves on published articles
  urology: "urology",
  radiologist: "radiology",
  "general-medicine": "general",
  "fever-adults": "general",
  "fever-in-children": "pediatrics",
};

/** The speciality id for an article's condition, or null when there is no sure answer. */
export function specialtyIdForCondition(slug: string | null | undefined, knownSpecialtyIds: string[]): string | null {
  if (!slug) return null;
  const mapped = CONDITION_SPECIALTY[slug];
  if (mapped) return mapped;
  return knownSpecialtyIds.includes(slug) ? slug : null;
}

interface Place {
  id: string;
  name: string;
  state: string;
}

/**
 * Where "Find doctors" should go for an article's condition: a page that really lists doctors, or null.
 * Tries the speciality page for the town, then the speciality across the site, then a condition page for the
 * article's own condition word (when a doctor's focus area carries it).
 */
export function doctorsLinkForCondition(input: { slug: string | null | undefined; doctors: Doctor[]; city: Place; specialtyIds: string[] }): string | null {
  const { slug, doctors, city, specialtyIds } = input;
  if (!slug) return null;
  const specialtyId = specialtyIdForCondition(slug, specialtyIds);
  if (specialtyId) {
    if (filterDoctorsByLocation(doctors, { specialtyId, city: city.name, state: city.state }).length > 0) return `/specialties/${specialtyId}/${city.id}`;
    if (filterDoctorsByLocation(doctors, { specialtyId }).length > 0) return `/specialties/${specialtyId}`;
  }
  const byFocusArea = filterDoctorsByCondition(doctors, slug);
  if (filterDoctorsByLocation(byFocusArea, { city: city.name, state: city.state }).length > 0) return `/conditions/${slug}/${city.id}`;
  return null;
}

/**
 * A published article to point readers of a listing page to. `specialtyIds` are the specialities of the doctors listed
 * on the page. An article whose condition is the page's own condition word wins; otherwise the first article whose
 * condition maps to one of those specialities.
 */
export function articleForListing(input: { articles: HealthArticle[]; specialtyIds: string[]; knownSpecialtyIds: string[]; conditionSlug?: string }): { href: string; title: string } | null {
  const { articles, specialtyIds, knownSpecialtyIds, conditionSlug } = input;
  const pick = (a: HealthArticle | undefined) => (a ? { href: articlePath(a.slug), title: a.title } : null);
  if (conditionSlug) {
    const exact = pick(articles.find((a) => a.relatedConditionSlug === conditionSlug));
    if (exact) return exact;
  }
  return pick(articles.find((a) => {
    const id = specialtyIdForCondition(a.relatedConditionSlug, knownSpecialtyIds);
    return id !== null && specialtyIds.includes(id);
  }));
}
