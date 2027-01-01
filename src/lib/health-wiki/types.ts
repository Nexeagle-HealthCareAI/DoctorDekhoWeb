// Domain types for the Health Wiki. Components read only these, never the wire format
// (see dto.ts), so a change in the API stays inside mappers.ts.

export type ArticleType = "MEDICAL" | "SECTOR_UPDATE";

export const ARTICLE_TYPE_LABEL: Record<ArticleType, string> = {
  MEDICAL: "Medical",
  SECTOR_UPDATE: "Sector update",
};

export type ContributorKind = "HOSPITAL_DOCTOR" | "INDEPENDENT_DOCTOR" | "HEALTH_WORKER" | "WRITER" | "STAFF";

export const isDoctorKind = (k: ContributorKind) => k === "HOSPITAL_DOCTOR" || k === "INDEPENDENT_DOCTOR";

/** A person named on an article, as the public may see them. Never holds a mobile number or email. */
export interface ArticlePerson {
  id: string;
  name: string;
  kind: ContributorKind;
  speciality: string | null;
  qualification: string | null;
  roleTitle: string | null;
  organisation: string | null;
  /** What a writer is (RESEARCHER, ENGINEER, ...; see kinds.ts). Not set for doctors. */
  profession?: string | null;
  photoUrl: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  /** The registration was checked on the NMC register by our team. Only then may the reviewer badge show. */
  verified: boolean;
  /** The person's own words about themselves, for their public page. */
  bio?: string | null;
  /** Shown on the person's public page. The backend sends them only for a person the team has verified. */
  links?: PersonLinks;
  /** The team has verified this person. Their public page shows a mark for it. */
  profileVerified?: boolean;
  /** A hospital doctor's id in the doctor directory, so their page can link to booking. */
  doctorId?: string | null;
}

export interface PersonLinks {
  linkedin: string | null;
  /** The bare iD, e.g. 0000-0002-1825-0097. */
  orcid: string | null;
  scholar: string | null;
  website: string | null;
}

export interface HealthArticle {
  /** Public id, used in /health/conditions/{slug} (medical) and /insights/{slug} (sector update). */
  slug: string;
  type: ArticleType;
  title: string;
  description: string;
  /** Markdown. Always render through ArticleBody, which sanitises it. */
  content: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  relatedConditionSlug: string | null;
  /** The other writers, who accepted the author's invitation. Usually none. */
  coAuthors?: ArticlePerson[];
  /** The kind of sector update (see kinds.ts): ANALYSIS, RESEARCH, CASE_STUDY, ENGINEERING or OPINION. Null when not chosen, and for a medical article. */
  kind?: string | null;
  /** The approved Hindi version, when there is one. Its content is Markdown too. */
  hindi?: { title: string; description: string; content: string; outOfDate: boolean } | null;
  /** Topic slugs from the fixed list in topics.ts, at most three. */
  topics?: string[];
  disclosure: string | null;
  references: string[];
  author: ArticlePerson | null;
  /** MEDICAL only, and only when the person is a verified doctor. Always null for a SECTOR_UPDATE. */
  reviewer: ArticlePerson | null;
  publishedAt: string;
  updatedAt: string;
}

export const ARTICLE_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
