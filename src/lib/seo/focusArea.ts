import type { Doctor } from "@/data/patient";
import type { FaqItem } from "@/lib/seo/doctorFaq";
import { buildConditionCityFaq, buildSpecialtyAreaFaq } from "@/lib/seo/conditionCityFaq";
import { descriptions, titles } from "@/lib/seo/titles";

// What a doctor's "focus area" really is. The hospital enters it from its list of specialities, so it names a skill
// ("Andrologist", "Laser Surgeon", "Arthroscopy"), not a disease. A name that is a kind of doctor is worded like a
// speciality page ("Andrologists in Purnea"); a field ("Trauma") keeps "Doctors for Trauma". The address (the slug) is
// never changed here, only the words shown. Misspellings hospitals typed in are corrected for display only.

export interface FocusAreaInfo {
  /** Name as shown, spelling corrected: "Laparoscopic and Kidney Transplant Surgeon". */
  label: string;
  /** True when the name is a kind of doctor (ends in -ist, Surgeon, Physician, ...). */
  isRole: boolean;
  /** "Andrologists" for a role; the label itself otherwise. */
  plural: string;
}

const SPELLING: [RegExp, string][] = [
  [/\blaproscopic\b/gi, "laparoscopic"],
  [/\blaproscopy\b/gi, "laparoscopy"],
  [/\barthoscopy\b/gi, "arthroscopy"],
  [/\bspecilist\b/gi, "specialist"],
  [/\bspecialst\b/gi, "specialist"],
];

const ROLE = /(ist|surgeon|physician|consultant|ian)$/i;

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const unslugify = (slug: string) => slug.split("-").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** Fix known misspellings, keeping a capital first letter where the typed word had one. */
export function fixSpelling(text: string): string {
  let out = text;
  for (const [re, good] of SPELLING) {
    out = out.replace(re, (m) => (m[0] === m[0].toUpperCase() ? good[0].toUpperCase() + good.slice(1) : good));
  }
  return out;
}

export function focusAreaInfo(raw: string): FocusAreaInfo {
  const label = fixSpelling(raw.trim());
  const isRole = ROLE.test(label);
  return { label, isRole, plural: isRole ? `${label}s` : label };
}

/** The name as a hospital typed it for this address, or a title-cased guess when no doctor carries it. */
export function resolveFocusArea(doctors: Doctor[], slug: string): FocusAreaInfo {
  for (const d of doctors) {
    const hit = (d.focusAreas ?? []).find((f) => slugify(f) === slug);
    if (hit) return focusAreaInfo(hit);
  }
  return focusAreaInfo(unslugify(slug));
}

export const focusAreaHeading = (i: FocusAreaInfo, where: string) => (i.isRole ? `${i.plural} in ${where}` : `Doctors for ${i.label} in ${where}`);

export const focusAreaTitleCity = (i: FocusAreaInfo, city: string, state: string) =>
  i.isRole ? titles.specialtyCity(i.label, city, state) : titles.conditionCity(i.label, city, state);

export const focusAreaTitleArea = (i: FocusAreaInfo, area: string, city: string) =>
  i.isRole ? titles.specialtyArea(i.label, area, city) : titles.conditionArea(i.label, area, city);

export const focusAreaDescription = (i: FocusAreaInfo, where: string) =>
  i.isRole ? descriptions.specialty(i.plural, where) : descriptions.condition(i.label, where);

export function buildFocusAreaFaq(i: FocusAreaInfo, where: string, doctors: Doctor[]): FaqItem[] {
  return i.isRole
    ? buildSpecialtyAreaFaq({ specialty: i.label, plural: i.plural, where, doctors })
    : buildConditionCityFaq({ condition: i.label, where, doctors });
}
