import { beforeEach, describe, expect, it } from "vitest";
import * as s from "./mockStore";
import type { RegisterInput } from "./types";

const base: RegisterInput = {
  fullName: "Dr. Kavita Rao", photoUrl: null, bio: "", speciality: "Cardiologist", qualification: "MBBS, MD", registrationNumber: "52871",
  registrationCouncil: "Maharashtra Medical Council", registrationYear: "2009", roleTitle: "", organisation: "", fieldOfWork: "", consent: true,
};
const draft = { type: "MEDICAL" as const, title: "A new guide", description: "d", content: "## Hi\n\ntext", coverImageUrl: null, coverImageAlt: null, relatedConditionSlug: null, disclosure: null, references: null };

beforeEach(() => s.resetMock());

describe("invites", () => {
  it("returns the invite details with a masked mobile number", () => {
    const i = s.getInvite("demo-review");
    expect(i.kind).toBe("REVIEW");
    expect(i.articleTitle).toBe("Living with High Blood Pressure");
    expect(i.maskedMobile).not.toContain("9876544127");
  });
  it.each([["demo-used", 410], ["demo-expired", 410], ["nope", 404]])("%s -> %i", (t, status) => {
    expect(() => s.getInvite(t)).toThrowError(expect.objectContaining({ status }));
  });
  it("only sends a code to the number the link was meant for", () => {
    expect(() => s.sendOtp("9000000000", "demo-review")).toThrowError(expect.objectContaining({ status: 403 }));
    expect(s.sendOtp("9876544127", "demo-review").sent).toBe(true);
  });
});

describe("signing in", () => {
  it("rejects a bad code and a bad number", () => {
    expect(() => s.verifyOtp("9876544127", "000000", { inviteToken: "demo-review" })).toThrowError(expect.objectContaining({ status: 401 }));
    expect(() => s.sendOtp("12345")).toThrowError(expect.objectContaining({ status: 400 }));
  });
  it("makes a new person register, and gives an invited reviewer the article", () => {
    const r = s.verifyOtp("9876544127", "123456", { inviteToken: "demo-review" });
    expect(r.needsRegistration).toBe(true);
    const id = s.contributorForSession(r.sessionId);
    expect(s.listArticles(id).pending.map((a) => a.slug)).toEqual(["high-blood-pressure"]);
    expect(() => s.getInvite("demo-review")).toThrowError(expect.objectContaining({ status: 410 }));
  });
  it("signs a returning person straight in", () => {
    const r = s.verifyOtp("9891122002", "123456", {});
    expect(r.needsRegistration).toBe(false);
    expect(s.getMe(s.contributorForSession(r.sessionId)).fullName).toBe("Dr. Imran Qureshi");
  });
  it("needs a role for a self-enrolling stranger", () => {
    expect(() => s.verifyOtp("9000011111", "123456", {})).toThrowError(expect.objectContaining({ status: 400 }));
    expect(s.verifyOtp("9000011111", "123456", { role: "HEALTH_WORKER" }).needsRegistration).toBe(true);
  });
  it("does not accept a session that does not exist", () => {
    expect(() => s.contributorForSession("nope")).toThrowError(expect.objectContaining({ status: 401 }));
  });
});

describe("registering", () => {
  const signUp = (role: "INDEPENDENT_DOCTOR" | "WRITER" = "INDEPENDENT_DOCTOR") => s.contributorForSession(s.verifyOtp("9000022222", "123456", { role }).sessionId);

  it("needs registration number and council for a doctor, and consent", () => {
    const id = signUp();
    expect(() => s.register(id, { ...base, registrationNumber: "" })).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.register(id, { ...base, consent: false })).toThrowError(expect.objectContaining({ status: 400 }));
  });
  it("needs a job title for a writer, but no registration number", () => {
    const id = signUp("WRITER");
    expect(() => s.register(id, { ...base, roleTitle: "" })).toThrowError(expect.objectContaining({ status: 400 }));
    const me = s.register(id, { ...base, fullName: "Rohan Mehta", roleTitle: "Product manager", registrationNumber: "" });
    expect(me.status).toBe("PENDING");
    expect(me.registrationNumber).toBeNull();
  });
  it("never returns the full mobile number", () => {
    const id = signUp();
    const me = s.register(id, base);
    expect(JSON.stringify(me)).not.toContain("9000022222");
    expect("mobile" in me).toBe(false);
  });
});

describe("articles", () => {
  const verified = () => s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);
  const pending = () => {
    const id = s.contributorForSession(s.verifyOtp("9000022222", "123456", { role: "INDEPENDENT_DOCTOR" }).sessionId);
    s.register(id, base);
    return id;
  };

  it("groups articles into pending, published and drafts", () => {
    const l = s.listArticles(verified());
    expect(l.pending).toHaveLength(2);
    expect(l.pending[0].waitingDays).toBeGreaterThanOrEqual(l.pending[1].waitingDays ?? 0);
    expect(l.published).toHaveLength(2);
    expect(l.drafts).toHaveLength(1);
  });
  it("lets the author choose a draft's web address and topics, and refuses an address that is taken or once the article is live", () => {
    const id = verified();
    const a = s.createDraft(id, { ...draft, tags: ["abdm"] });
    expect(a.canChangeSlug).toBe(true);
    const moved = s.updateDraft(id, a.slug, { ...draft, newSlug: "my-own-address" });
    expect(moved.slug).toBe("my-own-address");
    expect(moved.tags).toEqual(["abdm"]);
    expect(s.updateDraft(id, "my-own-address", { ...draft, tags: [] }).tags).toEqual([]);
    expect(() => s.updateDraft(id, "my-own-address", { ...draft, newSlug: "Not Valid" })).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.updateDraft(id, "my-own-address", { ...draft, newSlug: "silent-heart-attack" })).toThrowError(expect.objectContaining({ status: 409 }));
  });
  it("publishes a verified doctor's draft at once, with no reviewer", () => {
    const id = verified();
    const a = s.createDraft(id, draft);
    const done = s.submitArticle(id, a.slug);
    expect(done.status).toBe("PUBLISHED");
    expect(done.reviewerName).toBeNull();
  });
  it("lets an author whose profile is still waiting for approval send a draft for review, which then cannot be edited", () => {
    const id = pending();
    const a = s.createDraft(id, draft);
    expect(s.submitArticle(id, a.slug).status).toBe("IN_REVIEW");
    expect(() => s.updateDraft(id, a.slug, draft)).toThrowError(expect.objectContaining({ status: 409 }));
  });
  it("does not need alt text on a cover image to submit", () => {
    const id = verified();
    const a = s.createDraft(id, { ...draft, coverImageUrl: "/x.png", coverImageAlt: " " });
    expect(s.submitArticle(id, a.slug).status).toBe("PUBLISHED");
  });
  it("keeps a writer to sector updates", () => {
    const id = s.contributorForSession(s.verifyOtp("9000033333", "123456", { role: "WRITER" }).sessionId);
    expect(() => s.createDraft(id, draft)).toThrowError(expect.objectContaining({ status: 403 }));
    expect(s.createDraft(id, { ...draft, type: "SECTOR_UPDATE" }).type).toBe("SECTOR_UPDATE");
  });
  it("gives a draft a unique slug from its title", () => {
    const id = verified();
    expect(s.createDraft(id, draft).slug).toBe("a-new-guide");
    expect(s.createDraft(id, draft).slug).toBe("a-new-guide-2");
  });
});

describe("review", () => {
  const verified = () => s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);

  it("publishes on approval and starts the counts at zero", () => {
    const id = verified();
    const a = s.reviewArticle(id, "thyroid-basics", { decision: "APPROVE", accuracyConfirmed: true });
    expect(a.status).toBe("PUBLISHED");
    expect(a.views).toBe(0);
    expect(a.awaitingVerification).toBe(false);
  });
  it("holds an approval from an unverified doctor until they are verified", () => {
    const id = s.contributorForSession(s.verifyOtp("9876544127", "123456", { inviteToken: "demo-review" }).sessionId);
    s.register(id, base);
    expect(s.reviewArticle(id, "high-blood-pressure", { decision: "APPROVE", accuracyConfirmed: true }).awaitingVerification).toBe(true);
  });
  it("needs a real comment to ask for changes, and sends the article back", () => {
    const id = verified();
    expect(() => s.reviewArticle(id, "thyroid-basics", { decision: "REQUEST_CHANGES", comment: "no" })).toThrowError(expect.objectContaining({ status: 400 }));
    s.reviewArticle(id, "thyroid-basics", { decision: "REQUEST_CHANGES", comment: "Please add when to see a doctor." });
    expect(s.listArticles(id).pending.map((a) => a.slug)).toEqual(["high-blood-pressure"]);
  });
  it("only lets the assigned reviewer decide, and only once", () => {
    const id = verified();
    expect(() => s.reviewArticle(id, "silent-heart-attack", { decision: "APPROVE", accuracyConfirmed: true })).toThrowError(expect.objectContaining({ status: 409 }));
    s.reviewArticle(id, "thyroid-basics", { decision: "APPROVE", accuracyConfirmed: true });
    expect(() => s.reviewArticle(id, "thyroid-basics", { decision: "APPROVE", accuracyConfirmed: true })).toThrowError(expect.objectContaining({ status: 409 }));
  });
});

describe("topics", () => {
  const verified = () => s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);
  const topic = { title: "A topic", type: "MEDICAL" as const, outline: "Outline", whyItMatters: "Why", conditionSlug: null, references: null };

  it("stops at five open requests", () => {
    const id = verified(); // already has 2 open (submitted, needs detail)
    for (let i = 0; i < 3; i++) s.createTopic(id, { ...topic, title: `T${i}` });
    expect(() => s.createTopic(id, topic)).toThrowError(expect.objectContaining({ status: 409 }));
  });
  it("needs the outline and the reason", () => {
    expect(() => s.createTopic(verified(), { ...topic, whyItMatters: " " })).toThrowError(expect.objectContaining({ status: 400 }));
  });
  it("moves a Needs detail request back to Submitted when detail is added", () => {
    const id = verified();
    expect(s.addTopicDetail(id, "t-2", { outline: "Ages 1 to 5, paracetamol only." }).status).toBe("SUBMITTED");
    expect(() => s.addTopicDetail(id, "t-1", { outline: "x" })).toThrowError(expect.objectContaining({ status: 409 }));
  });
});

describe("images", () => {
  it("serves back what was saved", () => {
    const url = s.saveImage("image/png", Buffer.from([1, 2, 3]));
    expect(url).toMatch(/^\/api\/contributor\/images\/img-/);
    expect(s.getImage(url.split("/").pop()!)?.type).toBe("image/png");
  });
});

describe("co-authors", () => {
  const base = { fullName: "Asha Rao", photoUrl: null, bio: "", speciality: "", qualification: "", registrationNumber: "", registrationCouncil: "", registrationYear: "", roleTitle: "Engineer", organisation: "Northfield", fieldOfWork: "", consent: true };
  const sector = { ...draft, type: "SECTOR_UPDATE" as const };
  const writer = (mobile: string, name: string) => {
    const id = s.contributorForSession(s.verifyOtp(mobile, "123456", { role: "WRITER" }).sessionId);
    s.register(id, { ...base, fullName: name });
    return id;
  };
  const doctor = () => s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);

  it("shows a co-author to readers only after they accept the author's invitation", () => {
    const author = writer("9000033331", "Asha Rao");
    const imran = doctor();
    const a = s.createDraft(author, sector);
    expect(s.findPeople(author, "imr").map((p) => p.name)).toEqual(["Dr. Imran Qureshi"]);
    expect(s.findPeople(author, "im")).toEqual([]);

    expect(s.inviteCoAuthor(author, a.slug, imran)[0]).toMatchObject({ name: "Dr. Imran Qureshi", status: "INVITED" });
    expect(s.listCoAuthorInvites(imran)).toEqual([expect.objectContaining({ slug: a.slug, authorName: "Asha Rao" })]);
    expect(s.answerCoAuthorInvite(imran, a.slug, true)).toEqual([]);
    expect(s.listCoAuthors(author, a.slug)[0].status).toBe("ACCEPTED");
    // The co-author may take their own name off; a stranger may not see the list.
    expect(() => s.listCoAuthors(writer("9000033332", "Someone Else"), a.slug)).toThrowError(expect.objectContaining({ status: 404 }));
    expect(s.removeCoAuthor(imran, a.slug, imran)).toEqual([]);
  });

  it("refuses a person who is not approved, the author themself, and anyone but the author inviting", () => {
    const author = writer("9000033333", "Asha Rao");
    const other = writer("9000033334", "Not Approved Yet");
    const a = s.createDraft(author, sector);
    expect(() => s.inviteCoAuthor(author, a.slug, other)).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.inviteCoAuthor(author, a.slug, author)).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.inviteCoAuthor(doctor(), a.slug, author)).toThrowError(expect.objectContaining({ status: 403 }));
  });

  it("lets an accepted co-author edit the draft, and refuses a save on top of a version they have not seen", () => {
    const author = writer("9000033336", "Asha Rao");
    const imran = doctor();
    const a = s.createDraft(author, sector);
    s.inviteCoAuthor(author, a.slug, imran);
    expect(() => s.getArticle(imran, a.slug)).toThrowError(expect.objectContaining({ status: 404 }));
    s.answerCoAuthorInvite(imran, a.slug, true);

    const opened = s.getArticle(imran, a.slug);
    expect(opened.myRole).toBe("COAUTHOR");
    expect(s.listArticles(imran).drafts.map((d) => d.slug)).toContain(a.slug);
    const saved = s.updateDraft(imran, a.slug, { ...sector, content: "Imran's part.", ifUpdatedAt: opened.updatedAt });
    expect(saved.myRole).toBe("COAUTHOR");
    expect(s.getArticle(author, a.slug).content).toBe("Imran's part.");
    expect(() => s.updateDraft(imran, a.slug, { ...sector, type: "MEDICAL" })).toThrowError(expect.objectContaining({ status: 403 }));
    // The author still holds the version from before Imran's save.
    expect(() => s.updateDraft(author, a.slug, { ...sector, content: "Asha, on the old text.", ifUpdatedAt: "2020-01-01T00:00:00.000Z" })).toThrowError(expect.objectContaining({ status: 409 }));
    expect(s.getArticle(author, a.slug).content).toBe("Imran's part.");
  });

  it("keeps working comments between the people on the article, open ones first", () => {
    const author = writer("9000033337", "Asha Rao");
    const imran = doctor();
    const a = s.createDraft(author, sector);
    expect(() => s.listComments(imran, a.slug)).toThrowError(expect.objectContaining({ status: 404 }));
    s.inviteCoAuthor(author, a.slug, imran);
    s.answerCoAuthorInvite(imran, a.slug, true);

    const first = s.addComment(imran, a.slug, " Add a source here. ", "forty   hospitals")[0];
    expect(first).toMatchObject({ quote: "forty hospitals", body: "Add a source here.", byName: "Dr. Imran Qureshi", byRole: "COAUTHOR", mine: true });
    s.addComment(author, a.slug, "Will do.", null);
    const after = s.resolveComment(author, a.slug, first.commentId);
    expect(after.map((c) => [c.body, c.resolved])).toEqual([["Will do.", false], ["Add a source here.", true]]);
    expect(() => s.addComment(author, a.slug, "  ", null)).toThrowError(expect.objectContaining({ status: 400 }));
  });

  it("does not ask again someone who declined", () => {
    const author = writer("9000033335", "Asha Rao");
    const imran = doctor();
    const a = s.createDraft(author, sector);
    s.inviteCoAuthor(author, a.slug, imran);
    s.answerCoAuthorInvite(imran, a.slug, false);
    expect(() => s.inviteCoAuthor(author, a.slug, imran)).toThrowError(expect.objectContaining({ status: 409 }));
  });
});

describe("publishing date", () => {
  const imran = () => s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);
  const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

  it("holds a published article back from readers until its date, and lets the author publish it now instead", () => {
    const id = imran();
    const a = s.createDraft(id, draft);
    expect(s.scheduleArticle(id, a.slug, inDays(2))).toMatchObject({ waitingForDate: false, canSchedule: true });
    s.submitArticle(id, a.slug);
    expect(s.getArticle(id, a.slug)).toMatchObject({ status: "PUBLISHED", waitingForDate: true, canSchedule: true });
    expect(s.publishedForPublic().map((x) => x.id)).not.toContain(a.slug);

    expect(s.scheduleArticle(id, a.slug, null).waitingForDate).toBe(false);
    expect(s.publishedForPublic().map((x) => x.id)).toContain(a.slug);
    expect(() => s.scheduleArticle(id, a.slug, inDays(1))).toThrowError(expect.objectContaining({ status: 409 }));
  });

  it("refuses a date in the past or more than a year ahead", () => {
    const id = imran();
    const a = s.createDraft(id, draft);
    expect(() => s.scheduleArticle(id, a.slug, inDays(-1))).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.scheduleArticle(id, a.slug, inDays(400))).toThrowError(expect.objectContaining({ status: 400 }));
  });
});

describe("readership", () => {
  it("covers the writer's live articles for the period asked, and falls back to 30 days", () => {
    const id = s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);
    const week = s.writerStats(id, 7);
    expect(week.daily).toHaveLength(7);
    expect(week.articles.map((a) => a.slug)).toEqual(["silent-heart-attack", "cholesterol-what-to-eat"]);
    expect(week.totalViews).toBe(499);
    expect(s.writerStats(id, 12).days).toBe(30);
  });
});

describe("Hindi version", () => {
  it("is drafted, published by its author, shown to readers, and marked out of date when the English changes", () => {
    const id = s.contributorForSession(s.verifyOtp("9891122002", "123456", {}).sessionId);
    const slug = "silent-heart-attack";
    expect(s.hindiVersion(id, slug)).toMatchObject({ status: "NONE", hindi: null, canEdit: true });
    const drafted = s.draftHindi(id, slug, false);
    expect(drafted).toMatchObject({ status: "DRAFT", machineDrafted: true, live: false, canSubmit: true });
    expect(() => s.draftHindi(id, slug, false)).toThrowError(expect.objectContaining({ status: 409 }));
    expect(s.publishedForPublic().find((a) => a.id === slug)?.hindi).toBeNull();

    expect(s.submitHindi(id, slug)).toMatchObject({ status: "PUBLISHED", live: true, outOfDate: false });
    expect(s.publishedForPublic().find((a) => a.id === slug)?.hindi).toMatchObject({ outOfDate: false });

    s.saveHindi(id, slug, { title: "नया शीर्षक", content: "नया पाठ।" });
    expect(s.publishedForPublic().find((a) => a.id === slug)?.hindi?.title).toContain("हिन्दी:");
    expect(() => s.saveHindi(id, slug, { title: " ", content: "x" })).toThrowError(expect.objectContaining({ status: 400 }));
    expect(() => s.hindiVersion(id, "no-such-article")).toThrow();
  });
});
