// Shapes used by the contributor pages (/contribute). They match the contributor endpoints in
// docs/health-wiki-api-contract.md. Mobile numbers are never returned in full.

import type { ArticleType } from "@/lib/health-wiki/types";

export type { ArticleType };

/** Roles a person can enrol as. Hospital doctors use the EasyHMS app, not these pages. */
export type EnrolRole = "INDEPENDENT_DOCTOR" | "HEALTH_WORKER" | "WRITER";

/** Every role a signed-in contributor can have. A hospital doctor arrives from EasyHMS and never joins here. */
export type ContributorRole = EnrolRole | "HOSPITAL_DOCTOR";

export const ENROL_ROLE_LABEL: Record<EnrolRole, string> = {
  INDEPENDENT_DOCTOR: "Independent doctor",
  HEALTH_WORKER: "Health worker",
  WRITER: "Researcher, technologist or writer",
};

export const isDoctorRole = (r: ContributorRole) => r === "INDEPENDENT_DOCTOR" || r === "HOSPITAL_DOCTOR";

/**
 * A doctor the team has verified publishes their own articles (medical or sector update) with no review. The article stays in
 * review for someone else when the team pulled it back, and everyone who is not a verified doctor goes through review.
 */
export const canSelfPublish = (me: { role: ContributorRole; status: ContributorStatus }, article?: { holdForReview?: boolean; myRole: MyArticleRole }) =>
  isDoctorRole(me.role) && me.status === "VERIFIED" && !article?.holdForReview && (!article || article.myRole === "AUTHOR");

export type ContributorStatus = "INVITED" | "PENDING" | "VERIFIED" | "REJECTED";

export interface ContributorMe {
  id: string;
  role: ContributorRole;
  fullName: string;
  /** "+91 98••• ••127", or for someone who signs in by email, "ne•••@example.org". */
  mobileMasked: string;
  /** The person signs in by email and has given no mobile number: their notices go by email. */
  signsInByEmail?: boolean;
  /** The email the person can sign in with, masked ("ne•••@example.org"). Not set when they have not added one. */
  loginEmailMasked?: string | null;
  status: ContributorStatus;
  speciality: string | null;
  qualification: string | null;
  roleTitle: string | null;
  organisation: string | null;
  profession?: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  rejectReason: string | null;
  /** The public profile: what readers see on the person's page. */
  photoUrl?: string | null;
  bio?: string | null;
  linkedInUrl?: string | null;
  /** The bare iD, e.g. 0000-0002-1825-0097. */
  orcidId?: string | null;
  scholarUrl?: string | null;
  websiteUrl?: string | null;
}

/** What the person can change on their public page. A field left out is not changed; an empty one is cleared. */
export interface ProfileInput {
  photoUrl?: string;
  bio?: string;
  linkedInUrl?: string;
  orcidId?: string;
  scholarUrl?: string;
  websiteUrl?: string;
}

export const BIO_MAX = 1000;

export type ArticleStatus = "DRAFT" | "IN_REVIEW" | "PUBLISHED";

/** COAUTHOR: accepted the author's invitation; may edit the draft, cannot send it for review or publish it. */
export type MyArticleRole = "AUTHOR" | "REVIEWER" | "COAUTHOR";

/** One article as the contributor sees it, either one they wrote or one they must review. */
export interface MyArticle {
  slug: string;
  type: ArticleType;
  title: string;
  description: string;
  /** Markdown. */
  content: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  relatedConditionSlug: string | null;
  disclosure: string | null;
  references: string | null;
  /** The kind of sector update (see health-wiki/kinds.ts). */
  kind?: string | null;
  /** The date the author chose for it to go live (ISO, UTC). */
  scheduledFor?: string | null;
  /** Approved, and held back from readers until scheduledFor. */
  waitingForDate?: boolean;
  /** The author may still set or change the date. */
  canSchedule?: boolean;
  /** The author switched readers' comments off for this article. */
  commentsOff?: boolean;
  /** Topic slugs (see health-wiki/topics.ts). */
  tags?: string[];
  /** The author may still choose the web address: the article has never been live. */
  canChangeSlug?: boolean;
  status: ArticleStatus;
  myRole: MyArticleRole;
  authorName: string;
  reviewerName: string | null;
  /** The team's or reviewer's comment on a draft that was sent back. */
  returnedComment: string | null;
  /** Whole days an article in review has been waiting. */
  waitingDays: number | null;
  /** The reviewer approved it, but the reviewer's registration is not verified yet, so it is not live. */
  awaitingVerification: boolean;
  /** The team pulled this article back to review: its author cannot publish it alone until it is approved. */
  holdForReview?: boolean;
  /** For a reviewer: the doctor whose topic this article was written for, and whether that is the reviewer. */
  suggestedBy?: string | null;
  suggestedByMe?: boolean;
  views: number | null;
  likes: number | null;
  publishedAt: string | null;
  updatedAt: string;
}

/** One line of an article's history, as the author or reviewer sees it. Team actions arrive as "NexEagle team". */
export interface ArticleHistoryEntry {
  at: string;
  /** The action code, to pick an icon and colour. */
  kind: string;
  action: string;
  actor: string;
  byMe: boolean;
  /** A reason or comment written for the doctor (pull back, take down, put back live, changes asked). */
  detail: string | null;
}

export type ArticleListTab = "pending" | "published" | "drafts";

export interface ArticleListResponse {
  pending: MyArticle[];
  published: MyArticle[];
  drafts: MyArticle[];
}

export interface ArticleDraftInput {
  type: ArticleType;
  title: string;
  description: string;
  content: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  relatedConditionSlug: string | null;
  disclosure: string | null;
  references: string | null;
  /** The kind of sector update; an empty string clears it. Left out, the saved one stays. */
  kind?: string;
  /** Topic slugs. Left out, the saved ones stay. */
  tags?: string[];
  /** A new web address for an article that has never been live. */
  newSlug?: string;
  /** The updatedAt this writer last saw. If someone else has saved since, the save is refused (409) instead of overwriting them. */
  ifUpdatedAt?: string;
}

export type TopicStatus = "SUBMITTED" | "NEEDS_DETAIL" | "ACCEPTED" | "DECLINED" | "ARTICLE_STARTED";

export const TOPIC_STATUS_LABEL: Record<TopicStatus, string> = {
  SUBMITTED: "Submitted",
  NEEDS_DETAIL: "Needs detail",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  ARTICLE_STARTED: "Article started",
};

export interface TopicInput {
  title: string;
  type: ArticleType;
  outline: string;
  whyItMatters: string;
  conditionSlug: string | null;
  references: string | null;
  /** A doctor asks the team to have someone else write it; the doctor then reviews it. */
  requestWriter?: boolean;
}

export interface TopicRequest extends TopicInput {
  id: string;
  status: TopicStatus;
  /** Reason when declined, or the detail the team asked for. */
  decisionNote: string | null;
  articleSlug: string | null;
  createdAt: string;
  updatedAt: string;
}

export const OPEN_TOPIC_LIMIT = 5;

export type InviteKind = "REVIEW" | "WRITE" | "JOIN";

export interface InviteInfo {
  kind: InviteKind;
  role: EnrolRole;
  inviterName: string;
  maskedMobile: string;
  articleTitle: string | null;
  articleCoverUrl: string | null;
  /** The invited person's name, if the team already knew it. */
  inviteeName: string | null;
}

export interface RegisterInput {
  fullName: string;
  photoUrl: string | null;
  bio: string;
  // doctors
  speciality: string;
  qualification: string;
  registrationNumber: string;
  registrationCouncil: string;
  registrationYear: string;
  // health workers and writers
  roleTitle: string;
  organisation: string;
  fieldOfWork: string;
  /** What a writer is (see health-wiki/kinds.ts). Empty when not chosen. */
  profession?: string;
  consent: boolean;
}

export type ReviewDecision = { decision: "APPROVE"; accuracyConfirmed: true } | { decision: "REQUEST_CHANGES"; comment: string };

export const ARTICLE_STATUS_LABEL: Record<ArticleStatus, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  PUBLISHED: "Published",
};

/** A person as shown when choosing or listing co-authors. `status` is not set in search results. */
export interface CoAuthorPerson {
  contributorId: string;
  name: string;
  /** "MD, Cardiology" or "Engineer, Northfield". May be empty. */
  line?: string | null;
  status?: "INVITED" | "ACCEPTED" | "DECLINED" | null;
}

/** An invitation to be a co-author, waiting for the signed-in person's answer. */
export interface CoAuthorInvite {
  slug: string;
  title: string;
  type: ArticleType;
  authorName?: string | null;
  invitedAt: string;
}

/** A working comment on an article, from its author, a co-author or its reviewer. Never shown to readers. */
export interface ArticleComment {
  commentId: string;
  /** The words of the article it is about. Not set for a comment on the whole article. */
  quote?: string | null;
  body: string;
  byName: string;
  byRole: MyArticleRole;
  mine: boolean;
  createdAt: string;
  resolved: boolean;
}

/** How a writer's live articles are being read. Days are UTC days, as the counters are kept. */
export interface WriterStats {
  days: number;
  totalViews: number;
  totalLikes: number;
  periodViews: number;
  periodLikes: number;
  /** The same number of days just before this period. */
  previousViews: number;
  /** Readers who get this writer's new articles by email. Missing from a backend that does not have it yet. */
  followers?: number;
  daily: { date: string; views: number; likes: number }[];
  articles: WriterStatsArticle[];
}

export interface WriterStatsArticle {
  slug: string;
  type: ArticleType;
  title: string;
  publishedAt: string | null;
  myRole: "AUTHOR" | "COAUTHOR";
  views: number;
  likes: number;
  periodViews: number;
  periodLikes: number;
}

export const STATS_PERIODS = [7, 30, 90] as const;

export interface HindiText { title: string; description: string | null; content: string }

/** The Hindi version of a live article, as its writers and its reviewing doctor see it. */
export interface HindiVersion {
  slug: string;
  articleType: ArticleType;
  /** The English it is made from, to read side by side. */
  english: HindiText;
  /** The working copy, or null when nobody has started. */
  hindi: HindiText | null;
  status: "NONE" | "DRAFT" | "IN_REVIEW" | "PUBLISHED";
  /** Readers see a Hindi version now (it may be older than the working copy). */
  live: boolean;
  /** The English changed after the live Hindi version was checked against it. */
  outOfDate: boolean;
  machineDrafted: boolean;
  reviewerNote: string | null;
  updatedAt: string | null;
  canEdit: boolean;
  /** The author's own check puts it live; otherwise the reviewing doctor approves it. */
  publishesDirectly: boolean;
  canSubmit: boolean;
  canReview: boolean;
  reviewerName: string | null;
}

export interface HindiReviewItem { slug: string; title: string; hindiTitle: string; submittedAt: string | null }
