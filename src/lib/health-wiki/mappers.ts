import { kindInfo, knownProfession } from "./kinds";
import { knownTopics } from "./topics";
import type { ArticlePersonDto, HealthArticleDto } from "./dto";
import {
  ARTICLE_SLUG_PATTERN,
  isDoctorKind,
  type ArticlePerson,
  type ArticleType,
  type ContributorKind,
  type HealthArticle,
  type PersonLinks,
} from "./types";

const KINDS: ContributorKind[] = ["HOSPITAL_DOCTOR", "INDEPENDENT_DOCTOR", "HEALTH_WORKER", "WRITER", "STAFF"];

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Images may come from the object store (https) or this site (/path). Anything else is dropped,
 * so a bad value in the data can never become a javascript:, data: or http: image source. */
export function safeImageUrl(url: unknown): string | null {
  const u = text(url);
  if (!u) return null;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  try {
    return new URL(u).protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** An https address whose host is `host` or a sub-domain of it (any host when none is given). Anything else is dropped. */
export function safeLink(url: unknown, host?: string | ((h: string) => boolean)): string | null {
  const u = text(url);
  if (!u) return null;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    const h = parsed.hostname.toLowerCase();
    const ok = !host ? true : typeof host === "function" ? host(h) : h === host || h.endsWith(`.${host}`);
    return ok ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const ORCID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

/** The links a public page may show. Each is checked again here, so a bad value in the data can never become a link. */
export function mapLinks(dto: ArticlePersonDto): PersonLinks {
  const orcid = text(dto.orcidId)?.toUpperCase() ?? null;
  return {
    linkedin: safeLink(dto.linkedInUrl, "linkedin.com"),
    orcid: orcid && ORCID.test(orcid) ? orcid : null,
    scholar: safeLink(dto.scholarUrl, (h) => h.startsWith("scholar.google.")),
    website: safeLink(dto.websiteUrl),
  };
}

export function mapPerson(dto: ArticlePersonDto | null | undefined): ArticlePerson | null {
  const name = text(dto?.fullName);
  if (!dto || !name) return null;
  const kind = KINDS.includes(dto.type as ContributorKind) ? (dto.type as ContributorKind) : "WRITER";
  return {
    id: text(dto.id) ?? name,
    name,
    kind,
    speciality: text(dto.speciality),
    qualification: text(dto.qualification),
    roleTitle: text(dto.roleTitle),
    organisation: text(dto.organisation),
    profession: knownProfession(dto.profession),
    photoUrl: safeImageUrl(dto.photoUrl),
    registrationNumber: text(dto.registrationNumber),
    registrationCouncil: text(dto.registrationCouncil),
    verified: dto.isRegistrationVerified === true,
    bio: text(dto.bio),
    links: mapLinks(dto),
    profileVerified: dto.isVerified === true || dto.isRegistrationVerified === true,
    doctorId: text(dto.doctorId),
  };
}

/**
 * Wire format to domain. Returns null for a row that cannot be shown (no slug, title or content).
 * Trust rules live here so no page can get them wrong:
 *  - a SECTOR_UPDATE never has a reviewer;
 *  - a MEDICAL article shows a reviewer only when that person is a verified doctor.
 */
export function mapArticle(dto: HealthArticleDto): HealthArticle | null {
  const slug = text(dto.id)?.toLowerCase() ?? null;
  const title = text(dto.title);
  const content = typeof dto.content === "string" ? dto.content : "";
  if (!slug || !ARTICLE_SLUG_PATTERN.test(slug) || !title || !content.trim()) return null;

  const type: ArticleType = dto.type === "SECTOR_UPDATE" ? "SECTOR_UPDATE" : "MEDICAL";
  const reviewerCandidate = mapPerson(dto.reviewer);
  const reviewer =
    type === "MEDICAL" && reviewerCandidate && isDoctorKind(reviewerCandidate.kind) && reviewerCandidate.verified
      ? reviewerCandidate
      : null;

  const updatedAt = text(dto.updatedAt) ?? text(dto.publishedAt) ?? new Date(0).toISOString();
  const cover = safeImageUrl(dto.coverImageUrl);

  return {
    slug,
    type,
    title,
    description: text(dto.description) ?? "",
    content,
    coverImageUrl: cover,
    coverImageAlt: cover ? text(dto.coverImageAlt) ?? "" : null,
    relatedConditionSlug: type === "MEDICAL" ? text(dto.relatedConditionSlug) : null,
    topics: knownTopics(dto.tags),
    kind: type === "SECTOR_UPDATE" ? kindInfo(dto.kind)?.value ?? null : null,
    hindi: dto.hindi?.title?.trim() && dto.hindi.content?.trim()
      ? { title: dto.hindi.title.trim(), description: dto.hindi.description?.trim() ?? "", content: dto.hindi.content, outOfDate: !!dto.hindi.outOfDate }
      : null,
    disclosure: text(dto.disclosure),
    references: (typeof dto.references === "string" ? dto.references : "")
      .split("\n")
      .map((r) => r.trim())
      .filter(Boolean),
    author: mapPerson(dto.author),
    coAuthors: (Array.isArray(dto.coAuthors) ? dto.coAuthors : []).map((p) => mapPerson(p)).filter((p): p is ArticlePerson => p !== null).slice(0, 5),
    reviewer,
    publishedAt: text(dto.publishedAt) ?? updatedAt,
    updatedAt,
  };
}

export function mapArticles(list: HealthArticleDto[] | undefined | null): HealthArticle[] {
  return (list ?? []).map(mapArticle).filter((a): a is HealthArticle => a !== null);
}

/** Newest first. */
export const byNewest = (a: HealthArticle, b: HealthArticle) => b.updatedAt.localeCompare(a.updatedAt);

/**
 * Live articles win over interim ones (from the admin tool) with the same slug. Interim articles
 * whose slug is not in the live list stay, so pages that search engines already know do not vanish
 * before the content is moved into the CMS.
 */
export function mergeArticles(live: HealthArticle[], interim: HealthArticle[]): HealthArticle[] {
  const liveSlugs = new Set(live.map((a) => a.slug));
  return [...live, ...interim.filter((a) => !liveSlugs.has(a.slug))].sort(byNewest);
}
