import type { Doctor } from "@/data/patient";
import type { UnclaimedDoctor } from "@/lib/api/unclaimedShared";
import { SITE_URL } from "@/lib/site";

// Links from a doctor's own places to their Doctor Dekho page: the "Appointment" or website link on their Google
// listing, and a badge on their clinic's website. Both carry UTM tags so Google Analytics (and the CMS) can see which
// doctors have put them up and how many patients come through. Profile gaps say what a doctor's page still lacks,
// for the CMS to ask the doctor (Marketing → Doctor profiles).

export const GOOGLE_LISTING_TAGS = "utm_source=google&utm_medium=business_profile&utm_campaign=doctor-listing";
export const BADGE_TAGS = "utm_source=doctor-site&utm_medium=badge&utm_campaign=doctor-badge";

export const POSTER_TAGS = "utm_source=clinic-poster&utm_medium=qr&utm_campaign=doctor-poster";

export const profileUrl = (slug: string) => `${SITE_URL}/doctors/${slug}`;
export const googleListingUrl = (slug: string) => `${profileUrl(slug)}?${GOOGLE_LISTING_TAGS}`;
export const badgeLinkUrl = (slug: string) => `${profileUrl(slug)}?${BADGE_TAGS}`;
export const badgeImageUrl = (slug: string, lang: "en" | "hi" = "en") =>
  `${SITE_URL}/api/badge?d=${encodeURIComponent(slug)}${lang === "hi" ? "&lang=hi" : ""}`;
export const posterLinkUrl = (slug: string) => `${profileUrl(slug)}?${POSTER_TAGS}`;
/** The picture WhatsApp and Facebook show with the doctor's page. */
export const doctorCardUrl = (slug: string) => `${SITE_URL}/api/og/doctor?d=${encodeURIComponent(slug)}`;
export const shareKitPath = (slug: string) => `/doctors/${slug}/share`;

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The code a clinic's web person pastes into the site: a plain link around the badge picture. */
export function badgeHtml(slug: string, doctorName: string, lang: "en" | "hi" = "en"): string {
  const alt = lang === "hi" ? `${doctorName} से डॉक्टर देखो पर अपॉइंटमेंट लें` : `Book ${doctorName} on Doctor Dekho`;
  return `<a href="${escapeHtml(badgeLinkUrl(slug))}" title="${escapeHtml(alt)}"><img src="${escapeHtml(badgeImageUrl(slug, lang))}" alt="${escapeHtml(alt)}" width="220" height="64" loading="lazy"></a>`;
}

/** A doctor's page address part, only letters, numbers and dashes (both kinds of profile). */
export const validSlug = (slug: string) => /^[a-z0-9-]{3,200}$/.test(slug);

export type ProfileGap = "photo" | "about" | "timings" | "fee" | "qualifications" | "experience" | "languages" | "address" | "map" | "registration" | "conditions";

export interface DoctorProfileSummary {
  /** The doctor's id: partner pages no longer carry it in the address, and the CMS keys each doctor by it. */
  id: string;
  slug: string;
  name: string;
  kind: "partner" | "unclaimed";
  specialty: string | null;
  city: string | null;
  gaps: ProfileGap[];
  shareKit: string;
  /** What the page shows for the clinic, so the CMS can compare it with JustDial, Practo and Google listings. */
  clinic?: string | null;
  address?: string | null;
  pincode?: string | null;
  phone?: string | null;
  /** The degrees the page shows, for the CMS's Doctor records sheet. */
  qualifications?: string | null;
}

/** What a partner (1HMS) doctor's page lacks, as far as the public data shows (booking slots are kept in 1HMS). */
export function partnerGaps(d: Doctor): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  if (!d.photo) gaps.push("photo");
  if (!d.about || d.about.trim().length < 60) gaps.push("about");
  if (d.fee == null) gaps.push("fee");
  if (!d.qualifications?.trim()) gaps.push("qualifications");
  if (!d.experienceYears) gaps.push("experience");
  if (!d.languages?.length) gaps.push("languages");
  if (!d.address?.trim()) gaps.push("address");
  if (d.latitude == null || d.longitude == null) gaps.push("map");
  if (!d.focusAreas?.length) gaps.push("conditions");
  return gaps;
}

/** What a request-only (unclaimed) doctor's page lacks. */
export function unclaimedGaps(d: UnclaimedDoctor): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  const first = d.chambers[0];
  if (!d.chambers.some((c) => c.days.length > 0)) gaps.push("timings");
  if (!d.chambers.some((c) => c.fee != null)) gaps.push("fee");
  if (!d.qualifications?.trim()) gaps.push("qualifications");
  if (!d.experienceYears) gaps.push("experience");
  if (!d.languages?.trim()) gaps.push("languages");
  if (!first?.clinic.address?.trim()) gaps.push("address");
  if (first?.clinic.latitude == null || first?.clinic.longitude == null) gaps.push("map");
  if (!d.registrationChecked) gaps.push("registration");
  if (!d.focusAreas?.trim()) gaps.push("conditions");
  return gaps;
}
