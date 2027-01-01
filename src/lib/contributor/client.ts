import type { ReaderComment, ReaderCommentsData } from "../health-wiki/readerComments";
// Browser-side calls to the contributor backend-for-frontend (app/api/contributor). The session is an
// HttpOnly cookie, so nothing here handles a token.

import type {
  HindiReviewItem,
  HindiText,
  HindiVersion,
  WriterStats,
  ArticleComment,
  CoAuthorInvite,
  CoAuthorPerson,
  ArticleDraftInput,
  ArticleHistoryEntry,
  ArticleListResponse,
  ContributorMe,
  EnrolRole,
  InviteInfo,
  ProfileInput,
  MyArticle,
  RegisterInput,
  ReviewDecision,
  TopicInput,
  TopicRequest,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Calls that are themselves about signing in or out never trigger the automatic sign-in below.
const AUTH_PATHS = /^(otp\/|enrol|sso\/|session-from-patient|profile-tag|logout|invite\/)/;

let patientSignIn: Promise<boolean> | null = null;

/**
 * A person who is signed in on Doctor Dekho (their number was proven by the WhatsApp code) should not be asked for another code to use the
 * Health Wiki. When a contributor call answers "sign in", the patient login is tried once (the server turns it into a contributor session).
 * Several calls failing at once share one attempt.
 */
function signInFromPatientLogin(): Promise<boolean> {
  patientSignIn ??= fetch("/api/contributor/session-from-patient", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => { setTimeout(() => { patientSignIn = null; }, 2000); });
  return patientSignIn;
}

async function call<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/contributor/${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body instanceof FormData ? init?.headers : { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.");
  }
  if (res.status === 401 && !retried && !AUTH_PATHS.test(path) && (await signInFromPatientLogin())) return call<T>(path, init, true);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { message?: string }).message || "Something went wrong. Try again.");
  return data as T;
}

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const contributorApi = {
  invite: (token: string) => call<InviteInfo>(`invite/${encodeURIComponent(token)}`),
  sendOtp: (mobile: string, inviteToken?: string | null) =>
    call<{ sent: true; devCode?: string }>("otp/send", send("POST", { mobile, inviteToken })),
  verifyOtp: (mobile: string, code: string, opts: { inviteToken?: string | null; role?: EnrolRole | null }) =>
    call<{ signedIn: true; needsRegistration: boolean }>("otp/verify", send("POST", { mobile, code, ...opts })),
  /** The same two steps with the code sent to an email address instead of WhatsApp. */
  sendEmailOtp: (email: string) => call<{ sent: true; devCode?: string }>("otp/send", send("POST", { email })),
  /** Approved contributors whose name contains these letters (three or more), to invite as a co-author. */
  findPeople: (q: string) => call<CoAuthorPerson[]>(`people?q=${encodeURIComponent(q)}`),
  coAuthors: (slug: string) => call<CoAuthorPerson[]>(`articles/${encodeURIComponent(slug)}/coauthors`),
  inviteCoAuthor: (slug: string, contributorId: string) => call<CoAuthorPerson[]>(`articles/${encodeURIComponent(slug)}/coauthors`, send("POST", { contributorId })),
  removeCoAuthor: (slug: string, contributorId: string) => call<CoAuthorPerson[]>(`articles/${encodeURIComponent(slug)}/coauthors/${encodeURIComponent(contributorId)}`, send("DELETE")),
  /** The Hindi version of a live article: the English beside the working copy, and what this person may do. */
  hindi: (slug: string) => call<HindiVersion>(`articles/${encodeURIComponent(slug)}/hindi`),
  saveHindi: (slug: string, text: HindiText) => call<HindiVersion>(`articles/${encodeURIComponent(slug)}/hindi`, send("POST", text)),
  /** A machine translation fills the working copy. replace: write over text that is already there. */
  draftHindi: (slug: string, replace: boolean) => call<HindiVersion>(`articles/${encodeURIComponent(slug)}/hindi/draft`, send("POST", { replace })),
  /** Publish it, or send it to the reviewing doctor. */
  submitHindi: (slug: string) => call<HindiVersion>(`articles/${encodeURIComponent(slug)}/hindi/submit`, send("POST", {})),
  reviewHindi: (slug: string, approve: boolean, note?: string) => call<HindiVersion>(`articles/${encodeURIComponent(slug)}/hindi/review`, send("POST", { approve, note })),
  /** Hindi versions waiting for this reviewing doctor. */
  hindiReviews: () => call<HindiReviewItem[]>("hindi-reviews"),
  /** Readers' comments on the articles this person wrote, co-wrote or reviewed: held and reported ones first. */
  readerComments: () => call<ReaderCommentsData>("reader-comments"),
  /** allow: show a held comment. seen: its reports have been looked at. reply: answer it in public. */
  readerCommentAction: (id: string, what: "allow" | "seen" | "reply", body?: string) => call<ReaderComment>(`reader-comments/${encodeURIComponent(id)}/${what}`, send("POST", what === "reply" ? { body } : {})),
  /** The author switches readers' comments off (or back on) for one article. */
  switchReaderComments: (slug: string, off: boolean) => call<ReaderCommentsData>(`articles/${encodeURIComponent(slug)}/reader-comments`, send("POST", { off })),
  /** How the writer's live articles are being read over the last 7, 30 or 90 days. */
  stats: (days: number) => call<WriterStats>(`stats?days=${days}`),
  /** Sets, moves or (null) removes the date an article goes live. */
  scheduleArticle: (slug: string, scheduledFor: string | null) => call<MyArticle>(`articles/${encodeURIComponent(slug)}/schedule`, send("POST", { scheduledFor })),
  /** Working comments on an article: open ones first. */
  comments: (slug: string) => call<ArticleComment[]>(`articles/${encodeURIComponent(slug)}/comments`),
  addComment: (slug: string, body: string, quote: string | null) => call<ArticleComment[]>(`articles/${encodeURIComponent(slug)}/comments`, send("POST", { body, quote })),
  resolveComment: (slug: string, commentId: string) => call<ArticleComment[]>(`articles/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/resolve`, send("POST", {})),
  coAuthorInvites: () => call<CoAuthorInvite[]>("coauthor-invites"),
  answerCoAuthorInvite: (slug: string, accept: boolean) => call<CoAuthorInvite[]>(`coauthor-invites/${encodeURIComponent(slug)}`, send("POST", { accept })),
  /** Adds an email a signed-in contributor can sign in with. The code is one sent to that email by sendEmailOtp. */
  addSignInEmail: (email: string, code: string) => call<ContributorMe>("me/email", send("POST", { email, code })),
  verifyEmailOtp: (email: string, code: string, role?: EnrolRole | null) =>
    call<{ signedIn: true; needsRegistration: boolean }>("otp/verify", send("POST", { email, code, role })),
  /**
   * Opens the contributor area for the signed-in patient with no second code. With a role, a patient who is not a contributor yet joins as that
   * role. Rejects when there is no patient login, or the person is not a contributor and gave no role.
   */
  sessionFromPatient: (role?: EnrolRole | null) =>
    call<{ signedIn: true; needsRegistration: boolean }>("session-from-patient", send("POST", role ? { role } : {})),
  /** A hospital doctor arriving from EasyHMS: the one-time code in the address becomes a session. */
  ssoExchange: (code: string) => call<{ signedIn: true; needsRegistration: boolean }>("sso/exchange", send("POST", { code })),
  register: (input: RegisterInput) => call<ContributorMe>("register", send("POST", input)),
  me: () => call<ContributorMe>("me"),
  /** Save the public profile (photo, bio, links). */
  updateProfile: (input: ProfileInput) => call<ContributorMe>("me", send("PATCH", input)),
  logout: () => call<{ ok: true }>("logout", send("POST")),

  articles: () => call<ArticleListResponse>("articles"),
  article: (slug: string) => call<MyArticle>(`articles/${encodeURIComponent(slug)}`),
  articleHistory: (slug: string) => call<ArticleHistoryEntry[]>(`articles/${encodeURIComponent(slug)}/history`),
  createArticle: (input: ArticleDraftInput) => call<MyArticle>("articles", send("POST", input)),
  updateArticle: (slug: string, input: ArticleDraftInput) => call<MyArticle>(`articles/${encodeURIComponent(slug)}`, send("PATCH", input)),
  /** The author has agreed that the reviewer may publish it (the API refuses without it). */
  submitArticle: (slug: string, consent: boolean) => call<MyArticle>(`articles/${encodeURIComponent(slug)}/submit`, send("POST", { consent })),
  reviewArticle: (slug: string, d: ReviewDecision) => call<MyArticle>(`articles/${encodeURIComponent(slug)}/review`, send("POST", d)),
  uploadImage: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await call<{ url: string }>("images", { method: "POST", body: form })).url;
  },

  topics: () => call<TopicRequest[]>("topics"),
  createTopic: (input: TopicInput) => call<TopicRequest>("topics", send("POST", input)),
  addTopicDetail: (id: string, input: Partial<TopicInput>) => call<TopicRequest>(`topics/${encodeURIComponent(id)}`, send("PATCH", input)),
};
