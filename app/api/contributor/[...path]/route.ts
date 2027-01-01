import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import {
  CONTRIBUTOR_SESSION_COOKIE,
  contributorSessionCookieOptions,
  isContributorMock,
} from "@/lib/contributor/session";
import * as store from "@/lib/contributor/mockStore";
import * as preview from "@/lib/health-wiki/readerCommentsPreview";
import { ALLOWED_SEGMENTS, callUpstream, isUpstreamConfigured } from "@/lib/contributor/upstream";
import { PATIENT_SESSION_COOKIE } from "@/lib/api/patientSession";
import type { ArticleDraftInput, EnrolRole, RegisterInput, ReviewDecision, TopicInput, ProfileInput } from "@/lib/contributor/types";

export const dynamic = "force-dynamic";

// Contributor backend-for-frontend. The pages call these paths and this route is the only place that talks
// to the EasyHMS /contributor/* endpoints (see docs/health-wiki-api-contract.md). CONTRIBUTOR_MOCK=true answers
// from the in-memory example store instead (local review). With neither the mock nor EASYHMS_API_BASE_URL
// configured every call answers 503, so a deployment that has not opted in exposes nothing.

// A doctor publishing (or a reviewer approving) changes what /health lists: drop the cached list now instead of after five minutes.
const changesPublishedList = (method: string, a?: string, c?: string) =>
  (method === "POST" && a === "articles" && (c === "submit" || c === "review" || c === "schedule" || c === "reader-comments" || c === "hindi")) || (method === "PATCH" && a === "me")
  // A co-author accepting, or being taken off, changes the names on a live article.
  || (method === "POST" && a === "coauthor-invites") || (method === "DELETE" && a === "articles" && c === "coauthors");

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const fail = (e: unknown) =>
  e instanceof store.MockError ? json({ message: e.message }, e.status) : json({ message: "Something went wrong. Try again." }, 500);

const ROLES: EnrolRole[] = ["INDEPENDENT_DOCTOR", "HEALTH_WORKER", "WRITER"];
const digits = (v: unknown) => (typeof v === "string" ? v.replace(/\D/g, "") : "");

async function handle(req: NextRequest, segments: string[]): Promise<NextResponse> {
  const method = req.method;
  const [a, b, c, d] = segments;
  const sessionId = req.cookies.get(CONTRIBUTOR_SESSION_COOKIE)?.value;
  const who = () => store.contributorForSession(sessionId);
  const body = async <T,>() => (await req.json().catch(() => ({}))) as T;

  // test helper: do what the NexEagle team does in the CMS to an article (example backend only)
  if (method === "POST" && a === "mock-team" && b && c) {
    const { reason } = await body<{ reason?: string }>();
    return json(store.teamAction(who(), b, c, reason ?? null));
  }

  // test helper: put the example data back to its start (example backend only)
  if (method === "POST" && a === "reset") {
    store.resetMock();
    return json({ ok: true });
  }

  // sign in
  if (method === "GET" && a === "invite" && b) return json(store.getInvite(b));
  if (method === "POST" && (a === "enrol" || (a === "otp" && b === "send"))) {
    const { mobile, email, inviteToken } = await body<{ mobile?: string; email?: string; inviteToken?: string | null }>();
    return json(store.sendOtp(email ? email.trim().toLowerCase() : digits(mobile), inviteToken));
  }
  if (method === "POST" && a === "otp" && b === "verify") {
    const { mobile: number, email, code, inviteToken, role } = await body<{ mobile?: string; email?: string; code?: string; inviteToken?: string | null; role?: EnrolRole | null }>();
    const mobile = email ? email.trim().toLowerCase() : number;
    const safeRole = role && ROLES.includes(role) ? role : null;
    const r = store.verifyOtp(email ? (mobile ?? "") : digits(mobile), digits(code), { inviteToken, role: safeRole });
    const res = json({ signedIn: true, needsRegistration: r.needsRegistration });
    res.cookies.set(CONTRIBUTOR_SESSION_COOKIE, r.sessionId, contributorSessionCookieOptions);
    return res;
  }
  if (method === "POST" && a === "register") return json(store.register(who(), await body<RegisterInput>()));
  if (method === "GET" && a === "me") return json(store.getMe(who()));
  if (method === "POST" && a === "me" && b === "email") {
    const { email, code } = await body<{ email?: string; code?: string }>();
    return json(store.addSignInEmail(who(), (email ?? "").trim().toLowerCase(), digits(code)));
  }
  if (method === "PATCH" && a === "me") { const r = store.updateProfile(who(), await body<ProfileInput>()); revalidateTag("health-articles"); return json(r); }
  if (method === "POST" && a === "logout") {
    store.logout(sessionId);
    const res = json({ ok: true });
    res.cookies.delete(CONTRIBUTOR_SESSION_COOKIE);
    return res;
  }

  // articles
  if (a === "articles") {
    if (method === "GET" && !b) return json(store.listArticles(who()));
    if (method === "GET" && b && !c) return json(store.getArticle(who(), b));
    if (method === "GET" && b && c === "history") return json(store.getHistory(who(), b));
    if (method === "POST" && b && c === "reader-comments") { store.authorOf(who(), b); return json(preview.switchReaderComments(b, !!(await body<{ off?: boolean }>()).off)); }
    if (method === "POST" && b && c === "schedule") { const r = store.scheduleArticle(who(), b, (await body<{ scheduledFor?: string | null }>()).scheduledFor ?? null); revalidateTag("health-articles"); return json(r); }
    if (b && c === "comments") {
      if (method === "GET") return json(store.listComments(who(), b));
      if (method === "POST" && !d) { const { body: text, quote } = await body<{ body?: string; quote?: string | null }>(); return json(store.addComment(who(), b, text ?? "", quote ?? null)); }
      if (method === "POST" && d && segments[4] === "resolve") return json(store.resolveComment(who(), b, d));
    }
    if (b && c === "coauthors") {
      if (method === "GET") return json(store.listCoAuthors(who(), b));
      if (method === "POST") return json(store.inviteCoAuthor(who(), b, (await body<{ contributorId?: string }>()).contributorId ?? ""));
      if (method === "DELETE" && d) { const r = store.removeCoAuthor(who(), b, d); revalidateTag("health-articles"); return json(r); }
    }
    if (method === "POST" && !b) return json(store.createDraft(who(), await body<ArticleDraftInput>()), 201);
    if (method === "PATCH" && b && !c) return json(store.updateDraft(who(), b, await body<ArticleDraftInput>()));
    if (method === "POST" && b && c === "submit") { const r = store.submitArticle(who(), b); revalidateTag("health-articles"); return json(r); }
    if (method === "POST" && b && c === "review") { const r = store.reviewArticle(who(), b, await body<ReviewDecision>()); revalidateTag("health-articles"); return json(r); }
  }

  // co-authors
  if (method === "GET" && a === "hindi-reviews") return json([]);
  if (a === "articles" && b && c === "hindi") {
    if (method === "GET" && !d) return json(store.hindiVersion(who(), b));
    if (method === "POST" && !d) return json(store.saveHindi(who(), b, await body<{ title?: string; description?: string | null; content?: string }>()));
    if (method === "POST" && d === "draft") return json(store.draftHindi(who(), b, !!(await body<{ replace?: boolean }>()).replace));
    if (method === "POST" && d === "submit") { const r = store.submitHindi(who(), b); revalidateTag("health-articles"); return json(r); }
  }
  if (a === "reader-comments") {
    try {
      if (method === "GET" && !b) return json(preview.readerCommentsFor(store.moderatedArticles(who())));
      if (method === "POST" && b && c) return json(preview.actOnReaderComment(store.moderatedArticles(who()), b, c, store.replyIdentity(who()), (await body<{ body?: string }>()).body));
    } catch (e) {
      if (e instanceof preview.PreviewError) return json({ message: e.message }, e.status);
      throw e;
    }
  }
  if (method === "GET" && a === "stats" && !b) return json(store.writerStats(who(), Number.parseInt(new URL(req.url).searchParams.get("days") ?? "", 10)));
  if (method === "GET" && a === "people") return json(store.findPeople(who(), new URL(req.url).searchParams.get("q") ?? ""));
  if (a === "coauthor-invites") {
    if (method === "GET" && !b) return json(store.listCoAuthorInvites(who()));
    if (method === "POST" && b) { const r = store.answerCoAuthorInvite(who(), b, (await body<{ accept?: boolean }>()).accept === true); revalidateTag("health-articles"); return json(r); }
  }

  // topics
  if (a === "topics") {
    if (method === "GET" && !b) return json(store.listTopics(who()));
    if (method === "POST" && !b) return json(store.createTopic(who(), await body<TopicInput>()), 201);
    if (method === "PATCH" && b) return json(store.addTopicDetail(who(), b, await body<Partial<TopicInput>>()));
  }

  // images: the example backend keeps uploads in memory and serves them from a local path
  if (method === "GET" && a === "images" && b) {
    const img = store.getImage(b);
    if (!img) return json({ message: "Not found." }, 404);
    return new NextResponse(img.bytes, { headers: { "Content-Type": img.type, "Cache-Control": "private, max-age=300" } });
  }
  if (method === "POST" && a === "images") {
    who();
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return json({ message: "Choose an image." }, 400);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return json({ message: "Use a JPG, PNG or WebP file." }, 400);
    if (file.size > 2 * 1024 * 1024) return json({ message: "That file is over 2 MB." }, 400);
    return json({ url: store.saveImage(file.type, Buffer.from(await file.arrayBuffer())) });
  }

  return json({ message: "Not found." }, 404);
}

const GENERIC = "Something went wrong. Try again.";

/** Forward one call to the EasyHMS contributor API. The session token is kept in the HttpOnly cookie. */
async function proxy(req: NextRequest, segments: string[]): Promise<NextResponse> {
  const [first] = segments;
  if (!first || !(ALLOWED_SEGMENTS as readonly string[]).includes(first)) return json({ message: "Not found." }, 404);
  // The name search and the readership period are the only calls whose question travels in the address.
  const query = first === "people" ? `?q=${encodeURIComponent(req.nextUrl.searchParams.get("q") ?? "")}`
    : first === "stats" ? `?days=${Number.parseInt(req.nextUrl.searchParams.get("days") ?? "", 10) || 30}` : "";
  const path = segments.map(encodeURIComponent).join("/") + query;
  const token = req.cookies.get(CONTRIBUTOR_SESSION_COOKIE)?.value ?? null;
  const isImage = first === "images" && req.method === "POST";
  // The profile page asks as the signed-in patient: their login cookie goes upstream as the bearer token, and without it there is nothing to answer.
  const asPatient = first === "profile-tag" || first === "session-from-patient";
  const patientToken = asPatient ? req.cookies.get(PATIENT_SESSION_COOKIE)?.value ?? null : null;
  if (asPatient && !patientToken) return json({ message: "Please log in again." }, 401);

  let body: BodyInit | null = null;
  if (isImage) body = await req.formData().catch(() => null);
  else if (req.method !== "GET") body = JSON.stringify(await req.json().catch(() => ({})));
  if (isImage && !body) return json({ message: "Choose an image." }, 400);

  const up = await callUpstream(path, { method: req.method, body, json: !isImage, sessionToken: token, patientToken, timeoutMs: isImage ? 60_000 : 20_000 });
  if (up.status === 0) return json({ message: "The service is not reachable right now. Try again in a moment." }, 502);
  const data = (up.data ?? {}) as Record<string, unknown>;

  const out = (b: unknown, status: number) => {
    const r = json(b, status);
    if (up.retryAfter) r.headers.set("Retry-After", up.retryAfter);
    return r;
  };

  if (up.status >= 400) {
    const res = out({ message: typeof data.message === "string" && data.message ? data.message : GENERIC, ...(data.retryAfterSeconds ? { retryAfterSeconds: data.retryAfterSeconds } : {}) }, up.status);
    // The session is no longer valid upstream: drop the cookie so the page sends the person to sign in again.
    if (up.status === 401 && !asPatient) res.cookies.delete(CONTRIBUTOR_SESSION_COOKIE);
    return res;
  }

  // sign in: the token goes into the cookie and never to the page. A hospital doctor arriving from EasyHMS signs in the same way, with a one-time code.
  if ((first === "otp" && segments[1] === "verify") || (first === "sso" && segments[1] === "exchange") || first === "session-from-patient") {
    const expires = typeof data.sessionExpiresAt === "string" ? new Date(data.sessionExpiresAt) : null;
    if (typeof data.sessionToken !== "string") return json({ message: GENERIC }, 502);
    const res = json({ signedIn: true, needsRegistration: data.needsRegistration === true });
    res.cookies.set(CONTRIBUTOR_SESSION_COOKIE, data.sessionToken, {
      ...contributorSessionCookieOptions,
      ...(expires && !Number.isNaN(expires.getTime()) ? { expires, maxAge: undefined } : {}),
    });
    return res;
  }
  // On a development server the API also returns the code so it can be shown on the page; production never does.
  if (first === "otp" || first === "enrol") return json({ sent: true, ...(typeof data.devCode === "string" ? { devCode: data.devCode } : {}) });
  if (first === "logout") {
    const res = json({ ok: true });
    res.cookies.delete(CONTRIBUTOR_SESSION_COOKIE);
    return res;
  }
  if (changesPublishedList(req.method, first, segments[2])) revalidateTag("health-articles");
  return out(up.data, up.status);
}

async function route(req: NextRequest, { params }: { params: { path: string[] } }) {
  if (!isContributorMock()) {
    if (!isUpstreamConfigured()) return json({ message: "The contributor pages are not available yet." }, 503);
    try {
      return await proxy(req, params.path ?? []);
    } catch {
      return json({ message: GENERIC }, 500);
    }
  }
  try {
    return await handle(req, params.path ?? []);
  } catch (e) {
    return fail(e);
  }
}

export const GET = route;
export const POST = route;
export const PATCH = route;
export const DELETE = route;
