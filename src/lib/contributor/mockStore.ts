// In-memory stand-in for the EasyHMS contributor endpoints, used only when CONTRIBUTOR_MOCK=true
// (see app/api/contributor/[...path]/route.ts). Example data; it resets when the server restarts.
// The rules here (verification before submit, five open topics, a comment when changes are
// requested) are the ones the real backend has to enforce too.

import type { HealthArticleDto } from "../health-wiki/dto";
import { readerCommentsOff } from "../health-wiki/readerCommentsPreview";
import {
  OPEN_TOPIC_LIMIT,
  STATS_PERIODS,
  type HindiText,
  type HindiVersion,
  type WriterStats,
  canSelfPublish,
  isDoctorRole,
  type ArticleComment,
  type CoAuthorInvite,
  type CoAuthorPerson,
  type ArticleDraftInput,
  type ArticleHistoryEntry,
  type ArticleListResponse,
  type ContributorMe,
  type EnrolRole,
  type ProfileInput,
  type InviteInfo,
  type MyArticle,
  type RegisterInput,
  type ReviewDecision,
  type TopicInput,
  type TopicRequest,
} from "./types";

export class MockError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

interface Person extends ContributorMe {
  /** What the person first signed in with: a number, or an email. */
  mobile: string;
  /** An email added later to sign in with. */
  loginEmail?: string;
}

interface Invite extends Omit<InviteInfo, "maskedMobile"> {
  mobile: string;
  state: "OK" | "USED" | "EXPIRED";
  articleSlug: string | null;
}

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const mask = (m: string) => (m.includes("@") ? `${m.slice(0, 2)}•••${m.slice(m.indexOf("@"))}` : m.startsWith("+") ? `+${m.slice(1, 3)}••• ••${m.slice(-3)}` : `+91 ${m.slice(0, 2)}••• ••${m.slice(-3)}`);
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

const person = (p: Partial<Person> & Pick<Person, "id" | "role" | "fullName" | "mobile" | "status">): Person => ({
  mobileMasked: mask(p.mobile), signsInByEmail: p.mobile.includes("@"), loginEmailMasked: p.mobile.includes("@") ? mask(p.mobile) : null, speciality: null, qualification: null, roleTitle: null, organisation: null,
  registrationNumber: null, registrationCouncil: null, rejectReason: null, ...p,
});

const article = (a: Partial<MyArticle> & Pick<MyArticle, "slug" | "title" | "status" | "myRole">): MyArticle => ({
  type: "MEDICAL", description: "", content: "", coverImageUrl: null, coverImageAlt: null, relatedConditionSlug: null,
  disclosure: null, references: null, authorName: "NexEagle content team", reviewerName: null, returnedComment: null,
  waitingDays: null, awaitingVerification: false, views: null, likes: null, publishedAt: null, updatedAt: ago(1), tags: [], ...a,
  canChangeSlug: a.myRole === "AUTHOR" && a.status === "DRAFT" && !a.publishedAt,
});

const BP_BODY = "## Know your numbers\n\nA normal reading is below **120/80**. Readings above **140/90** on two visits usually need treatment.\n\n## Daily habits that help\n\n- Cut salt to under 5 g a day\n- Walk 30 minutes, five days a week\n- Check your pressure at home, at the same time each day";

interface State {
  people: Person[];
  invites: Record<string, Invite>;
  articles: Record<string, MyArticle[]>; // by contributor id
  topics: Record<string, TopicRequest[]>;
  sessions: Record<string, string>; // session id -> contributor id
  history: Record<string, MockHistoryEntry[]>; // by article slug
  /** Working comments by article slug. */
  comments?: Record<string, { id: string; by: string; quote: string | null; body: string; createdAt: string; resolved: boolean }[]>;
  /** Co-authors by article slug. */
  coAuthors?: Record<string, { id: string; status: "INVITED" | "ACCEPTED" | "DECLINED"; invitedAt: string }[]>;
}

interface MockHistoryEntry extends Omit<ArticleHistoryEntry, "byMe"> {
  actorId: string | null; // null = the NexEagle team
}

const seed = (): State => ({
  people: [
    person({ id: "c-imran", role: "INDEPENDENT_DOCTOR", fullName: "Dr. Imran Qureshi", mobile: "9891122002", status: "VERIFIED", speciality: "General Physician", qualification: "MBBS, MD (Medicine)", registrationNumber: "40116", registrationCouncil: "Delhi Medical Council" }),
  ],
  invites: {
    "demo-review": { kind: "REVIEW", role: "INDEPENDENT_DOCTOR", inviterName: "NexEagle content team", mobile: "9876544127", articleTitle: "Living with High Blood Pressure", articleCoverUrl: "/health-wiki-sample/bp-cover.svg", inviteeName: "Dr. Kavita Rao", state: "OK", articleSlug: "high-blood-pressure" },
    "demo-write": { kind: "WRITE", role: "WRITER", inviterName: "NexEagle content team", mobile: "9820044004", articleTitle: null, articleCoverUrl: null, inviteeName: "Rohan Mehta", state: "OK", articleSlug: null },
    "demo-used": { kind: "JOIN", role: "HEALTH_WORKER", inviterName: "NexEagle content team", mobile: "9830055005", articleTitle: null, articleCoverUrl: null, inviteeName: null, state: "USED", articleSlug: null },
    "demo-expired": { kind: "JOIN", role: "HEALTH_WORKER", inviterName: "NexEagle content team", mobile: "9830055006", articleTitle: null, articleCoverUrl: null, inviteeName: null, state: "EXPIRED", articleSlug: null },
  },
  articles: {
    "c-imran": [
      article({ slug: "high-blood-pressure", title: "Living with High Blood Pressure", description: "What the numbers mean, and daily habits that help keep them in range.", content: BP_BODY, coverImageUrl: "/health-wiki-sample/bp-cover.svg", coverImageAlt: "Abstract blue gradient", relatedConditionSlug: "hypertension", status: "IN_REVIEW", myRole: "REVIEWER", waitingDays: 4, reviewerName: "Dr. Imran Qureshi" }),
      article({ slug: "thyroid-basics", title: "Thyroid Basics", description: "Hypothyroidism and hyperthyroidism in plain language.", content: "## What the thyroid does\n\nA small gland in your neck that controls how fast your body uses energy.\n\n## Tests\n\nA **TSH** blood test is the first step.", relatedConditionSlug: "thyroid", status: "IN_REVIEW", myRole: "REVIEWER", waitingDays: 1, reviewerName: "Dr. Imran Qureshi" }),
      article({ slug: "silent-heart-attack", title: "Recognising a Silent Heart Attack", description: "Symptoms that are easy to miss, and when to go to an emergency room.", content: "## Why it is missed\n\nSome heart attacks cause mild discomfort rather than crushing chest pain.\n\n## What to do\n\nCall emergency services. Do not drive yourself.", coverImageUrl: "/health-wiki-sample/heart-cover.svg", coverImageAlt: "Abstract red gradient", relatedConditionSlug: "heart-disease", status: "PUBLISHED", myRole: "AUTHOR", authorName: "Dr. Imran Qureshi", reviewerName: "Dr. Meera Nair", views: 412, likes: 33, publishedAt: ago(14), updatedAt: ago(14) }),
      article({ slug: "cholesterol-what-to-eat", title: "Cholesterol: What to Eat", description: "Simple food swaps that lower LDL.", content: "## Foods that help\n\n- Oats and barley\n- Nuts in small portions", status: "PUBLISHED", myRole: "AUTHOR", authorName: "Dr. Imran Qureshi", reviewerName: "Dr. Rahul Sen", views: 87, likes: 8, publishedAt: ago(30), updatedAt: ago(30) }),
      article({ slug: "diabetes-and-diwali", title: "Managing Blood Sugar During Diwali", description: "", content: "## Sweets and fasting\n\nPlan meals around your medicine timing.", relatedConditionSlug: "diabetes", status: "DRAFT", myRole: "AUTHOR", authorName: "Dr. Imran Qureshi", returnedComment: "Please add what to do if sugar goes above 300 and name the sources you used.", updatedAt: ago(2) }),
    ],
  },
  topics: {
    "c-imran": [
      { id: "t-1", title: "Heat stroke in outdoor workers", type: "MEDICAL", outline: "Early signs and first aid for workers in summer.", whyItMatters: "Many patients arrive late.", conditionSlug: null, references: null, status: "SUBMITTED", decisionNote: null, articleSlug: null, createdAt: ago(3), updatedAt: ago(3) },
      { id: "t-2", title: "Home care for a child with fever", type: "MEDICAL", outline: "Simple steps for parents before reaching a clinic.", whyItMatters: "Parents call at night for this.", conditionSlug: null, references: null, status: "NEEDS_DETAIL", decisionNote: "Which age group does this cover, and which medicines would you mention?", articleSlug: null, createdAt: ago(5), updatedAt: ago(2) },
      { id: "t-3", title: "Best apps for health", type: "SECTOR_UPDATE", outline: "A list of apps.", whyItMatters: "Popular topic.", conditionSlug: null, references: null, status: "DECLINED", decisionNote: "Too broad and promotional. Pitch one specific trend with sources.", articleSlug: null, createdAt: ago(9), updatedAt: ago(8) },
    ],
  },
  sessions: {},
  history: {
    "silent-heart-attack": [
      { at: ago(16), kind: "CREATED", action: "Draft started", actor: "Dr. Imran Qureshi", actorId: "c-imran", detail: null },
      { at: ago(15), kind: "SUBMITTED", action: "Sent for review", actor: "Dr. Imran Qureshi", actorId: "c-imran", detail: null },
      { at: ago(14), kind: "REVIEWER_APPROVED", action: "Reviewer approved", actor: "Dr. Meera Nair", actorId: "c-meera", detail: null },
      { at: ago(14), kind: "APPROVED", action: "Approved and published", actor: "NexEagle team", actorId: null, detail: null },
      { at: ago(7), kind: "PULLED_BACK", action: "Pulled back to review", actor: "NexEagle team", actorId: null, detail: "Please name the sources you used for the symptoms list." },
      { at: ago(6), kind: "PUT_BACK_LIVE", action: "Put back live", actor: "NexEagle team", actorId: null, detail: "Sources were added by the team and checked." },
    ],
  },
});

// Kept on globalThis: in `next dev` a route can be recompiled on first visit, which would otherwise
// start this module again and wipe every session and draft in the middle of a test.
const g = globalThis as { __hwContributorImages?: Map<string, { type: string; bytes: Buffer }>; __hwContributorState?: State };
const images = (g.__hwContributorImages ??= new Map<string, { type: string; bytes: Buffer }>());

/** Keeps an uploaded image in memory and returns the local path that serves it. */
export function saveImage(type: string, bytes: Buffer): string {
  const id = `img-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  images.set(id, { type, bytes });
  return `/api/contributor/images/${id}`;
}

export const getImage = (id: string) => images.get(id) ?? null;

let state: State = (g.__hwContributorState ??= seed());
export const resetMock = () => { state = g.__hwContributorState = seed(); };

const me = (id: string) => {
  const p = state.people.find((x) => x.id === id);
  if (!p) throw new MockError(401, "Please sign in again.");
  return p;
};
const publicMe = (p: Person): ContributorMe => {
  const { mobile: _mobile, ...rest } = p;
  return rest;
};
const mine = (id: string) => (state.articles[id] ??= []);
const topicsOf = (id: string) => (state.topics[id] ??= []);
const findArticle = (id: string, slug: string) => {
  const a = mine(id).find((x) => x.slug === slug);
  if (!a) throw new MockError(404, "Article not found.");
  return a;
};

/** A draft the person co-writes: they accepted the author's invitation and it has never been live. Null when there is none. */
const coDraft = (id: string, slug: string): MyArticle | null => {
  if (!(state.coAuthors?.[slug] ?? []).some((c) => c.id === id && c.status === "ACCEPTED")) return null;
  for (const p of state.people) {
    const a = (state.articles[p.id] ?? []).find((x) => x.slug === slug && x.myRole === "AUTHOR");
    if (a) return a.status === "DRAFT" && !a.publishedAt ? a : null;
  }
  return null;
};
/** The author's article as the co-author sees it. */
const asCoAuthor = (a: MyArticle): MyArticle => ({ ...a, myRole: "COAUTHOR", canChangeSlug: false });

// ── sign in ────────────────────────────────────────────────────────────────

export function getInvite(token: string): InviteInfo {
  const inv = state.invites[token];
  if (!inv) throw new MockError(404, "This link is not valid.");
  if (inv.state === "USED") throw new MockError(410, "This link has already been used. Sign in with your mobile number instead.");
  if (inv.state === "EXPIRED") throw new MockError(410, "This link has expired. Ask the NexEagle team to send a new one.");
  return {
    kind: inv.kind, role: inv.role, inviterName: inv.inviterName, maskedMobile: mask(inv.mobile),
    articleTitle: inv.articleTitle, articleCoverUrl: inv.articleCoverUrl, inviteeName: inv.inviteeName,
  };
}

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

export function sendOtp(mobile: string, inviteToken?: string | null): { sent: true; devCode: string } {
  // The example backend keeps an email in the same place as a number: whichever the person signs in with.
  if (mobile.includes("@")) {
    if (!EMAIL.test(mobile)) throw new MockError(400, "Enter a valid email address.");
    if (inviteToken) throw new MockError(403, "This link was sent to a WhatsApp number. Sign in with that number.");
    return { sent: true, devCode: "123456" };
  }
  if (!/^(\d{10}|\+[1-9]\d{7,14})$/.test(mobile)) throw new MockError(400, "Enter a valid WhatsApp number.");
  if (inviteToken) {
    const inv = state.invites[inviteToken];
    if (!inv || inv.state !== "OK") throw new MockError(410, "This link is no longer valid.");
    if (inv.mobile !== mobile) throw new MockError(403, "This link was sent to a different number.");
  }
  return { sent: true, devCode: "123456" };
}

/** Returns a session id. The person still has to register when `needsRegistration` is true. */
export function verifyOtp(
  mobile: string, code: string, opts: { inviteToken?: string | null; role?: EnrolRole | null },
): { sessionId: string; needsRegistration: boolean } {
  if (!/^\d{6}$/.test(code) || code === "000000") throw new MockError(401, "That code is wrong or has expired. Request a new one.");
  let found = state.people.find((p) => p.mobile === mobile || p.loginEmail === mobile);
  if (!found) {
    const inv = opts.inviteToken ? state.invites[opts.inviteToken] : null;
    const role = inv?.role ?? opts.role;
    if (!role) throw new MockError(400, "Choose how you want to join first.");
    found = personStub(mobile, role, inv?.inviteeName ?? "");
    state.people.push(found);
    if (inv && opts.inviteToken) {
      inv.state = "USED";
      if (inv.articleSlug) {
        mine(found.id).push(article({
          slug: inv.articleSlug, title: inv.articleTitle ?? inv.articleSlug, description: "What the numbers mean, and daily habits that help keep them in range.",
          content: BP_BODY, coverImageUrl: inv.articleCoverUrl, coverImageAlt: "Abstract blue gradient", relatedConditionSlug: "hypertension",
          status: "IN_REVIEW", myRole: "REVIEWER", waitingDays: 3,
        }));
      }
    }
  }
  const sessionId = `s-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  state.sessions[sessionId] = found.id;
  return { sessionId, needsRegistration: !found.fullName || found.status === "INVITED" };
}

const personStub = (mobile: string, role: EnrolRole, name: string): Person =>
  person({ id: `c-${Math.random().toString(36).slice(2, 10)}`, role, fullName: name, mobile, status: "INVITED" });

export const contributorForSession = (sessionId: string | undefined): string => {
  const id = sessionId ? state.sessions[sessionId] : undefined;
  if (!id) throw new MockError(401, "Please sign in.");
  return id;
};

export function logout(sessionId: string | undefined) {
  if (sessionId) delete state.sessions[sessionId];
}

export function register(id: string, input: RegisterInput): ContributorMe {
  const p = me(id);
  const doctor = p.role === "INDEPENDENT_DOCTOR";
  if (!input.fullName.trim()) throw new MockError(400, "Enter your full name.");
  if (!input.consent) throw new MockError(400, "Please confirm the consent.");
  if (doctor && (!input.registrationNumber.trim() || !input.registrationCouncil.trim())) {
    throw new MockError(400, "Registration number and council are required for doctors.");
  }
  if (!doctor && !input.roleTitle.trim()) throw new MockError(400, "Enter your job title.");
  Object.assign(p, {
    fullName: input.fullName.trim(), status: "PENDING",
    speciality: doctor ? input.speciality.trim() || null : null,
    qualification: doctor ? input.qualification.trim() || null : null,
    registrationNumber: doctor ? input.registrationNumber.trim() : null,
    registrationCouncil: doctor ? input.registrationCouncil.trim() : null,
    roleTitle: doctor ? null : input.roleTitle.trim(),
    organisation: doctor ? null : input.organisation.trim() || null,
    profession: doctor ? null : input.profession || null,
  });
  return publicMe(p);
}

export const getMe = (id: string) => publicMe(me(id));

/** Example backend only: the same checks, in short, as the real one makes on the public profile. */
// ---------------------------------------------------------------------------------------------- co-authors

const coAuthorsOf = (slug: string) => ((state.coAuthors ??= {})[slug] ??= []);
const ownerOf = (slug: string) => state.people.find((p) => (state.articles[p.id] ?? []).some((a) => a.slug === slug && a.myRole === "AUTHOR")) ?? null;
const personLine = (p: Person) => (isDoctorRole(p.role) ? [p.qualification, p.speciality] : [p.roleTitle, p.organisation]).filter(Boolean).join(", ");
const coView = (slug: string): CoAuthorPerson[] =>
  coAuthorsOf(slug).flatMap((c) => { const p = state.people.find((x) => x.id === c.id); return p ? [{ contributorId: p.id, name: p.fullName, line: personLine(p), status: c.status }] : []; });

export function findPeople(id: string, q: string): CoAuthorPerson[] {
  const words = q.trim().toLowerCase();
  if (words.length < 3) return [];
  return state.people.filter((p) => p.id !== id && p.status === "VERIFIED" && p.fullName.toLowerCase().includes(words)).slice(0, 8)
    .map((p) => ({ contributorId: p.id, name: p.fullName, line: personLine(p) }));
}

export function listCoAuthors(id: string, slug: string): CoAuthorPerson[] {
  if (ownerOf(slug)?.id !== id && !coAuthorsOf(slug).some((c) => c.id === id)) throw new MockError(404, "Article not found.");
  return coView(slug);
}

export function inviteCoAuthor(id: string, slug: string, personId: string): CoAuthorPerson[] {
  const owner = ownerOf(slug);
  if (!owner) throw new MockError(404, "Article not found.");
  if (owner.id !== id) throw new MockError(403, "Only the article's author can invite co-authors.");
  const person = state.people.find((p) => p.id === personId);
  if (!person || person.status !== "VERIFIED") throw new MockError(400, "Only a contributor whose profile is approved can be a co-author.");
  if (person.id === id) throw new MockError(400, "You are already the author.");
  const article = mine(id).find((a) => a.slug === slug)!;
  if (article.type === "MEDICAL" && !isDoctorRole(person.role)) throw new MockError(400, "Only doctors can be co-authors of a medical article.");
  const list = coAuthorsOf(slug);
  const existing = list.find((c) => c.id === personId);
  if (existing?.status === "DECLINED") throw new MockError(409, `${person.fullName} declined to be a co-author of this article.`);
  if (!existing) {
    if (list.length >= 5) throw new MockError(400, "An article can have up to 5 co-authors.");
    list.push({ id: personId, status: "INVITED", invitedAt: new Date().toISOString() });
  }
  return coView(slug);
}

export function removeCoAuthor(id: string, slug: string, personId: string): CoAuthorPerson[] {
  const owner = ownerOf(slug);
  if (!owner) throw new MockError(404, "Article not found.");
  if (owner.id !== id && personId !== id) throw new MockError(403, "Only the article's author can remove a co-author.");
  (state.coAuthors ??= {})[slug] = coAuthorsOf(slug).filter((c) => c.id !== personId);
  return coView(slug);
}

export function listCoAuthorInvites(id: string): CoAuthorInvite[] {
  return Object.entries(state.coAuthors ?? {}).flatMap(([slug, list]) => {
    const row = list.find((c) => c.id === id && c.status === "INVITED");
    const owner = ownerOf(slug);
    const article = owner ? mine(owner.id).find((a) => a.slug === slug) : null;
    return row && article ? [{ slug, title: article.title, type: article.type, authorName: owner!.fullName, invitedAt: row.invitedAt }] : [];
  });
}

export function answerCoAuthorInvite(id: string, slug: string, accept: boolean): CoAuthorInvite[] {
  const row = coAuthorsOf(slug).find((c) => c.id === id && c.status === "INVITED");
  if (!row) throw new MockError(404, "This invitation is no longer open.");
  row.status = accept ? "ACCEPTED" : "DECLINED";
  return listCoAuthorInvites(id);
}

// ---------------------------------------------------------------------------------------------- readers' comments

/** The live articles whose readers' comments this person looks after: written, co-written or reviewed. */
export function moderatedArticles(id: string): { slug: string; title: string; type: string }[] {
  me(id);
  return mine(id).filter((a) => a.status === "PUBLISHED" && !a.awaitingVerification).map((a) => ({ slug: a.slug, title: a.title, type: a.type }));
}
export function replyIdentity(id: string): { name: string; role: "AUTHOR" | "COAUTHOR" | "REVIEWER" } {
  return { name: me(id).fullName || "The author", role: "AUTHOR" };
}
/** Throws unless this person wrote the article. */
export function authorOf(id: string, slug: string): void {
  if (findArticle(id, slug).myRole !== "AUTHOR") throw new MockError(404, "Article not found.");
}

// ---------------------------------------------------------------------------------------------- Hindi versions

// In the example backend the signed-in writer's own check publishes the Hindi version; the reviewing doctor's part is the real API's.
interface HindiRow { working: HindiText; status: HindiVersion["status"]; live: (HindiText & { source: string }) | null; machine: boolean; updatedAt: string }
const hindiRows = (): Record<string, HindiRow> => ((state as unknown as { hindi?: Record<string, HindiRow> }).hindi ??= {});
const sourceOf = (a: MyArticle) => `${a.title}\u001f${a.description}\u001f${a.content}`;
const hasDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);

function liveArticle(id: string, slug: string): MyArticle {
  const a = findArticle(id, slug);
  if (a.status !== "PUBLISHED" || a.awaitingVerification) throw new MockError(404, "Article not found. A Hindi version can be written once the article is published.");
  return a;
}

function hindiView(a: MyArticle): HindiVersion {
  const row = hindiRows()[a.slug];
  const writer = a.myRole === "AUTHOR" || a.myRole === "COAUTHOR";
  return {
    slug: a.slug, articleType: a.type, english: { title: a.title, description: a.description, content: a.content },
    hindi: row ? { ...row.working } : null, status: row?.status ?? "NONE", live: !!row?.live, outOfDate: !!row?.live && row.live.source !== sourceOf(a),
    machineDrafted: !!row?.machine, reviewerNote: null, updatedAt: row?.updatedAt ?? null, canEdit: writer, publishesDirectly: true,
    canSubmit: a.myRole === "AUTHOR" && row?.status === "DRAFT", canReview: false, reviewerName: null,
  };
}

export const hindiVersion = (id: string, slug: string): HindiVersion => hindiView(liveArticle(id, slug));

export function saveHindi(id: string, slug: string, text: { title?: string; description?: string | null; content?: string }): HindiVersion {
  const a = liveArticle(id, slug);
  const title = (text.title ?? "").trim();
  if (!title || title.length > 300) throw new MockError(400, "Give the Hindi version a title (up to 300 characters).");
  const prev = hindiRows()[slug];
  hindiRows()[slug] = { working: { title, description: text.description?.trim() || null, content: text.content ?? "" }, status: "DRAFT", live: prev?.live ?? null, machine: prev?.machine ?? false, updatedAt: new Date().toISOString() };
  return hindiView(a);
}

/** Stands in for the machine translation: marks each paragraph, so the flow can be tried without a translation service. */
export function draftHindi(id: string, slug: string, replace: boolean): HindiVersion {
  const a = liveArticle(id, slug);
  const prev = hindiRows()[slug];
  if (prev?.working.content.trim() && !replace) throw new MockError(409, "There is already Hindi text. A new draft would replace it.");
  const content = a.content.split("\n\n").map((block) => (block.startsWith("#") ? block.replace(/^(#+\s*)/, "$1हिन्दी: ") : `(हिन्दी मसौदा) ${block}`)).join("\n\n");
  hindiRows()[slug] = { working: { title: `हिन्दी: ${a.title}`, description: a.description ? `(हिन्दी मसौदा) ${a.description}` : null, content }, status: "DRAFT", live: prev?.live ?? null, machine: true, updatedAt: new Date().toISOString() };
  return hindiView(a);
}

export function submitHindi(id: string, slug: string): HindiVersion {
  const a = liveArticle(id, slug);
  const row = hindiRows()[slug];
  if (a.myRole !== "AUTHOR") throw new MockError(403, "Only the article's author can publish the Hindi version.");
  if (!row || row.status !== "DRAFT") throw new MockError(409, row ? "There is nothing new to publish." : "Write the Hindi version first.");
  if (!row.working.content.trim()) throw new MockError(400, "The Hindi version has no text yet.");
  if (!hasDevanagari(row.working.content)) throw new MockError(400, "The text has no Hindi in it yet.");
  row.live = { ...row.working, source: sourceOf(a) };
  row.status = "PUBLISHED";
  return hindiView(a);
}

// ---------------------------------------------------------------------------------------------- readership

/** Example readership: each live article's recent share of its total, spread over the days in a fixed, uneven pattern. */
export function writerStats(id: string, daysAsked: number): WriterStats {
  const days = (STATS_PERIODS as readonly number[]).includes(daysAsked) ? daysAsked : 30;
  const live = mine(id).filter((a) => a.status === "PUBLISHED" && a.myRole === "AUTHOR" && !a.awaitingVerification && !aheadOfNow(a.scheduledFor));
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const daily = Array.from({ length: days }, (_, i) => ({ date: new Date(today.getTime() - (days - 1 - i) * 86_400_000).toISOString(), views: 0, likes: 0 }));
  const weights = daily.map((_, i) => 1 + ((i * 7) % 5) + (i % 7 === 6 ? 3 : 0));
  const weightSum = weights.reduce((s, w) => s + w, 0);
  const articles = live.map((a) => {
    const periodViews = Math.round(((a.views ?? 0) * Math.min(days, 90)) / 120);
    const periodLikes = Math.round(((a.likes ?? 0) * Math.min(days, 90)) / 120);
    weights.forEach((w, i) => { daily[i].views += Math.round((periodViews * w) / weightSum); daily[i].likes += Math.round((periodLikes * w) / weightSum); });
    return { slug: a.slug, type: a.type, title: a.title, publishedAt: a.publishedAt, myRole: "AUTHOR" as const, views: a.views ?? 0, likes: a.likes ?? 0, periodViews, periodLikes };
  }).sort((x, y) => y.views - x.views);
  const sum = (f: (a: (typeof articles)[number]) => number) => articles.reduce((s, a) => s + f(a), 0);
  return {
    days, totalViews: sum((a) => a.views), totalLikes: sum((a) => a.likes), periodViews: sum((a) => a.periodViews), periodLikes: sum((a) => a.periodLikes),
    previousViews: Math.round(sum((a) => a.periodViews) * 0.8), followers: articles.length ? 12 : 0, daily, articles,
  };
}

// ---------------------------------------------------------------------------------------------- publishing date

const aheadOfNow = (iso: string | null | undefined) => !!iso && new Date(iso).getTime() > Date.now();
/** Brings the three date fields up to the present moment. */
const withSchedule = <T extends MyArticle>(a: T): T => Object.assign(a, {
  commentsOff: readerCommentsOff(a.slug),
  waitingForDate: a.status === "PUBLISHED" && aheadOfNow(a.scheduledFor),
  canSchedule: a.myRole === "AUTHOR" && (a.status !== "PUBLISHED" || aheadOfNow(a.scheduledFor)),
});

export function scheduleArticle(id: string, slug: string, scheduledFor: string | null): MyArticle {
  const a = findArticle(id, slug);
  if (a.myRole !== "AUTHOR") throw new MockError(404, "Article not found.");
  if (a.status === "PUBLISHED" && !aheadOfNow(a.scheduledFor)) throw new MockError(409, "This article is already live, so its date can no longer be changed.");
  if (scheduledFor !== null) {
    const t = new Date(scheduledFor).getTime();
    if (Number.isNaN(t) || t <= Date.now()) throw new MockError(400, "Choose a date and time in the future.");
    if (t > Date.now() + 365 * 86_400_000) throw new MockError(400, "Choose a date within the next year.");
  }
  a.scheduledFor = scheduledFor;
  return withSchedule(a);
}

// ---------------------------------------------------------------------------------------------- working comments

/** What the person is on this article, or null when they have no part in it. */
const roleOn = (id: string, slug: string): "AUTHOR" | "REVIEWER" | "COAUTHOR" | null => {
  const own = mine(id).find((a) => a.slug === slug);
  if (own) return own.myRole;
  return (state.coAuthors?.[slug] ?? []).some((c) => c.id === id && c.status === "ACCEPTED") ? "COAUTHOR" : null;
};
const commentView = (id: string, slug: string): ArticleComment[] =>
  [...((state.comments ??= {})[slug] ?? [])]
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.createdAt.localeCompare(a.createdAt))
    .map((c) => ({
      commentId: c.id, quote: c.quote, body: c.body, createdAt: c.createdAt, resolved: c.resolved, mine: c.by === id,
      byName: state.people.find((p) => p.id === c.by)?.fullName || "A contributor", byRole: roleOn(c.by, slug) ?? "COAUTHOR",
    }));

export function listComments(id: string, slug: string): ArticleComment[] {
  if (!roleOn(id, slug)) throw new MockError(404, "Article not found.");
  return commentView(id, slug);
}

export function addComment(id: string, slug: string, body: string, quote: string | null): ArticleComment[] {
  if (!roleOn(id, slug)) throw new MockError(404, "Article not found.");
  const text = body.trim();
  if (!text) throw new MockError(400, "Write your comment first.");
  if (text.length > 2000) throw new MockError(400, "Keep a comment under 2000 characters.");
  const q = quote?.split(/\s+/).filter(Boolean).join(" ").slice(0, 500) || null;
  ((state.comments ??= {})[slug] ??= []).push({ id: `m-${Math.random().toString(36).slice(2, 10)}`, by: id, quote: q, body: text, createdAt: new Date().toISOString(), resolved: false });
  return commentView(id, slug);
}

export function resolveComment(id: string, slug: string, commentId: string): ArticleComment[] {
  if (!roleOn(id, slug)) throw new MockError(404, "Article not found.");
  const c = ((state.comments ??= {})[slug] ?? []).find((x) => x.id === commentId);
  if (!c) throw new MockError(404, "Comment not found.");
  c.resolved = true;
  return commentView(id, slug);
}

/** A signed-in person adds an email to sign in with. */
export function addSignInEmail(id: string, email: string, code: string): ContributorMe {
  const p = me(id);
  if (!EMAIL.test(email)) throw new MockError(400, "Enter a valid email address.");
  if (!/^\d{6}$/.test(code) || code === "000000") throw new MockError(400, "That code is wrong or has expired. Request a new one.");
  if (state.people.some((x) => x.id !== id && (x.mobile === email || x.loginEmail === email)))
    throw new MockError(409, "That email already signs in to another Health Wiki account. Use a different email.");
  p.loginEmail = email;
  p.loginEmailMasked = mask(email);
  return p;
}

export function updateProfile(id: string, input: ProfileInput): ContributorMe {
  const p = me(id);
  const https = (v: string, host?: (h: string) => boolean): string | null => {
    try {
      const u = new URL(v.includes("://") ? v : `https://${v}`);
      return u.protocol === "https:" && (!host || host(u.hostname.toLowerCase())) ? u.toString() : null;
    } catch { return null; }
  };
  const set = (key: "photoUrl" | "linkedInUrl" | "scholarUrl" | "websiteUrl" | "orcidId" | "bio", raw: string | undefined, clean: (v: string) => string | null, message: string) => {
    if (raw === undefined) return;
    const v = raw.trim();
    const value = v ? clean(v) : null;
    if (v && value === null) throw new MockError(400, message);
    (p as ContributorMe)[key] = value;
  };
  if ((input.bio ?? "").trim().length > 1000) throw new MockError(400, "The bio is too long (max 1000 characters).");
  set("bio", input.bio, (v) => v, "");
  set("photoUrl", input.photoUrl, (v) => (v.startsWith("/api/contributor/images/") ? v : https(v)), "The photo must be an https link.");
  set("linkedInUrl", input.linkedInUrl, (v) => https(v, (h) => h === "linkedin.com" || h.endsWith(".linkedin.com")), "Enter your LinkedIn address, for example https://www.linkedin.com/in/your-name.");
  set("orcidId", input.orcidId, (v) => { const m = v.toUpperCase().match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/); return m ? m[0] : null; }, "That ORCID iD does not look right. It has 16 characters, for example 0000-0002-1825-0097.");
  set("scholarUrl", input.scholarUrl, (v) => https(v, (h) => h.startsWith("scholar.google.")), "Enter the address of your Google Scholar profile (it starts with https://scholar.google).");
  set("websiteUrl", input.websiteUrl, (v) => https(v), "Enter a website address that starts with https://.");
  return publicMe(p);
}

// ── articles ───────────────────────────────────────────────────────────────

export function listArticles(id: string): ArticleListResponse {
  me(id);
  const all = mine(id).map(withSchedule);
  const byNewest = (a: MyArticle, b: MyArticle) => b.updatedAt.localeCompare(a.updatedAt);
  return {
    pending: all.filter((a) => a.status === "IN_REVIEW" && a.myRole === "REVIEWER").sort((a, b) => (b.waitingDays ?? 0) - (a.waitingDays ?? 0)),
    published: all.filter((a) => a.status === "PUBLISHED").sort(byNewest),
    drafts: [
      ...all.filter((a) => a.myRole === "AUTHOR" && a.status !== "PUBLISHED"),
      // Drafts the person co-writes.
      ...Object.keys(state.coAuthors ?? {}).flatMap((slug) => { const d = coDraft(id, slug); return d ? [asCoAuthor(d)] : []; }),
    ].sort(byNewest),
  };
}

export const getArticle = (id: string, slug: string) => {
  const shared = mine(id).some((x) => x.slug === slug) ? null : coDraft(id, slug);
  return shared ? asCoAuthor(shared) : withSchedule(findArticle(id, slug));
};

/** Example backend only: the published articles as the public Health Wiki lists them, so what a doctor publishes here shows on /health. */
export function publishedForPublic(): HealthArticleDto[] {
  const seen = new Set<string>();
  const out: HealthArticleDto[] = [];
  for (const p of state.people) {
    for (const a of state.articles[p.id] ?? []) {
      if (a.status !== "PUBLISHED" || a.myRole !== "AUTHOR" || a.awaitingVerification || seen.has(a.slug) || aheadOfNow(a.scheduledFor)) continue;
      seen.add(a.slug);
      out.push({
        id: a.slug, type: a.type, title: a.title, description: a.description, content: a.content, coverImageUrl: a.coverImageUrl,
        coverImageAlt: a.coverImageAlt, relatedConditionSlug: a.relatedConditionSlug, disclosure: a.disclosure, references: a.references, tags: a.tags ?? [], kind: a.kind ?? null,
        author: {
          id: p.id, fullName: p.fullName, type: p.role, speciality: p.speciality, qualification: p.qualification, roleTitle: p.roleTitle, organisation: p.organisation, profession: p.profession ?? null,
          photoUrl: p.photoUrl, bio: p.bio, isVerified: p.status === "VERIFIED",
          ...(p.status === "VERIFIED" ? { linkedInUrl: p.linkedInUrl, orcidId: p.orcidId, scholarUrl: p.scholarUrl, websiteUrl: p.websiteUrl } : {}),
        },
        coAuthors: coAuthorsOf(a.slug).filter((c) => c.status === "ACCEPTED").flatMap((c) => {
          const co = state.people.find((x) => x.id === c.id);
          return co ? [{ id: co.id, fullName: co.fullName, type: co.role, speciality: co.speciality, qualification: co.qualification, roleTitle: co.roleTitle, organisation: co.organisation, photoUrl: co.photoUrl, isVerified: co.status === "VERIFIED" }] : [];
        }),
        reviewer: null, publishedAt: a.publishedAt ?? a.updatedAt, updatedAt: a.updatedAt,
        hindi: ((row) => (row?.live ? { title: row.live.title, description: row.live.description, content: row.live.content, outOfDate: row.live.source !== sourceOf(a) } : null))(hindiRows()[a.slug]),
      });
    }
  }
  return out;
}

const log = (slug: string, kind: string, action: string, who: { id: string; name: string } | null, detail: string | null = null) => {
  ((state.history ??= {})[slug] ??= []).push({ at: new Date().toISOString(), kind, action, actor: who ? who.name : "NexEagle team", actorId: who ? who.id : null, detail });
};

/** What the author or reviewer sees, newest first. */
export function getHistory(id: string, slug: string): ArticleHistoryEntry[] {
  findArticle(id, slug);
  return [...(state.history?.[slug] ?? [])]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ actorId, ...e }) => ({ ...e, byMe: actorId === id }));
}

/**
 * Example backend only: what the NexEagle team does in the CMS, so the doctor's history can be tried without the CMS.
 * pull-back and take-down hold the article for review; pull-up puts it back live.
 */
export function teamAction(id: string, slug: string, action: string, reason: string | null) {
  const a = findArticle(id, slug);
  const note = reason?.trim() || null;
  if (action === "pull-back") {
    Object.assign(a, { status: "IN_REVIEW", holdForReview: true, waitingDays: 0 });
    log(slug, "PULLED_BACK", "Pulled back to review", null, note);
  } else if (action === "take-down") {
    Object.assign(a, { status: "DRAFT", holdForReview: true });
    log(slug, "UNPUBLISHED", "Taken offline", null, note);
  } else if (action === "pull-up") {
    Object.assign(a, { status: "PUBLISHED", holdForReview: false, waitingDays: null, publishedAt: a.publishedAt ?? new Date().toISOString() });
    log(slug, "PUT_BACK_LIVE", "Put back live", null, note);
  } else throw new MockError(400, "Unknown team action.");
  a.updatedAt = new Date().toISOString();
  return a;
}

const mustBeApproved = (p: Person) => {
  if (p.status !== "VERIFIED" && p.status !== "PENDING") throw new MockError(403, "Your profile has not been accepted yet.");
};

export function createDraft(id: string, input: ArticleDraftInput): MyArticle {
  const p = me(id);
  if (p.role === "WRITER" && input.type === "MEDICAL") throw new MockError(403, "Writers can only write Sector updates.");
  if (!input.title.trim()) throw new MockError(400, "Title is required.");
  let slug = slugify(input.title) || "article";
  while (mine(id).some((a) => a.slug === slug)) slug += "-2";
  const a = article({ ...input, slug, status: "DRAFT", myRole: "AUTHOR", authorName: p.fullName || "You", updatedAt: new Date().toISOString() });
  mine(id).unshift(a);
  log(slug, "CREATED", "Draft started", { id, name: p.fullName || "You" });
  return withSchedule(a);
}

export function updateDraft(id: string, slug: string, input: ArticleDraftInput): MyArticle {
  const shared = mine(id).some((x) => x.slug === slug) ? null : coDraft(id, slug);
  const a = shared ?? findArticle(id, slug);
  if (a.myRole !== "AUTHOR" || a.status !== "DRAFT") throw new MockError(409, "Only a draft can be edited.");
  if (shared && (input.type !== a.type || (input.newSlug && input.newSlug !== a.slug))) throw new MockError(403, "Only the article's author can change its type or web address.");
  if (!shared && me(id).role === "WRITER" && input.type === "MEDICAL") throw new MockError(403, "Writers can only write Sector updates.");
  if (input.ifUpdatedAt && input.ifUpdatedAt !== a.updatedAt)
    throw new MockError(409, "This article was changed somewhere else since you opened it. Reload the page to see the latest version; copy anything you typed first.");
  const { newSlug, ifUpdatedAt: _seen, ...text } = input;
  void _seen;
  if (newSlug && newSlug !== a.slug) {
    if (!a.canChangeSlug) throw new MockError(409, "The web address cannot change once an article has been live, because links to it would stop working.");
    if (newSlug.length > 80 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(newSlug)) throw new MockError(400, "Use only small letters, numbers and hyphens in the web address, up to 80 characters.");
    if (state.people.some((p) => (state.articles[p.id] ?? []).some((x) => x.slug === newSlug))) throw new MockError(409, "Another article already uses that web address. Try a different one.");
    if (state.history?.[a.slug]) { state.history[newSlug] = state.history[a.slug]; delete state.history[a.slug]; }
    a.slug = newSlug;
  }
  Object.assign(a, text, { tags: text.tags ?? a.tags ?? [], kind: text.type === "SECTOR_UPDATE" ? (text.kind === undefined ? a.kind ?? null : text.kind || null) : null, updatedAt: new Date().toISOString() });
  return shared ? asCoAuthor(a) : withSchedule(a);
}

export function submitArticle(id: string, slug: string): MyArticle {
  const p = me(id);
  mustBeApproved(p);
  const a = findArticle(id, slug);
  const selfPublish = canSelfPublish(p, a);
  if (a.myRole !== "AUTHOR" || !(a.status === "DRAFT" || (selfPublish && a.status === "PUBLISHED"))) throw new MockError(409, "Only a draft can be submitted.");
  if (!a.title.trim() || !a.content.trim()) throw new MockError(400, "Add a title and some content first.");
  // A verified doctor publishes their own article at once; everyone else goes through review.
  if (selfPublish) Object.assign(a, { status: "PUBLISHED", returnedComment: null, waitingDays: null, publishedAt: a.publishedAt ?? new Date().toISOString(), reviewerName: null, updatedAt: new Date().toISOString() });
  else Object.assign(a, { status: "IN_REVIEW", returnedComment: null, waitingDays: 0, updatedAt: new Date().toISOString() });
  const who = { id, name: p.fullName || "You" };
  if (selfPublish) log(a.slug, "SELF_PUBLISHED", "Published, no review needed", who);
  else log(a.slug, "SUBMITTED", "Sent for review", who);
  return withSchedule(a);
}

export function reviewArticle(id: string, slug: string, d: ReviewDecision): MyArticle {
  const p = me(id);
  const a = findArticle(id, slug);
  if (a.myRole !== "REVIEWER" || a.status !== "IN_REVIEW") throw new MockError(409, "This article is not waiting for your review.");
  if (p.role !== "INDEPENDENT_DOCTOR") throw new MockError(403, "Only doctors can review.");
  if (d.decision === "REQUEST_CHANGES") {
    if (d.comment.trim().length < 10) throw new MockError(400, "Add a short comment so the writer knows what to change.");
    Object.assign(a, { status: "DRAFT", returnedComment: d.comment.trim(), myRole: "REVIEWER", updatedAt: new Date().toISOString() });
    // Back with the writer: it leaves this person's lists.
    state.articles[id] = mine(id).filter((x) => x !== a);
    log(slug, "REVIEWER_REQUESTED_CHANGES", "Reviewer asked for changes", { id, name: p.fullName }, d.comment.trim());
    return a;
  }
  Object.assign(a, {
    status: "PUBLISHED", awaitingVerification: p.status !== "VERIFIED", views: 0, likes: 0,
    publishedAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  log(slug, "REVIEWER_APPROVED", "Reviewer approved", { id, name: p.fullName });
  return a;
}

// ── topics ─────────────────────────────────────────────────────────────────

export const listTopics = (id: string) => (me(id), [...topicsOf(id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));

export function createTopic(id: string, input: TopicInput): TopicRequest {
  const p = me(id);
  mustBeApproved(p);
  if (!input.title.trim() || !input.outline.trim() || !input.whyItMatters.trim()) throw new MockError(400, "Fill in the topic, the outline and why it matters.");
  if (p.role === "WRITER" && input.type === "MEDICAL") throw new MockError(403, "Writers can only suggest Sector updates.");
  const open = topicsOf(id).filter((t) => t.status === "SUBMITTED" || t.status === "NEEDS_DETAIL").length;
  if (open >= OPEN_TOPIC_LIMIT) throw new MockError(409, `You already have ${OPEN_TOPIC_LIMIT} open requests. Wait for a decision before sending another.`);
  const now = new Date().toISOString();
  const t: TopicRequest = { ...input, id: `t-${Date.now().toString(36)}`, status: "SUBMITTED", decisionNote: null, articleSlug: null, createdAt: now, updatedAt: now };
  topicsOf(id).unshift(t);
  return t;
}

export function addTopicDetail(id: string, topicId: string, input: Partial<TopicInput>): TopicRequest {
  const t = topicsOf(id).find((x) => x.id === topicId);
  if (!t) throw new MockError(404, "Topic not found.");
  if (t.status !== "NEEDS_DETAIL") throw new MockError(409, "The team has not asked for more detail on this one.");
  Object.assign(t, input, { status: "SUBMITTED", decisionNote: null, updatedAt: new Date().toISOString() });
  return t;
}
