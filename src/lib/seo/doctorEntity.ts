import type { Doctor } from "@/data/patient";

// Facts that tie a doctor's page to the things around it: the doctor, the hospital they work at, and the map pin.
// Everything here comes from the doctor's record or from our own pages; nothing is invented. A field with no
// data behind it is left out. (Links to a hospital's own website or social pages are not here: the record
// does not hold them yet.)

// Same spelling as the /hospitals/[hospital] page uses for its address.
const hospitalSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Our own page for the hospital (the address /hospitals/[hospital] serves), or null when the doctor has no hospital. */
export function hospitalPageUrl(doctor: Pick<Doctor, "hospitalName">, siteUrl: string): string | null {
  const slug = doctor.hospitalName ? hospitalSlug(doctor.hospitalName) : "";
  return slug ? `${siteUrl}/hospitals/${slug}` : null;
}

/** Link to the hospital's pin on Google Maps, from its GPS point. Null without one. */
export function hospitalMapUrl(doctor: Pick<Doctor, "latitude" | "longitude">): string | null {
  if (doctor.latitude == null || doctor.longitude == null) return null;
  return `https://www.google.com/maps/search/?api=1&query=${doctor.latitude},${doctor.longitude}`;
}

/** Extra Physician fields: the page's own address, the languages and conditions the page already shows. */
export function physicianEntityFields(doctor: Doctor, pageUrl: string) {
  const conditions = (doctor.focusAreas ?? []).filter(Boolean).slice(0, 8);
  const languages = (doctor.languages ?? []).filter(Boolean);
  return {
    url: pageUrl,
    mainEntityOfPage: pageUrl,
    ...(languages.length ? { knowsLanguage: languages } : {}),
    ...(conditions.length ? { knowsAbout: conditions } : {}),
  };
}

/** Extra worksFor fields: a stable id and our hospital page for the hospital entity. */
export function hospitalEntityFields(doctor: Doctor, siteUrl: string) {
  const url = hospitalPageUrl(doctor, siteUrl);
  return url ? { "@id": `${url}#hospital`, url } : {};
}
